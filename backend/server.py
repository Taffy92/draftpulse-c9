"""
DraftPulse C9 — Zero-Dependency Local API & Static Server (Python 3.14).

Serves the interactive web UI from ../docs and exposes live GRID scouting &
Fearless Draft recommendation endpoints backed by STL_DATA_DIR.
"""

from __future__ import annotations

import json
import mimetypes
import os
import pathlib
import sys
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from grid_engine import (
    PRO_DRAFT_SEQUENCE,
    build_team_scouting_report,
    load_meta_index,
    recommend_fearless_draft,
    resolve_data_dir,
    stream_series_macro,
)

ROOT_DIR = pathlib.Path(__file__).resolve().parent.parent
DOCS_DIR = ROOT_DIR / "docs"
DATA_DIR = resolve_data_dir()
MAX_BODY_BYTES = 65536
STATIC_EXTENSIONS = {".html", ".js", ".css", ".json", ".svg", ".png", ".ico", ".md"}
GRID_INDEX: dict = {}
MACRO_CACHE: dict[str, dict] = {}


def static_file_allowed(root: pathlib.Path, target: pathlib.Path) -> bool:
    return target.is_relative_to(root) and target.suffix.lower() in STATIC_EXTENSIONS and target.is_file()


def validate_draft(body: object) -> str | None:
    if not isinstance(body, dict):
        return "Expected a JSON object"
    for name in ("blueTeamId", "redTeamId", "patch"):
        value = body.get(name)
        if not isinstance(value, str) or not value.strip() or len(value) > 80:
            return f"Invalid {name}"
    if body.get("actingSide") not in ("blue", "red"):
        return "Invalid actingSide"
    if body.get("actionKind") not in ("ban", "pick"):
        return "Invalid actionKind"
    number = body.get("gameNumber")
    if type(number) is not int or not 1 <= number <= 5:
        return "Invalid gameNumber"
    for name, limit in (("lockedChampions", 40), ("currentBans", 10), ("currentPicks", 10)):
        values = body.get(name)
        if not isinstance(values, list) or len(values) > limit or any(
            not isinstance(item, str) or not item.strip() or len(item) > 80 for item in values
        ):
            return f"Invalid {name}"
    return None


class DraftPulseHandler(BaseHTTPRequestHandler):
    timeout = 15

    def log_message(self, fmt: str, *args):
        sys.stderr.write(f"[HTTP] {self.address_string()} - {fmt % args}\n")

    def _send_json(self, payload: dict, status: int = 200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _serve_static(self, rel_path: str):
        clean = rel_path.lstrip("/") or "index.html"
        root = DOCS_DIR.resolve()
        try:
            target = (root / clean).resolve()
            allowed = static_file_allowed(root, target)
        except (OSError, ValueError, RuntimeError):
            allowed = False
        if not allowed:
            self.send_error(404, "Not Found")
            return
        ctype, _ = mimetypes.guess_type(str(target))
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path == "/api/bootstrap":
            teams_sorted = sorted(
                GRID_INDEX["teams"].values(),
                key=lambda t: (0 if "Cloud9" in t["name"] else 1, -t["seriesCount"], t["name"]),
            )
            self._send_json({
                "mode": "LIVE_GRID",
                "totalValidGames": GRID_INDEX["totalValidGames"],
                "invalidGamesSkipped": GRID_INDEX["invalidGamesSkipped"],
                "totalSeries": GRID_INDEX["totalSeries"],
                "localFeedsAvailable": GRID_INDEX["localFeedsAvailable"],
                "patches": GRID_INDEX["patches"][:20],
                "teams": teams_sorted,
                "champions": [c["name"] for c in GRID_INDEX["characters"]],
                "draftSequence": PRO_DRAFT_SEQUENCE,
            })
            return

        if path == "/api/scout":
            team_id = (qs.get("teamId") or [""])[0]
            opp_id = (qs.get("opponentId") or [""])[0] or None
            patch = (qs.get("patch") or ["ALL"])[0]
            if not team_id:
                self._send_json({"error": "teamId is required"}, status=400)
                return
            report = build_team_scouting_report(
                GRID_INDEX, team_id=team_id, patch=patch, opponent_id=opp_id, macro_cache=MACRO_CACHE
            )
            self._send_json(report)
            return

        if path == "/api/series":
            sid = (qs.get("seriesId") or [""])[0]
            smeta = GRID_INDEX["seriesMap"].get(sid)
            if not smeta or not smeta.get("hasLocalFeed"):
                self._send_json({"error": f"Local zstd feed not checked out for series {sid}"}, status=404)
                return
            if sid not in MACRO_CACHE:
                MACRO_CACHE[sid] = stream_series_macro(DATA_DIR / smeta["file"])
            self._send_json({"meta": smeta, "macro": MACRO_CACHE[sid]})
            return

        self._serve_static(path)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/api/draft/recommend":
            self._send_json({"error": "Not found"}, status=404)
            return
        lengths = self.headers.get_all("Content-Length") or []
        if len(lengths) != 1 or not lengths[0].isascii() or not lengths[0].isdecimal():
            self._send_json({"error": "A positive Content-Length is required"}, status=400)
            return
        digits = lengths[0].lstrip("0")
        if not digits:
            self._send_json({"error": "A positive Content-Length is required"}, status=400)
            return
        if len(digits) > len(str(MAX_BODY_BYTES)) or int(digits) > MAX_BODY_BYTES:
            self._send_json({"error": "Request body exceeds the size limit"}, status=413)
            return
        length = int(digits)
        try:
            raw = self.rfile.read(length)
            if len(raw) != length:
                raise ValueError("Incomplete body")
            body = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, ValueError, RecursionError):
            self._send_json({"error": "Invalid JSON body"}, status=400)
            return
        except TimeoutError:
            self._send_json({"error": "Request body timed out"}, status=408)
            return

        problem = validate_draft(body)
        if problem:
            self._send_json({"error": problem}, status=400)
            return
        blue_id = body["blueTeamId"]
        red_id = body["redTeamId"]
        patch = body["patch"]
        blue_scout = build_team_scouting_report(GRID_INDEX, blue_id, patch=patch, opponent_id=red_id, macro_cache=MACRO_CACHE)
        red_scout = build_team_scouting_report(GRID_INDEX, red_id, patch=patch, opponent_id=blue_id, macro_cache=MACRO_CACHE)
        rec = recommend_fearless_draft(
            blue_scout=blue_scout,
            red_scout=red_scout,
            locked_champions=body["lockedChampions"],
            current_bans=body["currentBans"],
            current_picks=body["currentPicks"],
            acting_side=body["actingSide"],
            action_kind=body["actionKind"],
            game_number=body["gameNumber"],
        )
        self._send_json(rec)


def main():
    global GRID_INDEX
    print(f"[DraftPulse C9] Loading GRID LoL metadata from: {DATA_DIR}")
    GRID_INDEX = load_meta_index(DATA_DIR)
    print(f"[DraftPulse C9] Indexed {GRID_INDEX['totalValidGames']} valid LoL games and "
          f"{GRID_INDEX['localFeedsAvailable']} local zstd feeds.")
    port = int(os.environ.get("PORT", "8792"))
    server = ThreadingHTTPServer(("127.0.0.1", port), DraftPulseHandler)
    print(f"[DraftPulse C9] Live GRID Coaching War Room running at http://127.0.0.1:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
