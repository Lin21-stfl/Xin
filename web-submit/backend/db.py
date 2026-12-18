"""SQLite 初始化、连接与事务。PI_DATA_DIR 相对 backend 解析。"""

import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

from auth import ROOT

DATA = (ROOT / os.getenv("PI_DATA_DIR", "./data")).resolve()
DB = DATA / "data.db"
UPLOADS = DATA / "uploads"


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def connection(write=False):
    db = sqlite3.connect(DB, timeout=25, isolation_level=None)
    try:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        # 在读取旧状态之前拿到写锁，避免批改和重交互相覆盖。
        db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
        yield db
        db.commit()
    except BaseException:
        db.rollback()
        raise
    finally:
        db.close()


def initialize():
    UPLOADS.mkdir(parents=True, exist_ok=True)
    with connection(write=True) as db:
        db.executescript((ROOT / "schema.sql").read_text(encoding="utf-8"))
        if db.execute("PRAGMA quick_check").fetchone()[0] != "ok":
            raise RuntimeError("数据库检查未通过，请从备份恢复")
