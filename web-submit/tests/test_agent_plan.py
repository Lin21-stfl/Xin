"""用模拟进程核对工具的工作目录、选项及凭证隔离，禁止测试访问计费服务。"""

import os
import secrets
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import agent_plan


class PersonalTool(unittest.TestCase):
    def test_interactive(self):
        key = secrets.token_urlsafe(32)
        with (
            tempfile.TemporaryDirectory() as tmp,
            patch.dict(
                os.environ,
                {
                    "ANTHROPIC_API_KEY": "unused",
                    "TEACHER_ACCOUNT": "unused",
                    "ANTHROPIC_BASE_URL": "unused",
                },
            ),
            patch.object(agent_plan.subprocess, "call", return_value=0) as cli,
        ):
            agent_plan.launch("claude", key, Path(tmp))
            args = cli.call_args.args[0]
            opts = cli.call_args.kwargs
            env = opts["env"]
            self.assertNotIn("-p", args)
            self.assertNotIn(key, str(args))
            self.assertNotIn("Bash", str(args))
            self.assertNotIn("ANTHROPIC_API_KEY", env)
            self.assertNotIn("TEACHER_ACCOUNT", env)
            self.assertEqual(env["ANTHROPIC_AUTH_TOKEN"], key)
            self.assertEqual(
                env["ANTHROPIC_BASE_URL"], "https://ark.cn-beijing.volces.com/api/plan"
            )
            self.assertFalse(Path(env["CLAUDE_CONFIG_DIR"]).exists())
            self.assertEqual(list(opts["cwd"].iterdir()), [])
            self.assertEqual(os.environ["ANTHROPIC_BASE_URL"], "unused")

    def test_invalid(self):
        with patch.object(agent_plan.subprocess, "call") as cli:
            for value in ("", "apikey-example", "a b"):
                with self.assertRaises(ValueError):
                    agent_plan.launch("unused", value, Path("."))
            cli.assert_not_called()


if __name__ == "__main__":
    unittest.main()
