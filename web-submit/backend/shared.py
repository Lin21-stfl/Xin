"""师生共用的返回结构、任务列表与作品查询。"""

import json

from db import connection
from fastapi import HTTPException
from storage import signed

SELECT_WORK = """SELECT s.*, c.name class_name, a.title FROM submissions s
 JOIN classes c ON s.class_id=c.id JOIN assignments a ON s.assignment_id=a.id"""


def ok(data=None):
    return {"code": 0, "message": "ok", "data": data}


def work(row, brief=False):
    if not row:
        raise HTTPException(404, "作品不存在")
    result = dict(row)
    if brief:
        for key in ("html_content", "check_result", "assets"):
            result.pop(key)
    else:
        result["check_result"] = json.loads(row["check_result"])
        # 每次授权读取重新签名，避免旧作品一天后失图。
        result["assets"] = {k: signed(v) for k, v in json.loads(row["assets"]).items()}
    return result


def task_list(teacher=False):
    with connection() as db:
        query = "SELECT a.* FROM assignments a WHERE is_active=1"
        if teacher:
            query = """SELECT a.*,(SELECT COUNT(*) FROM submissions WHERE assignment_id=a.id) count
                       FROM assignments a"""
        return [
            dict(r, is_active=bool(r["is_active"]))
            for r in db.execute(query + " ORDER BY a.id DESC")
        ]
