#!/bin/sh
# 仅供套餐持有人在自己的电脑上交互使用，和教学服务分别启动。
set -eu
cd "$(dirname "$0")"
exec python3 -X utf8 tools/agent_plan.py "$@"
