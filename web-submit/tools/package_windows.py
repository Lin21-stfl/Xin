"""从 Git 快照生成 Windows x64 + Python 3.11 断网交付包。依赖与密钥不进 Git。"""

import os
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from launch import BACK, FRONT, ROOT, caddy


def package(output, wheels):
    if sys.platform != "win32" or sys.version_info[:2] != (3, 11):
        raise RuntimeError("请在 Windows 的 Python 3.11 x64 环境打包")
    if not (FRONT / "node_modules/vite").is_dir():
        raise RuntimeError("请先在 frontend 安装依赖")
    source = (
        subprocess.check_output(["git", "ls-files", "-z", "--", "."], cwd=ROOT)
        .decode()
        .split("\0")
    )
    files = [Path(p) for p in source if p]
    for p in files:
        if (
            (p.name.startswith(".env") and p.name != ".env.example")
            or p.suffix in (".db", ".env", ".log", ".zip")
            or set(p.parts)
            & {
                "uploads",
                "state",
                "node_modules",
                ".venv",
                "data",
                "backups",
                "offline",
            }
        ):
            raise RuntimeError(f"发现不应打包的文件 {p}")
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        if not wheels:
            wheels = folder / "wheels"
            subprocess.run(
                [
                    sys.executable,
                    "-X",
                    "utf8",
                    "-m",
                    "pip",
                    "download",
                    "--only-binary=:all:",
                    "-d",
                    str(wheels),
                    "-r",
                    str(BACK / "requirements.txt"),
                ],
                check=True,
            )
        with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as z:
            for p in files:
                z.write(ROOT / p, "web-submit/" + p.as_posix())
            for wheel in wheels.glob("*.whl"):
                z.write(wheel, "web-submit/offline/wheels/" + wheel.name)
            z.write(caddy(), "web-submit/tools/bin/caddy.exe")
            for mode in ("demo", "lan"):
                dist = folder / mode
                env = dict(os.environ, VITE_DEMO_MODE="1" if mode == "demo" else "0")
                subprocess.run(
                    ["npm.cmd", "run", "build", "--", "--outDir", str(dist)],
                    cwd=FRONT,
                    env=env,
                    check=True,
                )
                for p in dist.rglob("*"):
                    if p.is_file():
                        z.write(
                            p,
                            "web-submit/offline/"
                            + mode
                            + "/"
                            + p.relative_to(dist).as_posix(),
                        )
    print("离线包已生成", output)


if __name__ == "__main__":
    package(
        Path(sys.argv[1]).resolve(),
        Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None,
    )
