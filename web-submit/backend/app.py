"""同域 FastAPI 入口。学生读写仅信任令牌与浏览器 UUID 对应的数据库记录。"""

import json
import logging
import os
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager
from uuid import UUID

import auth
import generation
import storage
import teacher
from db import connection, initialize, now
from fastapi import (
    Depends,
    FastAPI,
    File,
    Form,
    Header,
    HTTPException,
    Request,
    UploadFile,
)
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from model_runtime import MODEL_ID, model_ready, start_model, stop_model
from models import Code, Join, Login, Register, Submit
from pydantic import ValidationError
from shared import SELECT_WORK, ok, task_list, work
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException as StarError


@asynccontextmanager
async def lifespan(_app):
    auth.validate_settings()
    initialize()
    proc = None
    if os.getenv("MODEL_MANAGED_IN_APP") == "1":
        proc, settings = start_model()
        os.environ.update(settings)
    try:
        yield
    finally:
        stop_model(proc)


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(teacher.router)
app.include_router(generation.router)


@app.middleware("http")
async def private_response(request: Request, call_next):
    try:
        response = await call_next(request)
    except Exception as exc:
        logging.error(
            "服务异常 %s，请检查数据目录权限、磁盘空间和服务配置", type(exc).__name__
        )
        response = error(500, "服务异常，请检查数据目录、磁盘空间和服务配置")
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


def error(code, msg):
    return JSONResponse(
        {"code": code * 10, "message": msg, "data": None}, status_code=code
    )


@app.exception_handler(StarError)
async def http_error(_, exc):
    return error(exc.status_code, exc.detail)


@app.exception_handler(RequestValidationError)
async def invalid(_, exc):
    return error(422, "请检查输入格式、必填字段和长度")


@app.get("/api/health")
def health():
    with connection() as db:
        if not db.execute("SELECT 1 FROM assignments WHERE id=0").fetchone():
            raise HTTPException(503, "课堂练习初始化失败")
    port = os.getenv("WEB_SUBMIT_MODEL_PORT")
    if port and not model_ready(port, os.getenv("WEB_SUBMIT_MODEL_TOKEN", "")):
        raise HTTPException(503, "内置模型未就绪")
    return ok(
        {
            "status": "ok",
            "platform": "web-submit",
            "model": MODEL_ID if port else None,
        }
    )


def attempt(request, kind):
    # 仅累计失败次数。先占一次名额，避免并发爆破绕过限流。
    key = kind + ":" + (request.client.host if request.client else "unknown")
    stamp = int(time.time())
    with connection(True) as db:
        db.execute("DELETE FROM rate_limits WHERE window_start<=?", (stamp - 60,))
        db.execute(
            """INSERT INTO rate_limits VALUES(?,1,?)
                     ON CONFLICT(key) DO UPDATE SET attempts=attempts+1""",
            (key, stamp),
        )
        if db.execute(
            "SELECT attempts FROM rate_limits WHERE key=?", (key,)
        ).fetchone()[0] > (10 if kind in {"login", "register"} else 60):
            raise HTTPException(429, "尝试过于频繁，请一分钟后重试")
    return key


def success(key):
    with connection(True) as db:
        db.execute(
            "UPDATE rate_limits SET attempts=max(0,attempts-1) WHERE key=?", (key,)
        )


@app.post("/api/auth/login")
def login(req: Login, request: Request):
    key = attempt(request, "login")
    token = auth.login(req.account, req.password)
    success(key)
    return ok({"token": token, "role": "teacher"})


@app.post("/api/auth/register")
def register(req: Register, request: Request):
    key = attempt(request, "register")
    auth.register(req.account, req.password, req.invitation)
    success(key)
    return ok({"created": True})


@app.post("/api/auth/logout")
def logout(token=Depends(auth.require_teacher)):
    auth.logout(token)
    return ok()


def classroom(db, code):
    row = db.execute(
        "SELECT id,name FROM classes WHERE invite_code=?", (code,)
    ).fetchone()
    if not row:
        raise HTTPException(404, "邀请码不正确，请向老师确认")
    return row


@app.post("/api/classes/lookup")
def lookup(req: Code, request: Request):
    key = attempt(request, "invite")
    with connection() as db:
        room = classroom(db, req.invite_code)
    success(key)
    return ok(dict(room))


@app.post("/api/join")
def join(req: Join, request: Request):
    key = attempt(request, "invite")
    name, client = req.name.strip(), str(req.client_id)
    if not name:
        raise HTTPException(422, "请填写姓名")
    with connection(True) as db:
        room = classroom(db, req.invite_code)
        try:
            db.execute(
                """INSERT INTO students(class_id,name,client_id,token) VALUES(?,?,?,?)
                         ON CONFLICT(class_id,name) DO NOTHING""",
                (room["id"], name, client, secrets.token_urlsafe(32)),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(409, "该浏览器身份已绑定其他学生") from None
        student = db.execute(
            "SELECT * FROM students WHERE class_id=? AND name=?", (room["id"], name)
        ).fetchone()
        if student["client_id"] != client:
            raise HTTPException(409, "该姓名已在其他浏览器加入，请使用原浏览器")
    success(key)
    return ok(dict(student, class_name=room["name"]))


def verify_student(db, token, client):
    student = db.execute(
        "SELECT * FROM students WHERE token=? AND client_id=?", (token, str(client))
    ).fetchone()
    if not student:
        raise HTTPException(403, "身份与浏览器不匹配，请重新加入班级")
    return student


def identity(x_student_token: str = Header(""), x_client_id: str = Header("")):
    with connection() as db:
        return verify_student(db, x_student_token, x_client_id)


@app.get("/api/assignments")
def assignments(_student=Depends(identity)):
    return ok(task_list())


@app.get("/api/me")
def me(student=Depends(identity)):
    with connection() as db:
        return ok(
            [
                work(r)
                for r in db.execute(
                    SELECT_WORK
                    + " WHERE s.student_id=? ORDER BY s.submitted_at DESC,s.id DESC",
                    (student["id"],),
                )
            ]
        )


def write_submission(req: Submit, files):
    if not req.html_content.strip():
        raise HTTPException(422, "请先填写作品代码")
    with connection() as db:
        verify_student(db, req.token, req.client_id)
    incoming = storage.inspect_images(files)
    with connection(True) as db:
        s = verify_student(db, req.token, req.client_id)
        if not db.execute(
            "SELECT 1 FROM assignments WHERE id=? AND is_active=1", (req.assignment_id,)
        ).fetchone():
            raise HTTPException(403, "该任务未开放")
        stamp = now()
        checks = json.dumps(
            [c.model_dump(exclude_none=True) for c in req.check_result],
            ensure_ascii=False,
        )
        # UPSERT 直接在 SQL 中守卫状态。学生没有修改评分字段的入口。
        changed = db.execute(
            """INSERT INTO submissions(assignment_id,class_id,student_id,student_name,
            html_content,check_result,checker_version,submitted_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)
            ON CONFLICT(student_id,assignment_id) DO UPDATE SET
            html_content=excluded.html_content,check_result=excluded.check_result,checker_version=excluded.checker_version,
            status='pending',grade='',comment='',return_reason='',submit_count=submit_count+1,
            submitted_at=excluded.submitted_at,updated_at=excluded.updated_at
            WHERE submissions.status IN ('pending','returned')""",
            (
                req.assignment_id,
                s["class_id"],
                s["id"],
                s["name"],
                req.html_content,
                checks,
                req.checker_version,
                stamp,
                stamp,
            ),
        )
        if not changed.rowcount:
            raise HTTPException(403, "已批改的提交不可修改")
        row = db.execute(
            "SELECT * FROM submissions WHERE student_id=? AND assignment_id=?",
            (s["id"], req.assignment_id),
        ).fetchone()
        assets = storage.store_images(row, req.assets, incoming)
        sid = row["id"]
        db.execute(
            "UPDATE submissions SET assets=? WHERE id=?", (json.dumps(assets), sid)
        )
        saved = work(db.execute(SELECT_WORK + " WHERE s.id=?", (sid,)).fetchone())
    cleanup(sid)
    return ok(saved)


def cleanup(sid):
    try:
        storage.clean_images(sid)
    except (OSError, sqlite3.Error):
        logging.warning("作品 %s 已保存，旧图片清理失败", sid)


@app.post("/api/submit")
async def submit(request: Request):
    # 兼容直接 JSON 和含图片的 multipart。首次提交无需预分配空白记录。
    try:
        if request.headers.get("content-type", "").startswith("multipart/form-data"):
            async with request.form(
                max_files=20, max_fields=1, max_part_size=10 * 1024 * 1024
            ) as form:
                data = Submit.model_validate_json(form.get("payload"))
                files = form.getlist("files")
                if any(not hasattr(f, "file") for f in files):
                    raise HTTPException(422, "图片字段格式错误")
                return await run_in_threadpool(write_submission, data, files)
        data = Submit.model_validate(await request.json())
    except (ValidationError, ValueError, TypeError):
        raise HTTPException(
            422, "提交内容格式有误，请检查作品、身份和图片数量"
        ) from None
    return await run_in_threadpool(write_submission, data, [])


@app.post("/api/assets/upload")
def upload(
    file: UploadFile = File(),
    submission_id: int = Form(),
    token: str = Form(),
    client_id: UUID = Form(),
):
    with connection(True) as db:
        s = verify_student(db, token, client_id)
        row = db.execute(
            """SELECT s.* FROM submissions s JOIN assignments a ON s.assignment_id=a.id
            WHERE s.id=? AND s.student_id=? AND s.status IN ('pending','returned') AND a.is_active=1""",
            (submission_id, s["id"]),
        ).fetchone()
        if not row:
            raise HTTPException(403, "不能修改这份作品的图片")
        assets = storage.store_images(
            row, list(json.loads(row["assets"])), storage.inspect_images([file])
        )
        db.execute(
            "UPDATE submissions SET assets=?,updated_at=? WHERE id=?",
            (json.dumps(assets), now(), submission_id),
        )
    cleanup(submission_id)
    return ok({name: storage.signed(path) for name, path in assets.items()})


@app.get("/api/assets/{resource:path}")
def asset(resource: str):
    return FileResponse(
        storage.authorized_file(resource),
        headers={"Content-Security-Policy": "default-src 'none'; sandbox"},
    )
