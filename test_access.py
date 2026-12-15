"""Exercise real HTTP routing with temporary credentials and a replay fixture."""
from contextlib import closing
import json
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from pathlib import Path
from unittest.mock import patch

import state_server as s


class AccessTest(unittest.TestCase):
    @patch.object(s, "SRC", s.Source("fixtures/replay_log.csv", True))
    @patch.object(s, "CLIENTS", {})
    def test_login(self):
        with tempfile.TemporaryDirectory() as d, s.ThreadingHTTPServer(("127.0.0.1", 0), s.Handler) as server:
            server.access = s.Access(Path(d))
            threading.Thread(target=server.serve_forever, daemon=True).start()
            self.addCleanup(server.shutdown)

            def request(path, status, headers=None, method="GET", body=None):
                with closing(HTTPConnection(*server.server_address, timeout=4)) as conn:
                    conn.request(method, path, json.dumps(body) if body else None,
                                 {"Content-Type": "application/json", **(headers or {})})
                    r = conn.getresponse()
                    self.assertEqual(r.status, status, path)
                    data = r.read()
                    if r.getheader("Content-Type") == "image/jpeg":
                        return data
                    return json.loads(data), r.getheader("Set-Cookie")

            health, _ = request("/health", 200)
            self.assertNotIn("log_path", health)
            for path in ("/state", "/frame.jpg", "/logs", "/logs/live_log.csv", "/capture", "/eval/x.jpg",
                         "/clients", "/live", "/override", "/metrics", "/history", "/trials", "/session"):
                request(path, 401)
            for path in ("/trials", "/capture", "/live", "/override"):
                request(path, 401, method="POST")
            request("/trials/last", 401, method="DELETE")
            request("/session", 401, method="POST", body={"password": "bad"})
            login = {"password": server.access.password.decode()}
            body, cookie = request("/session", 200, method="POST", body=login)
            self.assertNotIn("token", body)
            self.assertIn("HttpOnly", cookie)
            web = {"Cookie": cookie.split(";")[0]}
            phone, _ = request("/session", 200, method="POST", body={**login, "mobile": True})
            app = {"Authorization": "Bearer " + phone["token"]}
            server.access = s.Access(Path(d))
            request("/session", 200, web)
            request("/session", 403, {**web, "Origin": "http://other"})
            request("/session", 200, web, "DELETE")
            request("/session", 401, web)
            request("/state", 200, app)
            frame = Path(d) / "fixture.jpg"
            frame.write_bytes(b"test frame")
            with patch.object(s, "FRAME_PATH", frame):
                request("/frame.jpg", 401)
                self.assertEqual(request("/frame.jpg", 200, app), b"test frame")
            request("/live", 403, app, "POST")
            with patch("scripts.local_access.time.time", return_value=frame.stat().st_mtime + s.LIFETIME + 5):
                request("/session", 401, app)
            request("/session", 200, app, "DELETE")
            request("/session", 401, app)
            for i in range(6):
                request("/session", 429 if i == 5 else 401, method="POST", body={"password": ""})
