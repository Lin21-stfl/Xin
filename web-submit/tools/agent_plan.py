"""账号持有人手动启动官方 Claude Code。Web 服务不加载本文件，也不接收模型凭证。"""

import argparse
import getpass
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

BASE = "https://ark.cn-beijing.volces.com/api/plan"
MODEL = "ark-code-latest"
# 只向编程工具提供系统运行必需的信息，防止沿用另一个服务的密钥、代理和配置。
SYSTEM_KEYS = {
    "PATH",
    "PATHEXT",
    "COMSPEC",
    "USERPROFILE",
    "HOME",
    "HOMEDRIVE",
    "HOMEPATH",
    "WINDIR",
    "SYSTEMROOT",
    "APPDATA",
    "LOCALAPPDATA",
    "PROGRAMDATA",
    "PROGRAMFILES",
    "PROGRAMFILES(X86)",
    "PROGRAMW6432",
    "TEMP",
    "TMP",
    "TMPDIR",
    "SHELL",
    "LANG",
    "TERM",
    "COLORTERM",
    "LC_ALL",
    "LC_CTYPE",
    "USERNAME",
    "USER",
    "TERM_PROGRAM",
    "CLAUDE_CODE_GIT_BASH_PATH",
}


def system_env():
    return {k: v for k, v in os.environ.items() if k.upper() in SYSTEM_KEYS}


def check_cli():
    exe = shutil.which("claude")
    if not exe:
        raise RuntimeError(
            "未检测到 Claude Code。请在自己的电脑安装它，或把提示词粘贴到已配置方舟套餐的受支持工具中。"
        )
    version = subprocess.check_output([exe, "--version"], env=system_env(), timeout=15)
    help_text = subprocess.check_output([exe, "--help"], env=system_env(), timeout=15)
    if not all(
        f in help_text
        for f in (b"--setting-sources", b"--strict-mcp-config", b"--tools", b"--model")
    ):
        raise RuntimeError("当前 Claude Code 缺少隔离配置选项，请升级后重试。")
    print("检测到", version.decode("utf8", errors="replace").strip())
    return exe


def launch(exe, key, root):
    if not key or key.lower().startswith("apikey-") or any(ch.isspace() for ch in key):
        raise ValueError("请使用 Agent Plan 控制台的专属 API Key，不能使用资源 ID。")
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    # 每次创建独立文件夹，避免读取校园项目、历史任务及后端配置。
    work = Path(tempfile.mkdtemp(prefix="site-", dir=root))
    print("本次作品目录", work, flush=True)
    print(
        "在 Claude Code 中粘贴已检查的提示词。生成后将 index.html 导回网页创作区。",
        flush=True,
    )
    with tempfile.TemporaryDirectory(prefix="web-submit-claude-") as cfg:
        env = system_env()
        env.update(
            CLAUDE_CONFIG_DIR=cfg,
            ANTHROPIC_BASE_URL=BASE,
            ANTHROPIC_AUTH_TOKEN=key,
            ANTHROPIC_MODEL=MODEL,
            ANTHROPIC_DEFAULT_HAIKU_MODEL=MODEL,
            ANTHROPIC_DEFAULT_SONNET_MODEL=MODEL,
            ANTHROPIC_DEFAULT_OPUS_MODEL=MODEL,
            CLAUDE_CODE_SUBAGENT_MODEL=MODEL,
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC="1",
        )
        # 只打开交互式工具，不传递任务、不自动确认权限、不提供命令执行工具。
        status = subprocess.call(
            [
                exe,
                "--model",
                MODEL,
                "--setting-sources",
                "local",
                "--strict-mcp-config",
                "--tools",
                "Read,Write,Edit",
            ],
            cwd=work,
            env=env,
        )
    if status:
        raise RuntimeError(
            "Claude Code 已异常退出。请检查专属密钥、套餐额度、联网和客户端版本。"
        )
    if (work / "index.html").is_file():
        print("请导入", work / "index.html")
    else:
        print("本次没有生成 index.html。若已复制代码，可直接在平台粘贴导入。")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check", action="store_true", help="仅检查本机编程工具，不校验密钥"
    )
    args = parser.parse_args()
    exe = check_cli()
    if args.check:
        print("本地检查通过，未连接模型。")
        return
    if not sys.stdin.isatty():
        raise RuntimeError("请在自己的交互式终端启动。请勿用文件或管道传入密钥。")
    print("仅限方舟 Agent Plan 账号持有人使用。工具需联网并消耗个人套餐额度。")
    print("请勿输入普通按量 API Key，不要将账号密钥分发给学生。")
    key = getpass.getpass("输入轮换后的套餐专属 API Key（不回显，按回车取消） ").strip()
    if key:
        launch(exe, key, Path.home() / "WebSubmit-Works")


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, EOFError):
        print("已取消。")
    except (OSError, subprocess.SubprocessError, ValueError, RuntimeError) as exc:
        print("启动失败。", exc, file=sys.stderr)
        sys.exit(1)
