"""一致性备份。SQLite 热备并在同一写锁下复制私有图片，默认保留 7 天自动快照。"""

import shutil
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path

from db import DB, UPLOADS, connection


def backup(destination: Path, daily=False):
    if not DB.is_file() or not UPLOADS.is_dir():
        raise RuntimeError("未找到 data.db 或 uploads，请先启动服务并确认 PI_DATA_DIR")
    if destination.resolve().is_relative_to(UPLOADS.resolve()):
        raise RuntimeError("备份目录不能位于图片目录内")
    destination.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now()
    name = stamp.strftime("daily-%Y%m%d" if daily else "manual-%Y%m%d-%H%M%S-%f")
    target = destination / name
    if daily and target.exists():
        return target
    temp = destination / ("." + name + ".tmp")
    temp.mkdir()
    try:
        with connection(True):
            src = sqlite3.connect(DB)
            out = sqlite3.connect(temp / "data.db")
            try:
                src.backup(out)
                if out.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise RuntimeError("数据库备份未通过完整性检查")
            finally:
                src.close()
                out.close()
            shutil.copytree(UPLOADS, temp / "uploads")
            accounts = DB.parent / "teachers.env"
            if accounts.exists():
                shutil.copy2(accounts, temp / "teachers.env")
        temp.rename(target)
    except BaseException:
        shutil.rmtree(temp, ignore_errors=True)
        raise
    if daily:
        for item in destination.glob("daily-????????"):
            try:
                day = datetime.strptime(item.name, "daily-%Y%m%d")
            except ValueError:
                continue
            if (
                day.date() <= (stamp - timedelta(days=7)).date()
                and (item / "data.db").is_file()
                and not item.is_symlink()
            ):
                shutil.rmtree(item)
    return target


if __name__ == "__main__":
    print("已备份到", backup(Path(__file__).resolve().parents[1] / "backups"))
