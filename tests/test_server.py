import http.client
import json
import pathlib
import sys
import threading
import unittest
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "backend"))
from server import DraftPulseHandler, ThreadingHTTPServer, static_file_allowed


class TestServer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), DraftPulseHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def request(self, body, length=None):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=3)
        try:
            headers = {"Content-Length": str(len(body) if length is None else length)}
            conn.request("POST", "/api/draft/recommend", body=body, headers=headers)
            response = conn.getresponse()
            return response.status, json.loads(response.read())
        finally:
            conn.close()

    def test_static_allowlist_checks_parent_path_and_extension(self):
        root = pathlib.Path("docs").resolve()
        peer = root.with_name(root.name + "_sibling")
        with patch.object(pathlib.Path, "is_file", return_value=True):
            self.assertTrue(static_file_allowed(root, root / "index.html"))
            self.assertFalse(static_file_allowed(root, peer / "index.html"))
            self.assertFalse(static_file_allowed(root, root / "settings.ini"))

    def test_missing_static_file_returns_404(self):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=3)
        try:
            conn.request("GET", "/missing-preview.css")
            response = conn.getresponse()
            self.assertEqual(response.status, 404)
            response.read()
        finally:
            conn.close()

    def test_oversized_body_is_rejected_before_read(self):
        code, result = self.request(b"", length=65537)
        self.assertEqual(code, 413)
        self.assertIn("size limit", result["error"])

    def test_invalid_length_utf8_json_and_top_level_are_json_errors(self):
        for body, length in [(b"", "bad"), (b"", 0), (b"\xff", None), (b"{", None), (b"[]", None)]:
            with self.subTest(body=body, length=length):
                code, result = self.request(body, length)
                self.assertEqual(code, 400)
                self.assertIn("error", result)

    def test_schema_rejects_every_invalid_draft_field(self):
        valid = {"blueTeamId": "sample-blue", "redTeamId": "sample-red", "patch": "ALL",
                 "actingSide": "blue", "actionKind": "pick", "gameNumber": 3,
                 "lockedChampions": [], "currentBans": [], "currentPicks": []}
        cases = {"blueTeamId": 1, "redTeamId": "", "patch": [], "actingSide": "neutral",
                 "actionKind": "choose", "gameNumber": True, "lockedChampions": [0],
                 "currentBans": ["Sample"] * 11, "currentPicks": None}
        for field, value in cases.items():
            with self.subTest(field=field):
                code, result = self.request(json.dumps({**valid, field: value}).encode())
                self.assertEqual(code, 400)
                self.assertIn(field, result["error"])
