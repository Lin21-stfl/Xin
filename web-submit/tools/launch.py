"""Windows / Linux 共用启动器。仅首次准备或依赖变化时联网，启动后保持前台监管。"""

import getpass
import hashlib
import http.client
import json
import os
import platform
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import tarfile
import time
import urllib.request
import webbrowser
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACK, FRONT, BIN = ROOT / "backend", ROOT / "frontend", ROOT / "tools" / "bin"
WIN = sys.platform == "win32"
VENV = BACK / ".venv"
PYTHON = VENV / ("Scripts/python.exe" if WIN else "bin/python")
CONFIG = BACK / ".env"
OFFLINE = ROOT / "offline"
CHECKSUMS = {
    "windows_amd64.zip": "98753d5d42650383d00619ac70917a217141f9e92314185bf6c1b8b439cfcfdf8393da0ebb4675c8cb3b23d29a19aabe99dc5aca64fa1bfc3a1ba22509b06871",
    "linux_amd64.tar.gz": "0e85544340290a16ce4bfb76fe7d65e9de1bf3a6e67f5ccfff30b30d27ea4c73e078077b7bf3e58ae60b6b12e44327705287059c775bca5782e8ee85ea7edd75",
    "linux_arm64.tar.gz": "9e5e76d7888542924de2c25353ae87c5f77e2a22c5b1198633cae13688922282e05383d142599205c88d8d80eee5e967d291214d7abce4835329a191b20dd6e0",
}


def command(args, cwd, msg):
    if subprocess.call(args, cwd=cwd):
        raise RuntimeError(msg)


def python_env():
    if sys.version_info < (3, 11):
        raise RuntimeError("需要 Python 3.11 或以上版本")
    if Path(sys.prefix).resolve() != VENV.resolve():
        if not PYTHON.exists():
            command(
                [sys.executable, "-m", "venv", str(VENV)],
                BACK,
                "无法创建虚拟环境，请安装 Python venv",
            )
        return subprocess.call(
            [str(PYTHON), "-X", "utf8", str(Path(__file__).resolve()), *sys.argv[1:]],
            cwd=ROOT,
        )
    marker = VENV / "deps.sha"
    digest = hashlib.sha256((BACK / "requirements.txt").read_bytes()).hexdigest()
    if (
        not marker.exists()
        or marker.read_text() != digest
        or subprocess.call(
            [sys.executable, "-c", "import fastapi,uvicorn,PIL,multipart,dotenv"],
            stderr=subprocess.DEVNULL,
        )
    ):
        wheel_args = []
        if (OFFLINE / "wheels").is_dir():
            if not WIN or sys.version_info[:2] != (3, 11) or sys.maxsize <= 2**32:
                raise RuntimeError("此离线包需要 Windows x64 和 Python 3.11 x64")
            wheel_args = ["--no-index", "--find-links", str(OFFLINE / "wheels")]
        command(
            [
                sys.executable,
                "-X",
                "utf8",
                "-m",
                "pip",
                "install",
                "--disable-pip-version-check",
                *wheel_args,
                "-r",
                "requirements.txt",
            ],
            BACK,
            "后端依赖安装失败，请检查 PyPI 网络或离线包",
        )
        marker.write_text(digest)
    command(
        [sys.executable, "-m", "pip", "check"], BACK, "后端依赖不完整，请检查虚拟环境"
    )
    sys.path.insert(0, str(BACK))


def caddy():
    name = "caddy.exe" if WIN else "caddy"
    path = BIN / name
    if path.is_file():
        return str(path)
    if shutil.which("caddy"):
        return shutil.which("caddy")
    arch = "arm64" if platform.machine().lower() in ("aarch64", "arm64") else "amd64"
    archive = ("windows_" + arch + ".zip") if WIN else ("linux_" + arch + ".tar.gz")
    if archive not in CHECKSUMS or platform.system() not in ("Windows", "Linux"):
        raise RuntimeError("请先安装当前系统适用的 Caddy 2")
    BIN.mkdir(parents=True, exist_ok=True)
    print("首次下载 Caddy 并校验 SHA-512…", flush=True)
    url = (
        "https://github.com/caddyserver/caddy/releases/download/v2.11.9/caddy_2.11.9_"
        + archive
    )
    with urllib.request.urlopen(url, timeout=120) as r:
        data = r.read()
    if hashlib.sha512(data).hexdigest() != CHECKSUMS[archive]:
        raise RuntimeError("Caddy 下载校验失败，请重试或自行安装 Caddy 2")
    file = BIN / archive
    file.write_bytes(data)
    if WIN:
        with zipfile.ZipFile(file) as z:
            binary = z.read(name)
    else:
        with tarfile.open(file) as z:
            binary = z.extractfile(name).read()
    temp = path.with_suffix(".part")
    temp.write_bytes(binary)
    temp.chmod(0o755)
    temp.replace(path)
    file.unlink()
    return str(path)


def frontend(mode):
    node, npm = shutil.which("node"), shutil.which("npm.cmd" if WIN else "npm")
    if (
        not node
        or not npm
        or int(
            subprocess.check_output([node, "-p", "process.versions.node.split('.')[0]"])
        )
        < 18
    ):
        raise RuntimeError("需要 Node.js 18+ 和 npm，请安装后重新启动")
    # 发行包已为两种模式分别构建，首次离线运行也不需要 npm 仓库。
    packaged = OFFLINE / ("demo" if mode == "1" else "lan")
    if (packaged / "index.html").is_file():
        return packaged
    marker = FRONT / "node_modules" / ".xin-deps"
    digest = hashlib.sha256((FRONT / "package-lock.json").read_bytes()).hexdigest()
    if (
        not marker.exists()
        or marker.read_text() != digest
        or any(
            not (marker.parent / name / "package.json").is_file()
            for name in ("vite", "typescript", "react", "antd", "codemirror", "axios")
        )
    ):
        command(
            [npm, "ci", "--no-audit", "--no-fund", "--prefer-offline"],
            FRONT,
            "前端依赖安装失败，请检查 npm 网络或本机缓存",
        )
        marker.write_text(digest)
    os.environ["VITE_DEMO_MODE"] = mode
    build = FRONT / "dist" / ".xin-build"
    source = [
        *FRONT.glob("src/**/*"),
        *FRONT.glob("public/**/*"),
        FRONT / "index.html",
        FRONT / "vite.config.ts",
    ]
    if (
        not build.exists()
        or not (build.parent / "index.html").exists()
        or build.read_text() != mode + digest
        or any(f.stat().st_mtime > build.stat().st_mtime for f in source if f.is_file())
    ):
        command([npm, "run", "build"], FRONT, "前端构建失败，请检查上方错误信息")
        build.write_text(mode + digest)
    return FRONT / "dist"


def configure(demo, init=False):
    import auth
    from dotenv import dotenv_values

    if not CONFIG.exists():
        shutil.copyfile(BACK / ".env.example", CONFIG)
        CONFIG.chmod(0o600)
    values = dotenv_values(CONFIG, interpolate=False)
    changes = {}
    if not values.get("ASSET_SIGN_SECRET"):
        changes["ASSET_SIGN_SECRET"] = secrets.token_hex(32)
    if demo and not values.get("DEMO_PASSWORD_HASH"):
        changes["DEMO_ACCOUNT"] = "demo_" + secrets.token_hex(4)
        changes["DEMO_PASSWORD_HASH"] = auth.hash_password(secrets.token_urlsafe(24))
    # 初始化只设置建号口令，个人教师账号从网页创建。兼容既有单教师环境。
    if init or (
        not demo
        and not values.get("TEACHER_PASSWORD_HASH")
        and not values.get("TEACHER_REGISTRATION_HASH")
    ):
        pwd = getpass.getpass("请设置教师建号口令（至少 8 位，输入不显示） ")
        if (
            len(pwd) < 8
            or not pwd.strip()
            or pwd != getpass.getpass("请再次输入建号口令 ")
        ):
            raise RuntimeError("两次输入不一致或建号口令太短")
        changes["TEACHER_REGISTRATION_HASH"] = auth.hash_password(pwd)
    if changes:
        content = CONFIG.read_text(encoding="utf-8")
        for k, v in changes.items():
            pat = "^" + k + "=.*$"
            content = (
                re.sub(pat, k + "=" + v, content, flags=re.M)
                if re.search(pat, content, re.M)
                else content + "\n" + k + "=" + v + "\n"
            )
        temp = CONFIG.with_suffix(".env.tmp")
        temp.write_text(content, encoding="utf-8")
        temp.chmod(0o600)
        temp.replace(CONFIG)
        values.update(changes)
    for key, value in values.items():
        if value and not key.startswith("VITE_"):
            os.environ.setdefault(key, value)
    for k, v in changes.items():
        os.environ[k] = v
    os.environ["PI_DEMO_USERS_ENABLED"] = "1" if demo else "0"
    if demo:
        os.environ["PI_DATA_DIR"] = str(ROOT / "state" / "demo")
    auth.validate_settings()


def local_page(port, path):
    # 端口的占用者可能是别的程序。只访问回环地址，既不使用代理也不跟随跳转。
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=1)
    try:
        conn.request("GET", path)
        with conn.getresponse() as response:
            if response.status == 200:
                return response.read(16384)
    except (OSError, http.client.HTTPException):
        pass
    finally:
        conn.close()
    return b""


def healthy(port):
    try:
        result = json.loads(local_page(port, "/api/health"))
        return (
            isinstance(result, dict)
            and result.get("code") == 0
            and isinstance(result.get("data"), dict)
            and result["data"].get("status") == "ok"
        )
    except (ValueError, RecursionError):
        return False


def running_demo(port):
    # 只认本机演示构建的入口（包含资源版本），不能把正式站或其他网站当成演示。
    index = OFFLINE / "demo" / "index.html"
    try:
        if not index.is_file():
            dist = FRONT / "dist"
            if not (dist / ".xin-build").read_text().startswith("1"):
                return False
            index = dist / "index.html"
        expected = index.read_bytes()
    except (OSError, UnicodeError):
        return False
    return (
        b'id="root"' in expected and local_page(port, "/") == expected and healthy(port)
    )


def ready(port, proc):
    for _ in range(80):
        if proc.poll() is not None:
            raise RuntimeError(f"服务提前退出，请检查端口 {port}、目录权限和上方日志")
        if healthy(port):
            return
        time.sleep(0.25)
    raise RuntimeError(f"端口 {port} 健康检查超时，请核对配置")


def reuse_demo_if_busy(demo, port, api):
    """检查两个端口。只有已验证的演示可以复用，其他冲突明确报错。"""
    web_key = "DEMO_PORT" if demo else "WEB_PORT"
    if not all(1 <= p <= 65535 for p in (port, api)) or api == port:
        raise RuntimeError(f"{web_key} 和 API_PORT 应为不同的 1 至 65535 之间的端口")
    for p, key in ((port, web_key), (api, "API_PORT")):
        try:
            with socket.socket() as sock:
                # Windows 默认允许通配地址与单独的网卡地址重叠，预检时要排除这种情况。
                if WIN and not demo and p == port:
                    sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
                sock.bind(("127.0.0.1" if demo or p == api else "0.0.0.0", p))
        except OSError as e:
            if demo:
                # 只有后端已监听而网页尚未就绪时，才给第一个启动窗口留出等待时间。
                deadline = time.monotonic() + (2 if p == api else 0)
                while True:
                    if running_demo(port):
                        return True
                    if time.monotonic() >= deadline:
                        break
                    time.sleep(0.25)
            raise RuntimeError(
                f"端口 {p} 已占用或无权限（{key}），未停止任何已有服务。"
                f"请检查原启动窗口，或在 backend/.env 中修改 {key}。"
                + (
                    "更换演示端口后浏览器会使用独立的本地数据。"
                    if key == "DEMO_PORT"
                    else ""
                )
            ) from e
    return False


def serve(demo):
    from backup import backup

    port = int(os.getenv("DEMO_PORT", "3000") if demo else os.getenv("WEB_PORT", "80"))
    api = int(os.getenv("API_PORT", "8000"))
    url = f"http://127.0.0.1:{port}"
    if reuse_demo_if_busy(demo, port, api):
        print(f"离线演示已在运行 {url} ，正在使用原服务。", flush=True)
        if "--check" in sys.argv:
            print("自检通过，原服务继续运行。", flush=True)
        elif "--no-browser" not in sys.argv:
            webbrowser.open(url)
        return
    exe = caddy()
    root = frontend("1" if demo else "0")
    os.environ.update(
        WEB_PORT=str(port),
        WEB_ROOT=root.as_posix(),
        WEB_BIND="127.0.0.1" if demo else "0.0.0.0",
        API_UPSTREAM=f"127.0.0.1:{api}",
    )
    procs = []
    # 只传服务实际需要的配置给后端；静态服务器不继承账号和签名密钥。
    web_env = {
        k: v
        for k, v in os.environ.items()
        if not k.startswith(("TEACHER_", "DEMO_", "ASSET_", "PI_"))
    }
    try:
        procs.append(
            subprocess.Popen(
                [
                    sys.executable,
                    "-X",
                    "utf8",
                    "-m",
                    "uvicorn",
                    "app:app",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    str(api),
                    "--no-access-log",
                    "--no-server-header",
                ],
                cwd=BACK,
            )
        )
        ready(api, procs[-1])
        procs.append(
            subprocess.Popen(
                [exe, "run", "--config", "deploy/Caddyfile"], cwd=ROOT, env=web_env
            )
        )
        ready(port, procs[-1])
        print(
            ("离线演示" if demo else "局域网服务")
            + " 已就绪 "
            + url
            + "  健康检查通过，按 Ctrl+C 停止",
            flush=True,
        )
        if not demo:
            print(
                f"学生访问地址为 http://服务器局域网IP:{port} ，请使用实际无线网或以太网地址",
                flush=True,
            )
        if "--check" in sys.argv:
            if b'id="root"' not in local_page(port, "/"):
                raise RuntimeError("前端入口不完整，请重新构建")
            print("自检通过，准备停止测试服务", flush=True)
            return
        if "--no-browser" not in sys.argv:
            webbrowser.open(url)
        next_backup = 0
        while all(p.poll() is None for p in procs):
            if not demo and time.time() >= next_backup:
                try:
                    backup(ROOT / "backups", daily=True)
                except Exception as e:
                    print("自动备份失败，请检查磁盘与备份目录", e, flush=True)
                next_backup = time.time() + 1800
            time.sleep(0.5)
        raise RuntimeError("服务意外中止，请检查上方日志")
    finally:
        for p in reversed(procs):
            if p.poll() is None:
                p.terminate()
                try:
                    p.wait(5)
                except subprocess.TimeoutExpired:
                    p.kill()


def main():
    if len(sys.argv) > 1 and sys.argv[1] not in ("demo", "lan", "backup", "init"):
        raise RuntimeError("启动参数应为 demo、lan、backup 或 init")
    result = python_env()
    if result is not None:
        return result
    action = sys.argv[1] if len(sys.argv) > 1 else "demo"
    if action == "backup":
        from backup import backup

        print("备份完成", backup(ROOT / "backups"))
        return 0
    demo = action == "demo"
    configure(demo, init=action == "init")
    if action == "init":
        print("建号口令已保存至 backend/.env。请重启服务，在右上角教师端选择创建账号。")
        return 0
    serve(demo)
    return 0


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        print("服务已停止")
    except Exception as exc:
        print(
            "操作失败，请检查运行环境、网络和 backend/.env 配置。", exc, file=sys.stderr
        )
        sys.exit(1)
