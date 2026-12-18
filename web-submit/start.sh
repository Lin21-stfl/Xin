#!/bin/sh
set -eu
cd "$(dirname "$0")"
command -v python3 >/dev/null 2>&1 || { echo '未找到 Python 3.11+，请先安装 python3 和 venv' >&2; exit 1; }
exec python3 -X utf8 tools/launch.py "$@"
