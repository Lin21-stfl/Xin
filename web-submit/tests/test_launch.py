"""在回环地址模拟第二次启动，检查演示复用、端口冲突和自检行为。"""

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
        self.start_patch(patch.object(launch, "OFFLINE", folder))
        self.start_patch(patch.object(launch, "FRONT", folder))
        self.index = folder / "demo" / "index.html"
        self.index.parent.mkdir()
        self.site = ThreadingHTTPServer(("127.0.0.1", 0), Site)
        self.addCleanup(self.site.server_close)
        self.site.home = b'<div id="root"></div><script src="/assets/demo.js"></script>'
        self.site.health = b'{"code":0,"data":{"status":"ok"}}'
        self.site.paths = []
        self.site.redirect = False
        self.index.write_bytes(self.site.home)
        threading.Thread(
            target=self.site.serve_forever, args=(0.02,), daemon=True
        ).start()
        self.addCleanup(self.site.shutdown)
        self.port = self.site.server_port
        self.start_patch(
            patch.dict(launch.os.environ, DEMO_PORT=str(self.port), API_PORT="8000")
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
            launch.serve(True)
        self.browser.assert_called_once_with(f"http://127.0.0.1:{self.port}")
        self.assertEqual(self.site.paths, ["/", "/api/health"])
        self.assertTrue(launch.healthy(self.port))

    def test_no_browser(self):
        for flag in ("--check", "--no-browser"):
            with patch.object(sys, "argv", ["launch.py", "demo", flag]):
                launch.serve(True)
        self.browser.assert_not_called()

    def test_unrelated_site_or_broken_backend(self):
        self.site.redirect = True
        with self.assertRaisesRegex(RuntimeError, "DEMO_PORT"):
            launch.serve(True)
        self.assertEqual(self.site.paths, ["/"])
        self.site.redirect = False
        self.site.health = b'{"code":0,"data":{"status":"down"}}'
        with self.assertRaisesRegex(RuntimeError, "DEMO_PORT"):
            launch.serve(True)
        self.site.home = b'<div id="root"></div>'
        self.site.health = b'{"code":0,"data":{"status":"ok"}}'
        with self.assertRaisesRegex(RuntimeError, "DEMO_PORT"):
            launch.serve(True)
        self.browser.assert_not_called()

    def test_source_build_mode(self):
        dist = launch.FRONT / "dist"
        dist.mkdir()
        self.index.replace(dist / "index.html")
        stamp = dist / ".xin-build"
        stamp.write_text("0build")
        self.assertFalse(launch.running_demo(self.port))
        stamp.write_text("1build")
        self.assertTrue(launch.running_demo(self.port))
        with self.assertRaisesRegex(RuntimeError, "WEB_PORT"):
            launch.reuse_demo_if_busy(False, self.port, 8000)

    def test_api_busy(self):
        with socket.socket() as unused:
            unused.bind(("127.0.0.1", 0))
            port = unused.getsockname()[1]
        with self.assertRaisesRegex(RuntimeError, "API_PORT"):
            launch.reuse_demo_if_busy(True, port, self.port)
        self.assertEqual(self.site.paths, [])

    def test_second_window_during_startup(self):
        with socket.socket() as unused:
            unused.bind(("127.0.0.1", 0))
            port = unused.getsockname()[1]
        with patch.object(launch, "running_demo", side_effect=[False, True]):
            self.assertTrue(launch.reuse_demo_if_busy(True, port, self.port))


if __name__ == "__main__":
    unittest.main()
