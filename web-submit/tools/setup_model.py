"""首次安装内置模型和推理程序，断点续传，整体验证后才放入运行目录。"""

import concurrent.futures
import hashlib
import os
import platform
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import zipfile
from pathlib import Path

BACK = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACK))
from model_runtime import ENGINE, MODEL, RUNTIME

MODEL_SIZE = 2497281120
DIGEST = "3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597"
SOURCES = [
    "https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/"
    + MODEL,
    "https://www.modelscope.cn/models/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/master/"
    + MODEL,
]
RELEASE = "b13494"
ARCHIVES = {
    "win-vulkan-x64.zip": "8f818781ad7e71cd4456761a57a8dde9b070dc4ec925d8aa76fc5ba84985452f",
    "win-cpu-x64.zip": "60d3182c9ef369847771545e47a28904823e3309ca5c36044f1ab503c00acf9f",
    "ubuntu-x64.tar.gz": "915b07b75f909bde5609a7632738b19c3beff3f802b0af9cf014d39669248cb1",
    "ubuntu-vulkan-x64.tar.gz": "02f80114263ec5af6f4f63a2d981d592a878aba49e28a331ba198afcb650f2a2",
}


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def fetch(url, file, span=None):
    exe = shutil.which("curl.exe" if os.name == "nt" else "curl")
    if not exe:
        raise RuntimeError("首次安装需要 curl，请安装后再启动")
    args = [
        exe,
        "-q",
        "-fsSL",
        "--proto",
        "=https",
        "--proto-redir",
        "=https",
        "--connect-timeout",
        "20",
        "--max-time",
        "180",
        "-o",
        str(file),
    ]
    if span:
        args += [
            "--range",
            f"{span[0]}-{span[1]}",
            "--max-filesize",
            str(span[1] - span[0] + 1),
        ]
    return subprocess.run([*args, url], capture_output=True).returncode == 0


def install_engine():
    if ENGINE.is_file():
        return
    if platform.machine().lower() not in (
        "amd64",
        "x86_64",
    ) or platform.system() not in ("Windows", "Linux"):
        raise RuntimeError(
            "自动安装仅支持 Windows / Linux x64，请安装对应的 llama-server 到 backend/runtime/engine"
        )
    if os.name == "nt":
        vulkan = (
            Path(os.getenv("SystemRoot", "C:/Windows")) / "System32/vulkan-1.dll"
        ).exists()
        kind = "win-vulkan-x64.zip" if vulkan else "win-cpu-x64.zip"
    else:
        kind = (
            "ubuntu-vulkan-x64.tar.gz"
            if os.getenv("MODEL_DEVICE", "").startswith("Vulkan")
            else "ubuntu-x64.tar.gz"
        )
    url = f"https://github.com/ggml-org/llama.cpp/releases/download/{RELEASE}/llama-{RELEASE}-bin-{kind}"
    print("首次安装网页生成组件…", flush=True)
    with tempfile.TemporaryDirectory(dir=RUNTIME) as tmp:
        archive = Path(tmp) / kind
        if not fetch(url, archive) or digest(archive) != ARCHIVES[kind]:
            raise RuntimeError("推理组件下载或校验失败，请检查网络后重试")
        stage = Path(tmp) / "files"
        stage.mkdir()
        if kind.endswith(".zip"):
            with zipfile.ZipFile(archive) as z:
                z.extractall(stage)
        else:
            with tarfile.open(archive) as t:
                t.extractall(stage, filter="data")
        exe = next(stage.rglob(ENGINE.name))
        shutil.copytree(exe.parent, ENGINE.parent, dirs_exist_ok=True, symlinks=True)
        ENGINE.chmod(0o755)


def install_weights():
    path = RUNTIME / MODEL
    if path.is_file() and path.stat().st_size == MODEL_SIZE and digest(path) == DIGEST:
        return
    print("首次准备 Qwen3-4B 中文模型，约 2.5 GB，支持分段续传。", flush=True)
    folder = RUNTIME / "chunks"
    folder.mkdir(exist_ok=True)
    size = 16 * 1024 * 1024
    total = (MODEL_SIZE + size - 1) // size

    def download(i):
        start = i * size
        end = min(start + size, MODEL_SIZE) - 1
        saved = folder / str(i)
        if saved.is_file() and saved.stat().st_size == end - start + 1:
            return
        temp = folder / (str(i) + ".part")
        for j in range(8):
            url = SOURCES[(i + j) % len(SOURCES)]
            if (
                fetch(url, temp, (start, end))
                and temp.stat().st_size == end - start + 1
            ):
                temp.replace(saved)
                return
            time.sleep(1 + j)
        raise RuntimeError(
            f"模型第 {i + 1} 段下载中断，请检查网络后重新启动，可接续已下载部分。"
        )

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        for i, _ in enumerate(pool.map(download, range(total)), 1):
            if i % 5 == 0 or i == total:
                print(f"模型下载 {i}/{total}", flush=True)
    combined = RUNTIME / "combined.part"
    with combined.open("wb") as output:
        for i in range(total):
            with (folder / str(i)).open("rb") as chunk:
                shutil.copyfileobj(chunk, output)
    if digest(combined) != DIGEST:
        combined.unlink()
        for i in range(total):
            (folder / str(i)).unlink()
        raise RuntimeError("模型校验未通过，请重新启动以重新下载")
    combined.replace(path)
    for i in range(total):
        (folder / str(i)).unlink()


def ensure():
    RUNTIME.mkdir(exist_ok=True)
    install_engine()
    install_weights()


if __name__ == "__main__":
    try:
        ensure()
        print("模型与推理组件就绪")
    except (OSError, RuntimeError) as exc:
        sys.exit(f"安装失败。{exc}")
