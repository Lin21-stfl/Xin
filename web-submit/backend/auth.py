"""教师口令、进程内会话和角色守卫。改自参考项目 backend/app.py。"""

import hashlib
import hmac
import os
import re
import secrets
import tempfile
import threading
import time
import uuid
from pathlib import Path

from dotenv import dotenv_values, load_dotenv
from fastapi import Header, HTTPException

ROOT = Path(__file__).resolve().parent
# 禁用插值，避免哈希中的 $ 被环境变量展开。
load_dotenv(ROOT / ".env", interpolate=False)
ACCOUNT = re.compile(r"[a-zA-Z0-9_]{4,24}")
AUTH_TOKENS: dict[str, dict] = {}
_lock = threading.Lock()


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode(), bytes.fromhex(salt), 600_000
    )
    return f"pbkdf2_sha256$600000${salt}${digest.hex()}"


def valid_hash(stored: str) -> bool:
    return bool(
        re.fullmatch(r"pbkdf2_sha256\$600000\$[0-9a-f]{32}\$[0-9a-f]{64}", stored)
    )


def check_password(stored: str, password: str) -> bool:
    if not valid_hash(stored):
        return False
    _, _, salt, expected = stored.split("$")
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode(), bytes.fromhex(salt), 600_000
    )
    return hmac.compare_digest(digest.hex(), expected)


def credentials() -> tuple[str, str]:
    # 模拟模式也不内置明文账号，使用独立的本机演示凭证。
    name = "DEMO" if os.getenv("PI_DEMO_USERS_ENABLED") == "1" else "TEACHER"
    return os.getenv(name + "_ACCOUNT", "").lower(), os.getenv(
        name + "_PASSWORD_HASH", ""
    )


def account_file() -> Path:
    # 正式与单机服务分别使用各自数据卷。只将账号和加盐哈希写入后端私有环境文件。
    return (ROOT / os.getenv("PI_DATA_DIR", "./data")).resolve() / "teachers.env"


def read_accounts() -> dict[str, str]:
    path = account_file()
    if not path.exists():
        return {}
    values = dotenv_values(path, interpolate=False, encoding="utf-8")
    return {
        k.removeprefix("ACCOUNT_"): v
        for k, v in values.items()
        if k.startswith("ACCOUNT_") and v and valid_hash(v)
    }


def register(account: str, password: str, invitation: str) -> None:
    secret = os.getenv("TEACHER_REGISTRATION_HASH", "")
    if not valid_hash(secret):
        raise HTTPException(
            503,
            "尚未设置教师建号口令。请在服务器运行 setup-teacher.bat 或 sh start.sh init，然后重启服务。",
        )
    if not check_password(secret, invitation):
        raise HTTPException(403, "教师建号口令不正确")
    account = account.strip().lower()
    if not ACCOUNT.fullmatch(account):
        raise HTTPException(422, "账号须为 4–24 位字母、数字或下划线")
    if not 8 <= len(password) <= 128 or not password.strip():
        raise HTTPException(422, "登录密码须为 8–128 位")
    if password == invitation:
        raise HTTPException(422, "请设置与建号口令不同的个人登录密码")
    hashed = hash_password(password)
    # 与登录共用单进程锁，写完并刷盘后再原子替换，避免并发注册丢失账号。
    with _lock:
        accounts = read_accounts()
        if account == credentials()[0] or account in accounts:
            raise HTTPException(409, "该教师账号已存在，请换一个账号或直接登录")
        accounts[account] = hashed
        path = account_file()
        path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(
            mode="w", dir=path.parent, encoding="utf-8", suffix=".env", delete=False
        ) as f:
            temp = Path(f.name)
            for name, value in sorted(accounts.items()):
                f.write(f"ACCOUNT_{name}={value}\n")
            f.flush()
            os.fsync(f.fileno())
        try:
            temp.replace(path)
        finally:
            temp.unlink(missing_ok=True)


def validate_settings() -> None:
    account, stored = credentials()
    registration = os.getenv("TEACHER_REGISTRATION_HASH", "")
    if registration and not valid_hash(registration):
        raise RuntimeError("建号口令哈希格式错误，请重新运行 init")
    if (account or stored) and (
        not ACCOUNT.fullmatch(account) or not valid_hash(stored)
    ):
        raise RuntimeError("教师账号或哈希无效，请检查 backend/.env 或运行初始化脚本")
    if not stored and not registration and not read_accounts():
        raise RuntimeError("尚未初始化教师建号口令，请运行 init")
    if len(os.getenv("ASSET_SIGN_SECRET", "")) < 32:
        raise RuntimeError("图片签名密钥须至少 32 个字符，请检查 backend/.env")
    if not os.getenv("PI_AUTH_TOKEN_TTL_HOURS", "12").isdigit():
        raise RuntimeError("令牌有效小时数须为非负整数")


def login(account: str, password: str) -> str:
    expected, stored = credentials()
    name = account.strip().lower()
    if not expected or name != expected:
        with _lock:
            stored = read_accounts().get(name, "")
    # 未知账号也做一次相同开销的口令校验，不返回是否已注册。
    if not stored:
        hash_password(password)
        raise HTTPException(401, "教师账号或密码错误")
    if not check_password(stored, password):
        raise HTTPException(401, "教师账号或密码错误")
    token = uuid.uuid4().hex
    ttl = int(os.getenv("PI_AUTH_TOKEN_TTL_HOURS", "12"))
    now = time.time()
    with _lock:
        for key in list(AUTH_TOKENS):
            if 0 < AUTH_TOKENS[key]["expires_at"] <= now:
                AUTH_TOKENS.pop(key)
        AUTH_TOKENS[token] = {
            "role": "teacher",
            "expires_at": now + ttl * 3600 if ttl else 0,
        }
    return token


def require_teacher(authorization: str = Header("")) -> str:
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "请先登录教师账号")
    token = authorization[7:].strip()
    with _lock:
        user = AUTH_TOKENS.get(token)
        if user and user.get("expires_at") and user["expires_at"] <= time.time():
            AUTH_TOKENS.pop(token)
            user = None
    if not user:
        raise HTTPException(401, "登录已失效，请重新登录")
    if user.get("role") not in ("teacher", "admin"):
        raise HTTPException(403, "仅教师或管理员可操作")
    return token


def logout(token: str) -> None:
    with _lock:
        AUTH_TOKENS.pop(token, None)
