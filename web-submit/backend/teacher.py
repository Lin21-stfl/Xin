"""受统一角色守卫保护的教师管理、批改和导出接口。"""

import csv
import io
import secrets
import string
from typing import Literal

from auth import require_teacher
from db import connection, now
from fastapi import APIRouter, Depends, HTTPException, Response
from models import Review, Room, Task
from shared import SELECT_WORK, ok, task_list, work

router = APIRouter(prefix="/api/teacher", dependencies=[Depends(require_teacher)])
LABELS = {"pending": "待批改", "graded": "已批改", "returned": "待修改"}


def invitation(db):
    while True:
        code = "".join(
            secrets.choice(string.ascii_letters + string.digits) for _ in range(8)
        )
        if not db.execute(
            "SELECT 1 FROM classes WHERE invite_code=?", (code,)
        ).fetchone():
            return code


@router.get("/classes")
def rooms():
    with connection() as db:
        classes = {
            r["id"]: {**r, "students": []}
            for r in db.execute("SELECT * FROM classes ORDER BY id DESC")
        }
        for row in db.execute("SELECT id,name,class_id FROM students ORDER BY id"):
            classes[row["class_id"]]["students"].append(
                {"id": row["id"], "name": row["name"]}
            )
        return ok(list(classes.values()))


@router.post("/classes")
def create_room(req: Room):
    if not req.name.strip():
        raise HTTPException(422, "班级名称不能为空")
    with connection(True) as db:
        code = invitation(db)
        rid = db.execute(
            "INSERT INTO classes(name,invite_code) VALUES(?,?)",
            (req.name.strip(), code),
        ).lastrowid
        return ok({"id": rid, "invite_code": code})


@router.post("/classes/{rid}/refresh-code")
def refresh_code(rid: int):
    with connection(True) as db:
        code = invitation(db)
        if not db.execute(
            "UPDATE classes SET invite_code=? WHERE id=?", (code, rid)
        ).rowcount:
            raise HTTPException(404, "找不到班级")
        return ok({"invite_code": code})


@router.get("/assignments")
def assignments():
    return ok(task_list(True))


@router.post("/assignments")
@router.put("/assignments/{aid}")
def save_assignment(req: Task, aid: int | None = None):
    if aid == 0:
        raise HTTPException(403, "课堂练习不可修改")
    values = (
        req.title,
        req.description,
        req.due_at.isoformat(timespec="minutes") if req.due_at else None,
        req.is_active,
    )
    with connection(True) as db:
        if aid is None:
            aid = db.execute(
                "INSERT INTO assignments(title,description,due_at,is_active) VALUES(?,?,?,?)",
                values,
            ).lastrowid
        elif not db.execute(
            "UPDATE assignments SET title=?,description=?,due_at=?,is_active=? WHERE id=?",
            (*values, aid),
        ).rowcount:
            raise HTTPException(404, "任务不存在")
        return ok({"id": aid})


@router.delete("/assignments/{aid}")
def remove_assignment(aid: int):
    with connection(True) as db:
        if (
            not aid
            or db.execute(
                "SELECT 1 FROM submissions WHERE assignment_id=?", (aid,)
            ).fetchone()
        ):
            raise HTTPException(409, "课堂练习或已有提交的任务不能删除")
        if not db.execute("DELETE FROM assignments WHERE id=?", (aid,)).rowcount:
            raise HTTPException(404, "任务不存在")
        return ok()


def filtered(
    class_id: int | None = None,
    assignment_id: int | None = None,
    status: Literal["graded", "returned", "pending"] | None = None,
    name: str = "",
):
    clauses, params = ["1=1"], []
    for column, value in (
        ("s.class_id", class_id),
        ("s.assignment_id", assignment_id),
        ("s.status", status),
    ):
        if value is not None:
            clauses.append(column + "=?")
            params.append(value)
    if name:
        clauses.append("instr(s.student_name,?)>0")
        params.append(name.strip())
    query = (
        SELECT_WORK
        + " WHERE "
        + " AND ".join(clauses)
        + " ORDER BY s.submitted_at DESC,s.id DESC"
    )
    with connection() as db:
        return [work(r, brief=True) for r in db.execute(query, params)]


@router.get("/submissions")
def works(rows=Depends(filtered)):
    return ok(rows)


@router.get("/submissions/{sid}")
def detail(sid: int):
    with connection() as db:
        return ok(work(db.execute(SELECT_WORK + " WHERE s.id=?", (sid,)).fetchone()))


@router.post("/submissions/{sid}/{action}")
def review(sid: int, action: Literal["grade", "return"], req: Review):
    back = action == "return"
    if back and not req.return_reason.strip():
        raise HTTPException(422, "请填写退回原因")
    if not back and req.grade not in ("优秀", "良好", "待改进"):
        raise HTTPException(422, "请选择有效的等级")
    with connection(True) as db:
        fields = (
            ("returned", "", "", req.return_reason.strip())
            if back
            else ("graded", req.grade, req.comment, "")
        )
        updated = db.execute(
            """UPDATE submissions SET status=?,grade=?,comment=?,return_reason=?,updated_at=?
            WHERE id=? AND (? IS NULL OR submit_count=?)""",
            (*fields, now(), sid, req.submit_count, req.submit_count),
        )
        if not updated.rowcount:
            raise HTTPException(409, "作品已更新或不存在，请刷新后再批改")
        return ok(work(db.execute(SELECT_WORK + " WHERE s.id=?", (sid,)).fetchone()))


def csv_field(value):
    text = str(value)
    return (
        "'" + text
        if text.lstrip().lstrip("\ufeff").lstrip().startswith(("=", "+", "-", "@"))
        else text
    )


@router.get("/export.csv")
def export(rows=Depends(filtered)):
    out = io.StringIO(newline="")
    writer = csv.writer(out)
    writer.writerow(
        [
            "班级",
            "姓名",
            "任务",
            "状态",
            "等级",
            "评语",
            "退回原因",
            "提交次数",
            "提交时间",
        ]
    )
    for r in rows:
        writer.writerow(
            map(
                csv_field,
                [
                    r["class_name"],
                    r["student_name"],
                    r["title"],
                    LABELS[r["status"]],
                    r["grade"],
                    r["comment"],
                    r["return_reason"],
                    r["submit_count"],
                    r["submitted_at"],
                ],
            )
        )
    return Response(
        out.getvalue().encode("utf-8-sig"),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=works.csv"},
    )
