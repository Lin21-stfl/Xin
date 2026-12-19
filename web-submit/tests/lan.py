"""真实 Caddy + Uvicorn + Chrome 多进程验收。使用随机口令、独立临时库和指定本机 IP。"""

import json
import os
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACK = ROOT / "backend"
sys.path.insert(0, str(BACK))
import auth
from model_runtime import start_model, stop_model

ip = sys.argv[1] if len(sys.argv) > 1 else "127.0.0.1"
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def port(host):
    with socket.socket() as s:
        s.bind((host, 0))
        return s.getsockname()[1]


def request(url, data=None, token=None, raw=False):
    hdr = {"Authorization": "Bearer " + token} if token else {}
    hdr["Content-Type"] = "application/json"
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(base + url, data=body, headers=hdr)
    with opener.open(req, timeout=8) as r:
        return r.read() if raw else json.load(r)["data"]


@contextmanager
def serve(path, generate=False):
    env["PI_DATA_DIR"] = str(path)
    children = []
    engine = None
    runtime = {}
    try:
        if generate:
            engine, runtime = start_model()
        children.append(
            subprocess.Popen(
                [
                    sys.executable,
                    "-X",
                    "utf8",
                    "-m",
                    "uvicorn",
                    "app:app",
                    "--port",
                    str(api_port),
                    "--no-access-log",
                ],
                cwd=BACK,
                env={**env, **runtime},
            )
        )
        children.append(
            subprocess.Popen(
                [exe, "run", "--config", "deploy/Caddyfile"],
                cwd=ROOT,
                env={
                    k: v
                    for k, v in env.items()
                    if not k.startswith(
                        ("TEACHER_", "PI_", "ASSET_", "WEB_SUBMIT_MODEL_")
                    )
                },
                stderr=subprocess.DEVNULL,
            )
        )
        for _ in range(80):
            if any(p.poll() is not None for p in children):
                raise RuntimeError("Caddy 或后端启动失败")
            try:
                if request("/api/health")["status"] == "ok":
                    break
            except OSError:
                time.sleep(0.2)
        else:
            raise TimeoutError("健康检查超时")
        yield request("/api/auth/login", credentials)["token"]
    finally:
        for p in children[::-1]:
            p.terminate()
            p.wait(8)
        stop_model(engine)


api_port = port("127.0.0.1")
web_port = port(ip)
base = f"http://{ip}:{web_port}"
exe = shutil.which("caddy") or str(
    ROOT / "tools/bin" / ("caddy.exe" if os.name == "nt" else "caddy")
)
registration = secrets.token_urlsafe(18)
created = {"account": secrets.token_hex(6), "password": secrets.token_urlsafe(14)}
credentials = {"account": secrets.token_hex(6), "password": secrets.token_hex(16)}
env = dict(
    os.environ,
    TEACHER_REGISTRATION_HASH=auth.hash_password(registration),
    TEACHER_ACCOUNT=credentials["account"],
    TEACHER_PASSWORD_HASH=auth.hash_password(credentials["password"]),
    ASSET_SIGN_SECRET=secrets.token_hex(32),
    WEB_PORT=str(web_port),
    WEB_BIND=ip,
    API_UPSTREAM=f"127.0.0.1:{api_port}",
    WEB_ROOT=(ROOT / "frontend" / os.getenv("TEST_DIST", "dist")).as_posix(),
)

with tempfile.TemporaryDirectory() as tmp:
    data = Path(tmp) / "data"
    with serve(data, True) as token:
        room = request("/api/teacher/classes", {"name": "七年级一班"}, token)
        task = request(
            "/api/teacher/assignments",
            {"title": "我的校园生活", "description": "制作我的校园主页"},
            token,
        )
        test_env = dict(
            os.environ,
            TEST_URL=base,
            TEST_REGISTRATION=registration,
            TEST_CREATED_ACCOUNT=created["account"],
            TEST_CREATED_PASSWORD=created["password"],
            TEST_ACCOUNT=credentials["account"],
            TEST_PASSWORD=credentials["password"],
            TEST_INVITE=room["invite_code"],
        )
        subprocess.run(
            ["node", "tests/browser.mjs"],
            env=test_env,
            cwd=ROOT / "frontend",
            check=True,
        )
        rows = request("/api/teacher/submissions", token=token)
        assert len(rows) == 1 and rows[0]["submit_count"] == 2
        path = "/api/teacher/submissions/" + str(rows[0]["id"])
        graded = request(path + "/grade", {"grade": "良好", "comment": "=1+2"}, token)
        pic = request(graded["assets"]["a.png"], raw=True)
        assert pic.startswith(b"\x89PNG")
        csv = request("/api/teacher/export.csv", token=token, raw=True)
        assert b"'=1+2" in csv
        (ROOT / "frontend/test-results/export.csv").write_bytes(csv)
        os.environ.update(PI_DATA_DIR=str(data))
        from backup import backup

        snap = backup(Path(tmp) / "copies")
    for folder in (data, snap):
        with serve(folder) as token:
            assert request("/api/auth/login", created)["role"] == "teacher"
            row = request(path, token=token)
            assert row["grade"] == "良好" and row["comment"] == "=1+2"
            assert request(row["assets"]["a.png"], raw=True) == pic
    print(
        "PASS Caddy LAN", base, "restart and backup restore: grade, image, rows intact"
    )
