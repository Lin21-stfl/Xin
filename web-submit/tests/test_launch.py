"""在回环地址模拟第二次启动，检查服务复用、端口冲突和自检行为。"""

import socket
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "backend")]
import launch


class Site(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.server.paths.append(self.path)
        if self.path == "/" and self.server.redirect:
            self.send_response(302)
            self.send_header("Location", "/other")
            self.end_headers()
            return
        self.send_response(200)
        self.end_headers()
        self.wfile.write(
            self.server.health if self.path == "/api/health" else self.server.home
        )


class Reopen(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        folder = Path(tmp.name)
        self.start_patch(patch.object(launch, "FRONT", folder))
        self.index = folder / "dist" / "index.html"
        self.index.parent.mkdir()
        self.site = ThreadingHTTPServer(("127.0.0.1", 0), Site)
        self.addCleanup(self.site.server_close)
        self.site.home = (
            b'<div id="root"></div><script src="/assets/production.js"></script>'
        )
        self.site.health = (
            b'{"code":0,"data":{"status":"ok","platform":"web-submit","model":"ready"}}'
        )
        self.site.paths = []
        self.site.redirect = False
        self.index.write_bytes(self.site.home)
        threading.Thread(
            target=self.site.serve_forever, args=(0.02,), daemon=True
        ).start()
        self.addCleanup(self.site.shutdown)
        self.port = self.site.server_port
        self.start_patch(
            patch.dict(launch.os.environ, WEB_PORT=str(self.port), API_PORT="8000")
        )
        self.browser = self.start_patch(patch.object(launch.webbrowser, "open"))
        self.start_patch(
            patch.object(launch, "caddy", side_effect=AssertionError("重复启动"))
        )

    def start_patch(self, obj):
        self.addCleanup(obj.stop)
        return obj.start()

    def test_reopen(self):
        with patch.object(sys, "argv", ["launch.py"]):
            launch.serve()
        self.browser.assert_called_once_with(f"http://127.0.0.1:{self.port}")
        self.assertEqual(self.site.paths, ["/api/health", "/"])
        self.assertTrue(launch.healthy(self.port))

    def test_no_browser(self):
        for flag in ("--check", "--no-browser"):
            with patch.object(sys, "argv", ["launch.py", flag]):
                launch.serve()
        self.browser.assert_not_called()

    def test_unrelated_site_or_broken_backend(self):
        self.site.redirect = True
        with self.assertRaisesRegex(RuntimeError, "WEB_PORT"):
            launch.serve()
        self.assertNotIn("/other", self.site.paths)
        self.site.redirect = False
        self.site.health = b'{"code":0,"data":{"status":"down"}}'
        with self.assertRaisesRegex(RuntimeError, "WEB_PORT"):
            launch.serve()
        self.site.home = b'<div id="root"></div>'
        self.site.health = (
            b'{"code":0,"data":{"status":"ok","platform":"web-submit","model":"ready"}}'
        )
        with self.assertRaisesRegex(RuntimeError, "WEB_PORT"):
            launch.serve()
        self.browser.assert_not_called()

    def test_old_service(self):
        self.site.health = b'{"code":0,"data":{"status":"ok"}}'
        self.assertFalse(launch.running_platform(self.port))
        with self.assertRaisesRegex(RuntimeError, "WEB_PORT"):
            launch.reuse_if_busy(self.port, 8000)

    def test_api_busy(self):
        with socket.socket() as unused:
            unused.bind(("127.0.0.1", 0))
            port = unused.getsockname()[1]
        with self.assertRaisesRegex(RuntimeError, "API_PORT"):
            launch.reuse_if_busy(port, self.port)
        self.assertEqual(self.site.paths, [])

    def test_second_window_during_startup(self):
        with socket.socket() as unused:
            unused.bind(("127.0.0.1", 0))
            port = unused.getsockname()[1]
        with patch.object(launch, "running_platform", side_effect=[False, True]):
            self.assertTrue(launch.reuse_if_busy(port, self.port))


if __name__ == "__main__":
    unittest.main()
