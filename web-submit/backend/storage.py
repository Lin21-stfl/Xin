"""私有图片校验、原子落盘和短期签名。数据库只保留原名与私有相对路径。"""

import hashlib
import hmac
import json
import os
import re
import tempfile
import time
import unicodedata
from io import BytesIO
from pathlib import Path

from db import UPLOADS, connection
from fastapi import HTTPException
from PIL import Image

MAX_BYTES = 5 * 1024 * 1024
FORMATS = {"jpg": "JPEG", "jpeg": "JPEG", "png": "PNG", "gif": "GIF", "webp": "WEBP"}
PATH = re.compile(r"\d+/\d+/\d+/[0-9a-f]{64}\.(?:jpg|jpeg|png|gif|webp)")


def inspect_images(files):
    """先读限长数据并检验真实图像，再开启写事务。"""
    result = {}
    if len(files) > 20:
        raise HTTPException(413, "每人每项任务最多 20 张图片")
    for upload in files:
        name = unicodedata.normalize("NFC", upload.filename or "").strip()
        ext = Path(name).suffix[1:].lower()
        if (
            not name
            or len(name) > 255
            or re.search(r"[/\\\x00-\x1f]", name)
            or ext not in FORMATS
        ):
            raise HTTPException(422, "文件名无效或图片类型不支持")
        raw = upload.file.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES:
            raise HTTPException(413, "每张图片不能超过 5 MB")
        try:
            with Image.open(BytesIO(raw), formats=[FORMATS[ext]]) as img:
                img.verify()
        except Exception as exc:
            raise HTTPException(422, "图片已损坏或内容与扩展名不符") from exc
        # 后缀只来自白名单。用户输入的文件名不能参与磁盘寻址。
        result[name.lower()] = (name, hashlib.sha256(raw).hexdigest() + "." + ext, raw)
    return result


def store_images(row, keep, incoming):
    old = json.loads(row["assets"])
    if any(name not in old for name in keep):
        raise HTTPException(422, "只能保留本人这份作品的已有图片")
    mapping = {name.lower(): (name, old[name]) for name in keep}
    if len(set(mapping) | set(incoming)) > 20:
        raise HTTPException(413, "每人每项任务最多 20 张图片")
    prefix = f"{row['class_id']}/{row['student_id']}/{row['id']}"
    folder = UPLOADS / prefix
    if incoming:
        folder.mkdir(parents=True, exist_ok=True)
    for key, (name, filename, data) in incoming.items():
        dest = folder / filename
        if not dest.exists():
            with tempfile.NamedTemporaryFile(dir=folder, delete=False) as f:
                temp = Path(f.name)
                f.write(data)
            try:
                temp.replace(dest)
            finally:
                temp.unlink(missing_ok=True)
        mapping[key] = (name, prefix + "/" + filename)
    return dict(mapping.values())


def clean_images(submission_id):
    """提交完成后按最新记录清理同一目录，写锁阻止并发误删。"""
    with connection(write=True) as db:
        row = db.execute(
            "SELECT * FROM submissions WHERE id=?", (submission_id,)
        ).fetchone()
        if not row:
            return
        current = set(json.loads(row["assets"]).values())
        folder = (
            UPLOADS / str(row["class_id"]) / str(row["student_id"]) / str(row["id"])
        )
        if folder.exists():
            for child in folder.iterdir():
                if (
                    child.is_file()
                    and child.relative_to(UPLOADS).as_posix() not in current
                ):
                    child.unlink(missing_ok=True)


def signature(path: str, expiry: int) -> str:
    secret = os.environ["ASSET_SIGN_SECRET"].encode()
    return hmac.new(secret, f"{path}|{expiry}".encode(), hashlib.sha256).hexdigest()


def signed(path: str, ttl=86400):
    exp = int(time.time()) + ttl
    return f"/api/assets/{exp}/{signature(path, exp)}/{path}"


def authorized_file(resource: str):
    parts = resource.split("/", 2)
    denied = HTTPException(403, "图片签名缺失、无效或已过期")
    if len(parts) != 3:
        raise denied
    exp, sig, rel = parts
    if not re.fullmatch(r"[0-9]{1,12}", exp) or not re.fullmatch("[0-9a-f]{64}", sig):
        raise denied
    if (
        not PATH.fullmatch(rel)
        or int(exp) <= time.time()
        or not hmac.compare_digest(sig, signature(rel, int(exp)))
    ):
        raise denied
    file = (UPLOADS / rel).resolve()
    if not file.is_relative_to(UPLOADS) or not file.is_file():
        raise denied
    return file
