"""
DraftPulse C9 — Streaming GRID Esports LoL Macro Scouting & Fearless Draft Engine.

Reads official GRID metadata CSVs and zstd-compressed JSONL event feeds from a local
STL_DATA_DIR clone (default: ../stl-hackathon-2026-grid-starter) without copying or
redistributing proprietary match data.
"""

from __future__ import annotations

import collections
import csv
import json
import os
import pathlib
from typing import Any

try:
    from compression import zstd as _stdlib_zstd  # Python 3.14+

    def open_zst_text(path: pathlib.Path):
        return _stdlib_zstd.open(path, "rt", encoding="utf-8")
except ImportError:  # Python <= 3.13 fallback
    try:
        import zstandard as _zstandard  # type: ignore
    except ImportError as error:
        raise ImportError('Use Python 3.14 (on Windows: py -3.14) or install zstandard for this Python interpreter.') from error

    def open_zst_text(path: pathlib.Path):
        return _zstandard.open(path, "rt", encoding="utf-8")


# Standard pro Bo5 20-slot draft sequence (side, kind, slot_label)
PRO_DRAFT_SEQUENCE = [
    ("blue", "ban", "BB1"), ("red", "ban", "RB1"),
    ("blue", "ban", "BB2"), ("red", "ban", "RB2"),
    ("blue", "ban", "BB3"), ("red", "ban", "RB3"),
    ("blue", "pick", "B1"),
    ("red", "pick", "R1"), ("red", "pick", "R2"),
    ("blue", "pick", "B2"), ("blue", "pick", "B3"),
    ("red", "pick", "R3"),
    ("red", "ban", "RB4"), ("blue", "ban", "BB4"),
    ("red", "ban", "RB5"), ("blue", "ban", "BB5"),
    ("red", "pick", "R4"),
    ("blue", "pick", "B4"), ("blue", "pick", "B5"),
    ("red", "pick", "R5"),
]


def resolve_data_dir(custom_dir: str | None = None) -> pathlib.Path:
    raw = custom_dir or os.environ.get("STL_DATA_DIR")
    if raw:
        return pathlib.Path(raw).resolve()
    return (pathlib.Path(__file__).resolve().parent.parent.parent / "stl-hackathon-2026-grid-starter").resolve()


def _parse_bool(val: str | None) -> bool:
    return str(val or "").strip().lower() in ("true", "1", "yes")


def load_meta_index(data_dir: pathlib.Path) -> dict[str, Any]:
    """
    Indexes all valid League of Legends games, rosters, teams, and series metadata
    directly from the local GRID starter repository.
    Strictly honors GRID's `session_valid == True` requirement.
    """
    meta_dir = data_dir / "meta"
    if not meta_dir.exists():
        raise FileNotFoundError(f"GRID meta directory not found at {meta_dir}")

    series_map: dict[str, dict[str, Any]] = {}
    lol_series_csv = data_dir / "lol" / "series.csv"
    if lol_series_csv.exists():
        with lol_series_csv.open("r", encoding="utf-8", newline="") as fh:
            for row in csv.DictReader(fh):
                sid = str(row["series_id"])
                rel_file = row.get("file", "")
                local_path = data_dir / rel_file if rel_file else None
                series_map[sid] = {
                    "seriesId": sid,
                    "event": row.get("event", ""),
                    "stage": row.get("stage", ""),
                    "scheduledStart": row.get("scheduled_start", ""),
                    "teams": row.get("teams", ""),
                    "file": rel_file,
                    "hasLocalFeed": bool(local_path and local_path.exists()),
                }

    teams: dict[str, dict[str, Any]] = {}
    with (meta_dir / "teams.csv").open("r", encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            if row.get("title") != "lol":
                continue
            tid = str(row["team_id"])
            teams[tid] = {
                "teamId": tid,
                "name": row["name"],
                "seriesCount": int(row.get("series_count") or 0),
                "events": [e.strip() for e in (row.get("events") or "").split(";") if e.strip()],
                "firstSeen": row.get("first_seen", ""),
                "lastSeen": row.get("last_seen", ""),
            }

    characters: list[dict[str, Any]] = []
    with (meta_dir / "characters.csv").open("r", encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            if row.get("title") != "lol":
                continue
            characters.append({
                "id": str(row["character_id"]),
                "name": row["name"],
                "gamesPlayed": int(row.get("games_played") or 0),
            })
    characters.sort(key=lambda c: (-c["gamesPlayed"], c["name"]))

    valid_games: dict[tuple[str, str], dict[str, Any]] = {}
    patches: set[str] = set()
    invalid_skipped = 0

    with (meta_dir / "games.csv").open("r", encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            if row.get("title") != "lol":
                continue
            if not _parse_bool(row.get("session_valid")) or not _parse_bool(row.get("finished")):
                invalid_skipped += 1
                continue
            sid = str(row["series_id"])
            gid = str(row["game_id"])
            patch = (row.get("patch") or "").strip()
            if patch:
                patches.add(patch)
            valid_games[(sid, gid)] = {
                "seriesId": sid,
                "gameId": gid,
                "gameNumber": int(row.get("game_number") or 1),
                "patch": patch,
                "startedAt": row.get("started_at", ""),
                "winnerTeamId": str(row.get("winner_team_id") or ""),
                "team1Id": str(row.get("team1_id") or ""),
                "team1Name": row.get("team1_name", ""),
                "team1Side": (row.get("team1_side") or "").lower(),
                "team2Id": str(row.get("team2_id") or ""),
                "team2Name": row.get("team2_name", ""),
                "team2Side": (row.get("team2_side") or "").lower(),
                "session": str(row.get("session") or "1"),
                "event": series_map.get(sid, {}).get("event", ""),
                "hasLocalFeed": series_map.get(sid, {}).get("hasLocalFeed", False),
                "rosters": collections.defaultdict(list),
            }

    with (meta_dir / "rosters.csv").open("r", encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            if row.get("title") != "lol":
                continue
            key = (str(row["series_id"]), str(row["game_id"]))
            game = valid_games.get(key)
            if not game:
                continue
            if str(row.get("session") or "1") != game["session"]:
                continue
            tid = str(row["team_id"])
            game["rosters"][tid].append({
                "playerId": str(row["player_id"]),
                "playerName": row["player_name"],
                "champion": row["character_name"],
                "side": (row.get("side") or "").lower(),
            })

    games_list = sorted(valid_games.values(), key=lambda g: g["startedAt"], reverse=True)
    return {
        "dataDir": str(data_dir),
        "mode": "LIVE_GRID",
        "totalValidGames": len(games_list),
        "invalidGamesSkipped": invalid_skipped,
        "totalSeries": len(series_map),
        "localFeedsAvailable": sum(1 for s in series_map.values() if s["hasLocalFeed"]),
        "patches": sorted(patches, reverse=True),
        "teams": teams,
        "characters": characters,
        "seriesMap": series_map,
        "games": games_list,
    }


def stream_series_macro(zst_path: pathlib.Path) -> dict[str, Any]:
    """
    Streams a single GRID LoL .jsonl.zst event feed line-by-line (zero full-file RAM expansion)
    to extract authentic coaching telemetry:
      - Draft bans & picks per game/team
      - First Blood, First Tower, First Dragon control
      - Top-vs-Bot River Scuttler jungle pathing ratio
      - Top / Mid / Bot early turret plate distribution
      - Epic A-Tier NPC kills (Drakes, Voidgrubs, Rift Herald, Baron, Atakhan)
    """
    if not zst_path.exists():
        raise FileNotFoundError(f"GRID event feed not found: {zst_path}")

    current_game_idx = 0
    team_names: dict[str, str] = {}
    team_stats: dict[str, dict[str, Any]] = {}
    games_detail: list[dict[str, Any]] = []
    cur_game: dict[str, Any] | None = None

    def ensure_team(tid: str, name: str | None = None) -> dict[str, Any]:
        if name:
            team_names[tid] = name
        if tid not in team_stats:
            team_stats[tid] = {
                "teamId": tid,
                "teamName": team_names.get(tid, f"Team {tid}"),
                "games": 0,
                "wins": 0,
                "firstBloods": 0,
                "firstTowers": 0,
                "firstDragons": 0,
                "dragons": 0,
                "barons": 0,
                "heralds": 0,
                "voidgrubs": 0,
                "scuttlerTop": 0,
                "scuttlerBot": 0,
                "platesTop": 0,
                "platesMid": 0,
                "platesBot": 0,
                "bansByTeam": collections.Counter(),
                "bansAgainstTeam": collections.Counter(),
                "picksByTeam": collections.Counter(),
            }
        elif name:
            team_stats[tid]["teamName"] = name
        return team_stats[tid]

    def start_new_game(game_id: str | None = None):
        nonlocal current_game_idx, cur_game
        current_game_idx += 1
        cur_game = {
            "gameNumber": current_game_idx,
            "gameId": game_id or str(current_game_idx),
            "winnerTeamId": None,
            "firstBloodTeamId": None,
            "firstTowerTeamId": None,
            "firstDragonTeamId": None,
            "draft": [],
            "teamsInGame": set(),
        }
        games_detail.append(cur_game)

    with open_zst_text(zst_path) as fh:
        for line in fh:
            if not line.strip():
                continue
            env = json.loads(line)
            for ev in env.get("events", []):
                etype = ev.get("type", "")
                actor = ev.get("actor") or {}
                target = ev.get("target") or {}
                astate = actor.get("state") or {}
                tstate = target.get("state") or {}

                if etype in ("series-started-game", "tournament-started-series"):
                    if etype == "series-started-game":
                        start_new_game(str(target.get("id") or ""))
                    continue

                if cur_game is None and etype in ("team-banned-character", "team-picked-character"):
                    start_new_game()

                if etype == "team-banned-character":
                    tid = str(actor.get("id") or "")
                    champ = tstate.get("name") or (target.get("stateDelta") or {}).get("name")
                    if tid and champ:
                        ts = ensure_team(tid, astate.get("name"))
                        ts["bansByTeam"][champ] += 1
                        if cur_game is not None:
                            cur_game["teamsInGame"].add(tid)
                            cur_game["draft"].append({
                                "kind": "ban",
                                "teamId": tid,
                                "teamName": ts["teamName"],
                                "side": (astate.get("side") or "").lower(),
                                "champion": champ,
                            })

                elif etype == "team-picked-character":
                    tid = str(actor.get("id") or "")
                    champ = tstate.get("name") or (target.get("stateDelta") or {}).get("name")
                    if tid and champ:
                        ts = ensure_team(tid, astate.get("name"))
                        ts["picksByTeam"][champ] += 1
                        if cur_game is not None:
                            cur_game["teamsInGame"].add(tid)
                            cur_game["draft"].append({
                                "kind": "pick",
                                "teamId": tid,
                                "teamName": ts["teamName"],
                                "side": (astate.get("side") or "").lower(),
                                "champion": champ,
                            })

                elif etype == "player-killed-player":
                    tid = str(astate.get("teamId") or "")
                    if tid and cur_game is not None and cur_game["firstBloodTeamId"] is None:
                        cur_game["firstBloodTeamId"] = tid
                        ensure_team(tid)["firstBloods"] += 1

                elif etype == "player-completed-destroyTower":
                    tid = str(astate.get("teamId") or "")
                    if tid and cur_game is not None and cur_game["firstTowerTeamId"] is None:
                        cur_game["firstTowerTeamId"] = tid
                        ensure_team(tid)["firstTowers"] += 1

                elif etype == "player-completed-slayDragon":
                    tid = str(astate.get("teamId") or "")
                    if tid:
                        ts = ensure_team(tid)
                        ts["dragons"] += 1
                        if cur_game is not None and cur_game["firstDragonTeamId"] is None:
                            cur_game["firstDragonTeamId"] = tid
                            ts["firstDragons"] += 1

                elif etype == "player-killed-ATierNPC":
                    tid = str(astate.get("teamId") or "")
                    npc_id = str(target.get("id") or "").lower()
                    if tid:
                        ts = ensure_team(tid)
                        if "baron" in npc_id:
                            ts["barons"] += 1
                        elif "herald" in npc_id:
                            ts["heralds"] += 1
                        elif "grub" in npc_id or "void" in npc_id:
                            ts["voidgrubs"] += 1

                elif etype == "player-completed-slayRiftScuttlerTop":
                    tid = str(astate.get("teamId") or "")
                    if tid:
                        ensure_team(tid)["scuttlerTop"] += 1

                elif etype == "player-completed-slayRiftScuttlerBot":
                    tid = str(astate.get("teamId") or "")
                    if tid:
                        ensure_team(tid)["scuttlerBot"] += 1

                elif etype in ("player-completed-destroyTurretPlateTop1", "player-completed-destroyTurretPlateTop2"):
                    tid = str(astate.get("teamId") or "")
                    if tid:
                        ensure_team(tid)["platesTop"] += 1

                elif etype in ("player-completed-destroyTurretPlateMid1", "player-completed-destroyTurretPlateMid2"):
                    tid = str(astate.get("teamId") or "")
                    if tid:
                        ensure_team(tid)["platesMid"] += 1

                elif etype in ("player-completed-destroyTurretPlateBot1", "player-completed-destroyTurretPlateBot2"):
                    tid = str(astate.get("teamId") or "")
                    if tid:
                        ensure_team(tid)["platesBot"] += 1

                elif etype == "team-won-game":
                    tid = str(actor.get("id") or "")
                    if tid:
                        ts = ensure_team(tid, astate.get("name"))
                        ts["wins"] += 1
                        if cur_game is not None:
                            cur_game["winnerTeamId"] = tid
                            cur_game["teamsInGame"].add(tid)

    # Finalize game counts & opponent bans-against mapping
    for g in games_detail:
        tlist = list(g["teamsInGame"])
        for tid in tlist:
            ensure_team(tid)["games"] += 1
        if len(tlist) == 2:
            a, b = tlist[0], tlist[1]
            for d in g["draft"]:
                if d["kind"] == "ban":
                    other = b if d["teamId"] == a else a
                    ensure_team(other)["bansAgainstTeam"][d["champion"]] += 1
        g["teamsInGame"] = tlist

    out_teams = {}
    for tid, st in team_stats.items():
        gcount = max(1, st["games"])
        scut_total = st["scuttlerTop"] + st["scuttlerBot"]
        plate_total = st["platesTop"] + st["platesMid"] + st["platesBot"]
        out_teams[tid] = {
            "teamId": tid,
            "teamName": st["teamName"],
            "games": st["games"],
            "wins": st["wins"],
            "firstBloodPct": round(st["firstBloods"] * 100 / gcount, 1),
            "firstTowerPct": round(st["firstTowers"] * 100 / gcount, 1),
            "firstDragonPct": round(st["firstDragons"] * 100 / gcount, 1),
            "dragonsPerGame": round(st["dragons"] / gcount, 2),
            "baronsPerGame": round(st["barons"] / gcount, 2),
            "heraldsPerGame": round(st["heralds"] / gcount, 2),
            "voidgrubsPerGame": round(st["voidgrubs"] / gcount, 2),
            "scuttlerTop": st["scuttlerTop"],
            "scuttlerBot": st["scuttlerBot"],
            "topRiverBiasPct": round(st["scuttlerTop"] * 100 / scut_total, 1) if scut_total else 50.0,
            "platesTop": st["platesTop"],
            "platesMid": st["platesMid"],
            "platesBot": st["platesBot"],
            "topPlateSharePct": round(st["platesTop"] * 100 / plate_total, 1) if plate_total else 33.3,
            "botPlateSharePct": round(st["platesBot"] * 100 / plate_total, 1) if plate_total else 33.3,
            "topBansByTeam": st["bansByTeam"].most_common(8),
            "topBansAgainstTeam": st["bansAgainstTeam"].most_common(8),
            "topPicksByTeam": st["picksByTeam"].most_common(10),
        }

    return {
        "file": zst_path.name,
        "gamesParsed": len(games_detail),
        "teams": out_teams,
        "games": games_detail,
    }


def build_team_scouting_report(
    index: dict[str, Any],
    team_id: str,
    patch: str | None = None,
    opponent_id: str | None = None,
    macro_cache: dict[str, dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """
    Builds a comprehensive pro LoL Macro Scouting & Fearless Draft Depth profile
    for a team across all valid GRID games (optionally filtered by patch) plus
    aggregated event-stream telemetry from any locally available .jsonl.zst feeds.
    """
    tid = str(team_id)
    team_meta = index["teams"].get(tid) or {"teamId": tid, "name": f"Team {tid}", "events": []}

    team_games = []
    for g in index["games"]:
        if tid not in (g["team1Id"], g["team2Id"]):
            continue
        if patch and patch != "ALL" and g["patch"] != patch:
            continue
        team_games.append(g)

    total = len(team_games)
    wins = 0
    side_stats = {"blue": {"games": 0, "wins": 0}, "red": {"games": 0, "wins": 0}}
    game_num_stats: dict[int, dict[str, Any]] = {}
    patch_stats: dict[str, dict[str, Any]] = {}
    h2h = {"games": 0, "wins": 0, "opponentName": None}

    champ_stats: dict[str, dict[str, Any]] = {}
    player_stats: dict[str, dict[str, Any]] = {}
    series_seen: list[str] = []
    series_seen_set: set[str] = set()

    for g in team_games:
        won = g["winnerTeamId"] == tid
        if won:
            wins += 1

        side = g["team1Side"] if g["team1Id"] == tid else g["team2Side"]
        if side in side_stats:
            side_stats[side]["games"] += 1
            if won:
                side_stats[side]["wins"] += 1

        gnum = min(5, max(1, int(g["gameNumber"])))
        gn = game_num_stats.setdefault(gnum, {"gameNumber": gnum, "games": 0, "wins": 0, "uniqueChamps": set()})
        gn["games"] += 1
        if won:
            gn["wins"] += 1

        p = g["patch"] or "Unknown"
        ps = patch_stats.setdefault(p, {"patch": p, "games": 0, "wins": 0})
        ps["games"] += 1
        if won:
            ps["wins"] += 1

        opp = g["team2Id"] if g["team1Id"] == tid else g["team1Id"]
        opp_name = g["team2Name"] if g["team1Id"] == tid else g["team1Name"]
        if opponent_id and str(opponent_id) == opp:
            h2h["games"] += 1
            h2h["opponentName"] = opp_name
            if won:
                h2h["wins"] += 1

        sid = g["seriesId"]
        if sid not in series_seen_set:
            series_seen_set.add(sid)
            series_seen.append(sid)

        for slot in g["rosters"].get(tid, []):
            champ = slot["champion"]
            pname = slot["playerName"]
            pid = slot["playerId"]
            gn["uniqueChamps"].add(champ)

            cs = champ_stats.setdefault(champ, {
                "champion": champ,
                "games": 0,
                "wins": 0,
                "game1Picks": 0,
                "lateFearlessPicks": 0,
                "players": collections.Counter(),
                "blueGames": 0,
                "redGames": 0,
            })
            cs["games"] += 1
            if won:
                cs["wins"] += 1
            if gnum == 1:
                cs["game1Picks"] += 1
            if gnum >= 3:
                cs["lateFearlessPicks"] += 1
            cs["players"][pname] += 1
            if side == "blue":
                cs["blueGames"] += 1
            elif side == "red":
                cs["redGames"] += 1

            pl = player_stats.setdefault(pid, {
                "playerId": pid,
                "playerName": pname,
                "games": 0,
                "wins": 0,
                "champs": {},
            })
            pl["games"] += 1
            if won:
                pl["wins"] += 1
            pc = pl["champs"].setdefault(champ, {"champion": champ, "games": 0, "wins": 0})
            pc["games"] += 1
            if won:
                pc["wins"] += 1

    # Format champion pool sorted by presence/games
    champ_list = []
    for cs in champ_stats.values():
        gcount = cs["games"]
        primary_player = cs["players"].most_common(1)[0][0] if cs["players"] else "Flex"
        is_flex = len(cs["players"]) >= 2
        champ_list.append({
            "champion": cs["champion"],
            "games": gcount,
            "wins": cs["wins"],
            "winRate": round(cs["wins"] * 100 / gcount, 1),
            "pickRate": round(gcount * 100 / max(1, total), 1),
            "game1Picks": cs["game1Picks"],
            "lateFearlessPicks": cs["lateFearlessPicks"],
            "primaryPlayer": primary_player,
            "isFlex": is_flex,
            "blueGames": cs["blueGames"],
            "redGames": cs["redGames"],
        })
    champ_list.sort(key=lambda c: (-c["games"], -c["winRate"], c["champion"]))

    # Top 5 most active roster players + Fearless Pinch Risk
    roster_list = []
    for pl in player_stats.values():
        pool = sorted(
            [
                {
                    "champion": c["champion"],
                    "games": c["games"],
                    "wins": c["wins"],
                    "winRate": round(c["wins"] * 100 / c["games"], 1),
                }
                for c in pl["champs"].values()
            ],
            key=lambda x: (-x["games"], -x["winRate"]),
        )
        proven = [c for c in pool if c["games"] >= 2]
        top3_share = round(sum(c["games"] for c in pool[:3]) * 100 / max(1, pl["games"]), 1)
        pinch_risk = "HIGH" if (len(proven) <= 4 or top3_share >= 58) else ("MEDIUM" if top3_share >= 42 else "LOW")
        roster_list.append({
            "playerId": pl["playerId"],
            "playerName": pl["playerName"],
            "games": pl["games"],
            "wins": pl["wins"],
            "winRate": round(pl["wins"] * 100 / max(1, pl["games"]), 1),
            "uniqueChampions": len(pool),
            "provenChampions": len(proven),
            "top3ConcentrationPct": top3_share,
            "fearlessPinchRisk": pinch_risk,
            "topChampions": pool[:8],
        })
    roster_list.sort(key=lambda p: -p["games"])

    # Fearless game-number curve (Game 1 -> Game 5)
    fearless_curve = []
    for gn in sorted(game_num_stats.keys()):
        st = game_num_stats[gn]
        fearless_curve.append({
            "gameNumber": gn,
            "games": st["games"],
            "wins": st["wins"],
            "winRate": round(st["wins"] * 100 / max(1, st["games"]), 1),
            "uniqueChampions": len(st["uniqueChamps"]),
        })

    # Aggregate streaming macro telemetry from any locally checked-out .jsonl.zst series for this team
    macro_agg = {
        "feedsAnalyzed": 0,
        "gamesAnalyzed": 0,
        "firstBloodPct": None,
        "firstTowerPct": None,
        "firstDragonPct": None,
        "dragonsPerGame": None,
        "baronsPerGame": None,
        "voidgrubsPerGame": None,
        "topRiverBiasPct": None,
        "topPlateSharePct": None,
        "botPlateSharePct": None,
        "scuttlerTop": 0,
        "scuttlerBot": 0,
        "platesTop": 0,
        "platesMid": 0,
        "platesBot": 0,
        "topBansByTeam": [],
        "topBansAgainstTeam": [],
        "analyzedSeries": [],
    }
    data_dir = pathlib.Path(index["dataDir"])
    fb_w = ft_w = fd_w = dr_w = br_w = vg_w = 0.0
    bans_by = collections.Counter()
    bans_against = collections.Counter()

    for sid in series_seen[:12]:
        smeta = index["seriesMap"].get(sid)
        if not smeta or not smeta.get("hasLocalFeed"):
            continue
        feed_path = data_dir / smeta["file"]
        if not feed_path.exists():
            continue
        if macro_cache is not None and sid in macro_cache:
            parsed = macro_cache[sid]
        else:
            parsed = stream_series_macro(feed_path)
            if macro_cache is not None:
                macro_cache[sid] = parsed
        tst = parsed["teams"].get(tid)
        if not tst or tst["games"] == 0:
            continue
        g_n = tst["games"]
        macro_agg["feedsAnalyzed"] += 1
        macro_agg["gamesAnalyzed"] += g_n
        fb_w += tst["firstBloodPct"] * g_n
        ft_w += tst["firstTowerPct"] * g_n
        fd_w += tst["firstDragonPct"] * g_n
        dr_w += tst["dragonsPerGame"] * g_n
        br_w += tst["baronsPerGame"] * g_n
        vg_w += tst["voidgrubsPerGame"] * g_n
        macro_agg["scuttlerTop"] += tst["scuttlerTop"]
        macro_agg["scuttlerBot"] += tst["scuttlerBot"]
        macro_agg["platesTop"] += tst["platesTop"]
        macro_agg["platesMid"] += tst["platesMid"]
        macro_agg["platesBot"] += tst["platesBot"]
        for ch, cnt in tst["topBansByTeam"]:
            bans_by[ch] += cnt
        for ch, cnt in tst["topBansAgainstTeam"]:
            bans_against[ch] += cnt
        macro_agg["analyzedSeries"].append({
            "seriesId": sid,
            "event": smeta["event"],
            "date": smeta["scheduledStart"][:10],
            "teams": smeta["teams"],
            "games": g_n,
            "wins": tst["wins"],
        })

    if macro_agg["gamesAnalyzed"] > 0:
        gn_tot = macro_agg["gamesAnalyzed"]
        scut_tot = macro_agg["scuttlerTop"] + macro_agg["scuttlerBot"]
        plate_tot = macro_agg["platesTop"] + macro_agg["platesMid"] + macro_agg["platesBot"]
        macro_agg["firstBloodPct"] = round(fb_w / gn_tot, 1)
        macro_agg["firstTowerPct"] = round(ft_w / gn_tot, 1)
        macro_agg["firstDragonPct"] = round(fd_w / gn_tot, 1)
        macro_agg["dragonsPerGame"] = round(dr_w / gn_tot, 2)
        macro_agg["baronsPerGame"] = round(br_w / gn_tot, 2)
        macro_agg["voidgrubsPerGame"] = round(vg_w / gn_tot, 2)
        macro_agg["topRiverBiasPct"] = round(macro_agg["scuttlerTop"] * 100 / scut_tot, 1) if scut_tot else 50.0
        macro_agg["topPlateSharePct"] = round(macro_agg["platesTop"] * 100 / plate_tot, 1) if plate_tot else 33.3
        macro_agg["botPlateSharePct"] = round(macro_agg["platesBot"] * 100 / plate_tot, 1) if plate_tot else 33.3
        macro_agg["topBansByTeam"] = bans_by.most_common(8)
        macro_agg["topBansAgainstTeam"] = bans_against.most_common(8)

    return {
        "teamId": tid,
        "teamName": team_meta["name"],
        "events": team_meta.get("events", [])[-4:],
        "patchFilter": patch or "ALL",
        "totals": {
            "games": total,
            "wins": wins,
            "winRate": round(wins * 100 / max(1, total), 1),
            "blueGames": side_stats["blue"]["games"],
            "blueWinRate": round(side_stats["blue"]["wins"] * 100 / max(1, side_stats["blue"]["games"]), 1),
            "redGames": side_stats["red"]["games"],
            "redWinRate": round(side_stats["red"]["wins"] * 100 / max(1, side_stats["red"]["games"]), 1),
            "uniqueChampionsPlayed": len(champ_list),
        },
        "headToHead": h2h if opponent_id else None,
        "fearlessCurve": fearless_curve,
        "patchHistory": sorted(patch_stats.values(), key=lambda x: x["patch"], reverse=True)[:8],
        "roster": roster_list[:6],
        "championPool": champ_list[:35],
        "macroTelemetry": macro_agg,
    }


def recommend_fearless_draft(
    blue_scout: dict[str, Any],
    red_scout: dict[str, Any],
    locked_champions: list[str],
    current_bans: list[str],
    current_picks: list[str],
    acting_side: str,
    action_kind: str,
    game_number: int = 1,
) -> dict[str, Any]:
    """
    Deterministic Fearless Draft Recommendation & Pinch Engine.
    - Respects cumulative Bo5 Fearless lockouts (every champion picked in prior games is unavailable).
    - For BAN slots: prioritizes opponent's highest-impact unlocked champions (win rate, games,
      flex potential, and whether banning it pinches a narrow-pool player).
    - For PICK slots: prioritizes acting team's highest-win-rate unlocked comfort picks,
      weighting side preference and Game 3-5 Fearless depth preservation.
    """
    unavailable = {c.lower() for c in (locked_champions + current_bans + current_picks) if c}
    ally = blue_scout if acting_side == "blue" else red_scout
    enemy = red_scout if acting_side == "blue" else blue_scout

    # Compute live Fearless remaining-pool pinch warnings for both rosters
    def pinch_severity(remaining_count: int) -> str:
        return "CRITICAL" if remaining_count <= 2 else ("WARN" if remaining_count <= 4 else "HEALTHY")

    def compute_pinches(scout: dict[str, Any], blocked: set[str]) -> list[dict[str, Any]]:
        alerts = []
        for pl in scout.get("roster", [])[:5]:
            rem = [c for c in pl.get("topChampions", []) if c["champion"].lower() not in blocked]
            burned = [c["champion"] for c in pl.get("topChampions", []) if c["champion"].lower() in blocked]
            alerts.append({
                "playerName": pl["playerName"],
                "remainingTopPool": len(rem),
                "burnedFavorites": burned,
                "bestRemaining": [c["champion"] for c in rem[:3]],
                "severity": pinch_severity(len(rem)),
            })
        return alerts

    enemy_pinches = compute_pinches(enemy, unavailable)
    ally_pinches = compute_pinches(ally, unavailable)
    enemy_pinch_by_player = {p["playerName"]: p for p in enemy_pinches}
    severity_rank = {"HEALTHY": 0, "WARN": 1, "CRITICAL": 2}
    enemy_side = "red" if acting_side == "blue" else "blue"

    def compute_pinch_escalation(champ_name: str) -> dict[str, Any] | None:
        champ_low = champ_name.lower()
        best: dict[str, Any] | None = None
        best_priority = (-1, -1)
        for pl in enemy.get("roster", [])[:5]:
            top_champs = pl.get("topChampions", [])
            before_rem = sum(1 for c in top_champs if c["champion"].lower() not in unavailable)
            if not any(c["champion"].lower() == champ_low for c in top_champs):
                continue
            after_rem = max(0, before_rem - 1)
            before_sev = pinch_severity(before_rem)
            after_sev = pinch_severity(after_rem)
            escalates = (
                severity_rank[after_sev] > severity_rank[before_sev]
                or (before_sev == "CRITICAL" and after_rem < before_rem)
            )
            if not escalates:
                continue
            prio = (severity_rank[after_sev], -after_rem)
            if prio > best_priority:
                best_priority = prio
                best = {
                    "playerName": pl["playerName"],
                    "beforeSeverity": before_sev,
                    "afterSeverity": after_sev,
                    "beforeRemaining": before_rem,
                    "afterRemaining": after_rem,
                }
        return best

    def compute_opponent_replies(champ_name: str) -> list[dict[str, Any]]:
        next_blocked = unavailable | {champ_name.lower()}
        scored = []
        for c in enemy.get("championPool", []):
            if c["champion"].lower() in next_blocked:
                continue
            side_games = c["blueGames"] if enemy_side == "blue" else c["redGames"]
            flex_bonus = 9.0 if c.get("isFlex") else 0.0
            fearless_bonus = 8.0 if (game_number >= 3 and c.get("lateFearlessPicks", 0) > 0) else 0.0
            score = round(
                c["games"] * 2.4 + (c["winRate"] - 45.0) * 0.65 + side_games * 1.1 + flex_bonus + fearless_bonus,
                1,
            )
            scored.append((score, c["games"], c["champion"], c["primaryPlayer"], c["winRate"]))
        scored.sort(key=lambda item: (-item[0], -item[1], item[2]))
        return [
            {"champion": ch, "primaryPlayer": pl, "winRate": wr}
            for _, _, ch, pl, wr in scored[:2]
        ]

    recommendations = []
    if action_kind == "ban":
        enemy_bans_against = dict(enemy.get("macroTelemetry", {}).get("topBansAgainstTeam") or [])
        for c in enemy.get("championPool", []):
            if c["champion"].lower() in unavailable:
                continue
            pinch_info = enemy_pinch_by_player.get(c["primaryPlayer"])
            pinch_bonus = 18.0 if (pinch_info and pinch_info["remainingTopPool"] <= 4) else 0.0
            flex_bonus = 10.0 if c.get("isFlex") else 0.0
            prior_ban_bonus = min(16.0, enemy_bans_against.get(c["champion"], 0) * 4.0)
            score = round(
                c["games"] * 2.6 + (c["winRate"] - 45.0) * 0.55 + pinch_bonus + flex_bonus + prior_ban_bonus,
                1,
            )
            reasons = [f"{enemy['teamName']} {c['games']}g ({c['winRate']}% WR, {c['primaryPlayer']})"]
            if c.get("isFlex"):
                reasons.append("Flex-pick threat")
            if pinch_bonus > 0:
                reasons.append(f"Pinches {c['primaryPlayer']} ({pinch_info['remainingTopPool']} top picks left)")
            if prior_ban_bonus > 0:
                reasons.append(f"Targeted in {enemy_bans_against[c['champion']]} streamed drafts")
            recommendations.append({
                "champion": c["champion"],
                "score": score,
                "primaryPlayer": c["primaryPlayer"],
                "sampleSize": c["games"],
                "winRate": c["winRate"],
                "reason": " · ".join(reasons),
                "pinchEscalation": compute_pinch_escalation(c["champion"]),
                "opponentReplies": compute_opponent_replies(c["champion"]),
            })
    else:
        for c in ally.get("championPool", []):
            if c["champion"].lower() in unavailable:
                continue
            side_games = c["blueGames"] if acting_side == "blue" else c["redGames"]
            flex_bonus = 9.0 if c.get("isFlex") else 0.0
            fearless_bonus = 8.0 if (game_number >= 3 and c.get("lateFearlessPicks", 0) > 0) else 0.0
            score = round(
                c["games"] * 2.4 + (c["winRate"] - 45.0) * 0.65 + side_games * 1.1 + flex_bonus + fearless_bonus,
                1,
            )
            reasons = [f"{ally['teamName']} {c['games']}g ({c['winRate']}% WR, {c['primaryPlayer']})"]
            if side_games >= 2:
                reasons.append(f"{side_games}g on {acting_side.title()} side")
            if c.get("isFlex"):
                reasons.append("Flex value")
            if fearless_bonus > 0:
                reasons.append("Proven in Game 3+ Fearless")
            recommendations.append({
                "champion": c["champion"],
                "score": score,
                "primaryPlayer": c["primaryPlayer"],
                "sampleSize": c["games"],
                "winRate": c["winRate"],
                "reason": " · ".join(reasons),
                "pinchEscalation": compute_pinch_escalation(c["champion"]),
                "opponentReplies": compute_opponent_replies(c["champion"]),
            })

    recommendations.sort(key=lambda r: (-r["score"], -r["sampleSize"], r["champion"]))
    blue_pinches = ally_pinches if acting_side == "blue" else enemy_pinches
    red_pinches = enemy_pinches if acting_side == "blue" else ally_pinches
    blue_rem_total = sum(p["remainingTopPool"] for p in blue_pinches)
    red_rem_total = sum(p["remainingTopPool"] for p in red_pinches)
    advantage_side = "blue" if blue_rem_total > red_rem_total else ("red" if red_rem_total > blue_rem_total else "even")
    return {
        "actingSide": acting_side,
        "actionKind": action_kind,
        "gameNumber": game_number,
        "lockedCount": len(locked_champions),
        "recommendations": recommendations[:6],
        "bluePinchAlerts": blue_pinches,
        "redPinchAlerts": red_pinches,
        "poolAttrition": {
            "lockedCount": len(locked_champions),
            "blueProvenRemaining": blue_rem_total,
            "redProvenRemaining": red_rem_total,
            "advantageSide": advantage_side,
        },
    }
