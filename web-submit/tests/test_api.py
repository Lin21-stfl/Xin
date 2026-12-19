"""使用一次性目录与随机账号，覆盖真实 API 和备份，不读取正式学生数据。"""

import csv
import io
import json
import os
import secrets
import sqlite3
import sys
import tempfile
import unittest
import uuid
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

TEMP = tempfile.TemporaryDirectory()
os.environ.update(
    PI_DATA_DIR=TEMP.name,
    ASSET_SIGN_SECRET=secrets.token_hex(32),
    PI_AUTH_TOKEN_TTL_HOURS="1",
)
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
import auth
import storage
from app import app
from backup import backup

invite_secret = secrets.token_urlsafe(20)
os.environ["TEACHER_REGISTRATION_HASH"] = auth.hash_password(invite_secret)
password = secrets.token_hex(16)
login = {"account": secrets.token_hex(5), "password": password}
os.environ.update(
    TEACHER_ACCOUNT=login["account"], TEACHER_PASSWORD_HASH=auth.hash_password(password)
)
buf = io.BytesIO()
Image.new("RGB", (8, 5), "blue").save(buf, "PNG")
image = buf.getvalue()


class API(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.c = TestClient(app).__enter__()
        cls.token = cls.c.post("/api/auth/login", json=login).json()["data"]["token"]
        cls.h = {"Authorization": "Bearer " + cls.token}
        cls.room = cls.c.post(
            "/api/teacher/classes", json={"name": "七年级"}, headers=cls.h
        ).json()["data"]
        cls.code = cls.room["invite_code"]

    @classmethod
    def tearDownClass(cls):
        cls.c.__exit__(None, None, None)
        TEMP.cleanup()

    def student(self, name=None):
        j = {
            "invite_code": self.code,
            "name": name or secrets.token_hex(4),
            "client_id": str(uuid.uuid4()),
        }
        r = self.c.post("/api/join", json=j)
        self.assertEqual(r.status_code, 200, r.text)
        result = r.json()["data"]
        self.assertEqual(
            self.c.post("/api/join", json=j).json()["data"]["id"], result["id"]
        )
        self.assertEqual(
            self.c.post(
                "/api/join", json=dict(j, client_id=str(uuid.uuid4()))
            ).status_code,
            409,
        )
        return {"token": result["token"], "client_id": result["client_id"]}

    def send(self, s, files=None, **values):
        data = dict(
            s,
            assignment_id=0,
            html_content="<h1>测试</h1>",
            grade="优秀",
            status="graded",
        )
        data.update(values)
        if files:
            return self.c.post(
                "/api/submit", files=files, data={"payload": json.dumps(data)}
            )
        return self.c.post("/api/submit", json=data)

    def test_generation_guards(self):
        request = {"prompt": "介绍猫", "seed": 42}
        url = "/api/generate"
        for extra in (
            {"prompt": " "},
            {"prompt": "x" * 5501},
            {"source": "x" * 22001},
            {"pics": ["private"]},
        ):
            self.assertEqual(
                self.c.post(url, json={**request, **extra}).status_code, 422
            )
        self.assertEqual(
            self.c.post(
                url, json=request, headers={"origin": "http://other.invalid"}
            ).status_code,
            403,
        )
        with patch.dict(os.environ, WEB_SUBMIT_MODEL_PORT=""):
            self.assertEqual(self.c.post(url, json=request).status_code, 503)
        with (
            patch.dict(os.environ, WEB_SUBMIT_MODEL_PORT="30001"),
            patch("app.model_ready", return_value=False),
        ):
            self.assertEqual(self.c.get("/api/health").status_code, 503)

    def test_account_registration(self):
        # 独立测试注册窗口，绝不借用真实配置里的口令。
        url = "/api/auth/register"
        new = {
            "account": "Test_" + secrets.token_hex(3),
            "password": secrets.token_urlsafe(12),
        }
        self.assertEqual(
            self.c.post(url, json=dict(new, invitation="incorrect")).status_code, 403
        )
        self.assertEqual(
            self.c.post(url, json=dict(new, invitation=invite_secret)).status_code, 200
        )
        self.assertEqual(
            self.c.post(url, json=dict(new, invitation=invite_secret)).status_code, 409
        )
        stored = auth.account_file().read_text()
        self.assertNotIn(new["password"], stored)
        self.assertNotIn(invite_secret, stored)
        self.assertEqual(
            self.c.post(
                "/api/auth/login", json=dict(new, password=invite_secret)
            ).status_code,
            401,
        )
        token = self.c.post("/api/auth/login", json=new).json()["data"]["token"]
        self.assertEqual(
            self.c.get(
                "/api/teacher/classes", headers={"Authorization": "Bearer " + token}
            ).status_code,
            200,
        )
        with closing(sqlite3.connect(Path(TEMP.name) / "data.db")) as db, db:
            db.execute("DELETE FROM rate_limits")
        for i in range(11):
            r = self.c.post(url, json=dict(new, invitation="wrong"))
            self.assertEqual(r.status_code, 403 if i < 10 else 429)

    def test_identity_status_csv(self):
        self.assertRegex(self.code, r"^[a-zA-Z0-9]{8}$")
        self.assertEqual(
            self.c.post(
                "/api/classes/lookup", json={"invite_code": "bad12345"}
            ).status_code,
            404,
        )
        s = self.student("=1+2")
        bad = dict(s, client_id=str(uuid.uuid4()))
        self.assertEqual(self.send(bad).status_code, 403)
        w = self.send(s).json()["data"]
        self.assertEqual((w["grade"], w["status"]), ("", "pending"))
        sid = w["id"]
        url = f"/api/teacher/submissions/{sid}"
        self.assertEqual(self.c.get(url).status_code, 401)
        self.assertEqual(
            self.c.post(
                url + "/grade",
                headers=self.h,
                json={"grade": "优秀", "comment": "@批改"},
            ).status_code,
            200,
        )
        self.assertEqual(self.send(s).status_code, 403)
        self.assertEqual(
            self.c.post(
                "/api/assets/upload",
                data=dict(s, submission_id=sid),
                files={"file": ("a.png", image)},
            ).status_code,
            403,
        )
        content = self.c.get(
            "/api/teacher/export.csv",
            params={"name": "=1+2", "assignment_id": 0},
            headers=self.h,
        ).content
        self.assertTrue(content.startswith(b"\xef\xbb\xbf"))
        records = list(csv.reader(io.StringIO(content.decode("utf-8-sig"))))
        self.assertEqual(len(records), 2)
        self.assertEqual(records[1][1], "'=1+2")
        self.assertEqual(records[1][5], "'@批改")
        self.assertEqual(
            self.c.post(
                url + "/return", headers=self.h, json={"return_reason": "少图"}
            ).json()["data"]["status"],
            "returned",
        )
        w2 = self.send(s).json()["data"]
        self.assertEqual(
            (w2["status"], w2["submit_count"], w2["id"]), ("pending", 2, sid)
        )
        self.assertEqual(
            self.c.post(
                url + "/grade",
                headers=self.h,
                json={"grade": "优秀", "submit_count": 1},
            ).status_code,
            409,
        )
        headers = {"X-Student-Token": s["token"], "X-Client-Id": s["client_id"]}
        self.assertEqual(len(self.c.get("/api/me", headers=headers).json()["data"]), 1)
        self.assertEqual(
            self.c.get(
                "/api/me", headers={**headers, "X-Client-Id": bad["client_id"]}
            ).status_code,
            403,
        )

    def test_upload_limits_and_backup(self):
        s = self.student()
        files = [("files", (f"{i}.png", image, "image/png")) for i in range(20)]
        w = self.send(s, files).json()["data"]
        self.assertEqual(len(w["assets"]), 20)
        url = w["assets"]["0.png"]
        self.assertEqual(self.c.get(url).content, image)
        rel = url.split("/", 5)[5]
        self.assertEqual(self.c.get("/api/assets/" + rel).status_code, 403)
        self.assertEqual(self.c.get(url + "x").status_code, 403)
        self.assertEqual(self.c.get(storage.signed(rel, -1)).status_code, 403)
        self.assertEqual(self.send(s, [("files", ("a.png", b"x"))]).status_code, 422)
        self.assertEqual(
            self.send(
                s, [("files", ("a.png", b"x" * (storage.MAX_BYTES + 1)))]
            ).status_code,
            413,
        )
        for who, code in [(s, 413), (self.student(), 403)]:
            res = self.c.post(
                "/api/assets/upload",
                data=dict(who, submission_id=w["id"]),
                files={"file": ("21.png", image)},
            )
            self.assertEqual(res.status_code, code)
        self.assertEqual(self.send(s, assets=["../foreign.png"]).status_code, 422)
        dest = backup(Path(TEMP.name) / "backups")
        self.assertEqual((dest / "uploads" / rel).read_bytes(), image)
        db = sqlite3.connect(dest / "data.db")
        self.assertEqual(
            db.execute(
                "SELECT submit_count FROM submissions WHERE id=?", (w["id"],)
            ).fetchone()[0],
            1,
        )
        db.close()
        self.assertEqual(self.send(s).status_code, 200)
        self.assertEqual(self.c.get(url).status_code, 403)

    def test_tasks(self):
        base = "/api/teacher/assignments"
        task = {"title": "练习", "description": "示例"}
        tid = self.c.post(base, headers=self.h, json=task).json()["data"]["id"]
        self.assertEqual(
            self.c.put(
                base + "/" + str(tid), headers=self.h, json=dict(task, is_active=False)
            ).status_code,
            200,
        )
        self.assertEqual(self.send(self.student(), assignment_id=tid).status_code, 403)
        self.assertEqual(
            self.c.delete(base + "/" + str(tid), headers=self.h).status_code, 200
        )
        self.assertEqual(self.c.delete(base + "/0", headers=self.h).status_code, 409)

    def test_roles_login_and_rate_limit(self):
        foreign = uuid.uuid4().hex
        auth.AUTH_TOKENS[foreign] = {"role": "student", "expires_at": 0}
        path = "/api/teacher/classes"
        self.assertEqual(
            self.c.get(
                path, headers={"Authorization": "Bearer " + foreign}
            ).status_code,
            403,
        )
        auth.AUTH_TOKENS[foreign] = {"role": "admin", "expires_at": 0}
        self.assertEqual(
            self.c.get(
                path, headers={"Authorization": "Bearer " + foreign}
            ).status_code,
            200,
        )
        auth.AUTH_TOKENS[foreign]["expires_at"] = 1
        self.assertEqual(
            self.c.get(
                path, headers={"Authorization": "Bearer " + foreign}
            ).status_code,
            401,
        )
        for n in range(11):
            r = self.c.post("/api/auth/login", json=dict(login, password=""))
            self.assertEqual(r.status_code, 401 if n < 10 else 429)


if __name__ == "__main__":
    unittest.main(verbosity=2)
