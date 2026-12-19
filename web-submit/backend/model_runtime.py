"""平台私有的推理进程。只绑定回环地址，不提供独立的聊天页面。"""

import http.client
import os
import platform
import re
import secrets
import socket
import subprocess
import time
from pathlib import Path

RUNTIME = Path(__file__).resolve().parent / "runtime"
MODEL = "Qwen3-4B-Instruct-2507-Q4_K_M.gguf"
ENGINE = (
    RUNTIME / "engine" / ("llama-server.exe" if os.name == "nt" else "llama-server")
)
MODEL_ID = "Qwen3-4B-Instruct-2507"
HIDDEN = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0


def engine_env():
    # 教师凭证、签名密钥和代理配置不传给模型进程。
    keys = {
        "PATH",
        "SYSTEMROOT",
        "WINDIR",
        "TEMP",
        "TMP",
        "USERPROFILE",
        "HOME",
        "LOCALAPPDATA",
        "APPDATA",
        "LANG",
        "VK_ICD_FILENAMES",
        "XDG_RUNTIME_DIR",
    }
    env = {k: v for k, v in os.environ.items() if k.upper() in keys}
    if platform.system() == "Linux":
        env["LD_LIBRARY_PATH"] = str(ENGINE.parent)
    return env


def device(env):
    selected = os.getenv("MODEL_DEVICE", "auto").strip()
    if selected != "auto":
        if not re.fullmatch(r"none|Vulkan\d+", selected):
            raise RuntimeError("MODEL_DEVICE 请选择 auto、none 或 Vulkan 加设备编号")
        return selected
    listed = subprocess.run(
        [str(ENGINE), "--list-devices"],
        env=env,
        cwd=ENGINE.parent,
        capture_output=True,
        timeout=25,
        creationflags=HIDDEN,
    )
    devices = (listed.stdout + listed.stderr).decode(errors="replace").splitlines()
    # 双显卡笔记本优先独立显卡，避免默认选到核显。
    options = []
    for line in devices:
        match = re.search(r"(Vulkan\d+): (.+?) \((\d+) MiB, (\d+) MiB free", line)
        if match and int(match[4]) >= 3600:
            options.append(
                (int("NVIDIA" in line or "Radeon RX" in line), int(match[4]), match[1])
            )
    return max(options)[2] if options else "none"


def stop_model(proc):
    if proc is None or proc.poll() is not None:
        return
    proc.terminate()
    try:
        proc.wait(8)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait(5)


def model_ready(port, token):
    """只探测托管的回环进程。模型退出时健康检查不能继续报告就绪。"""
    conn = http.client.HTTPConnection("127.0.0.1", int(port), timeout=2)
    try:
        conn.request("GET", "/v1/models", headers={"Authorization": "Bearer " + token})
        with conn.getresponse() as response:
            return response.status == 200 and MODEL_ID.encode() in response.read(16384)
    except (OSError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def start_model():
    if not ENGINE.exists() or not (RUNTIME / MODEL).is_file():
        raise RuntimeError(
            "生成模型未安装，请从项目根目录运行 python tools/setup_model.py"
        )
    env = engine_env()
    selected = device(env)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    token = secrets.token_urlsafe(32)
    env["LLAMA_API_KEY"] = token
    args = [
        str(ENGINE),
        "-m",
        str(RUNTIME / MODEL),
        "--alias",
        MODEL_ID,
        "--host",
        "127.0.0.1",
        "--port",
        str(port),
        "--device",
        selected,
        "-ngl",
        "0" if selected == "none" else "99",
        "--parallel",
        "1",
        "-c",
        "12288",
        "--cache-ram",
        "0",
        "--no-cache-prompt",
        "--no-slots",
        "--no-webui",
        "--offline",
        "--log-disable",
    ]
    print(
        f"正在加载内置模型 {MODEL_ID}（{selected if selected != 'none' else 'CPU'}）…",
        flush=True,
    )
    proc = subprocess.Popen(
        args, env=env, cwd=ENGINE.parent, stdin=subprocess.DEVNULL, creationflags=HIDDEN
    )
    try:
        deadline = time.monotonic() + 125
        while time.monotonic() < deadline:
            if proc.poll() is not None:
                raise RuntimeError(
                    "内置模型启动失败，请检查显卡驱动和可用内存，或在 backend/.env 设置 MODEL_DEVICE=none 后重启"
                )
            if model_ready(port, token):
                print("内置模型已就绪", flush=True)
                return proc, {
                    "WEB_SUBMIT_MODEL_PORT": str(port),
                    "WEB_SUBMIT_MODEL_TOKEN": token,
                }
            time.sleep(0.3)
        raise RuntimeError("模型加载超时，请检查可用内存和运行目录")
    except BaseException:
        stop_model(proc)
        raise
