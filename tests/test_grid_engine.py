import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "backend"))

from grid_engine import (
    PRO_DRAFT_SEQUENCE,
    build_team_scouting_report,
    load_meta_index,
    recommend_fearless_draft,
    resolve_data_dir,
    stream_series_macro,
)


def make_synthetic_scout(team_id: str, team_name: str, roster_defs: list[tuple[str, list[tuple[str, int, int]]]]):
    pool = []
    roster = []
    for pname, champs in roster_defs:
        tot_g = sum(g for _, g, _ in champs)
        tot_w = sum(w for _, _, w in champs)
        top_c = [
            {"champion": ch, "games": g, "wins": w, "winRate": round(w * 100 / g, 1)}
            for ch, g, w in champs
        ]
        roster.append({
            "playerId": pname.lower(),
            "playerName": pname,
            "games": tot_g,
            "wins": tot_w,
            "winRate": round(tot_w * 100 / max(1, tot_g), 1),
            "uniqueChampions": len(top_c),
            "provenChampions": sum(1 for c in top_c if c["games"] >= 2),
            "top3ConcentrationPct": 75.0,
            "fearlessPinchRisk": "HIGH" if len(top_c) <= 3 else "LOW",
            "topChampions": top_c,
        })
        for ch, g, w in champs:
            pool.append({
                "champion": ch,
                "games": g,
                "wins": w,
                "winRate": round(w * 100 / g, 1),
                "pickRate": 30.0,
                "game1Picks": 2,
                "lateFearlessPicks": 1,
                "primaryPlayer": pname,
                "isFlex": ch in ("Jayce", "Tristana"),
                "blueGames": g // 2,
                "redGames": g - g // 2,
            })
    return {
        "teamId": team_id,
        "teamName": team_name,
        "roster": roster,
        "championPool": pool,
        "macroTelemetry": {"topBansAgainstTeam": [("Vi", 4)]},
    }


class TestDraftPulseEngine(unittest.TestCase):
    def test_pro_draft_sequence_has_20_slots_10_bans_10_picks(self):
        self.assertEqual(len(PRO_DRAFT_SEQUENCE), 20)
        self.assertEqual(sum(1 for _, k, _ in PRO_DRAFT_SEQUENCE if k == "ban"), 10)
        self.assertEqual(sum(1 for _, k, _ in PRO_DRAFT_SEQUENCE if k == "pick"), 10)

    def test_fearless_lockout_excludes_prior_game_champions_and_flags_pinch(self):
        blue = make_synthetic_scout("1", "BlueSquad", [
            ("TopA", [("K'Sante", 6, 5), ("Rumble", 5, 4), ("Renekton", 3, 2)]),
            ("JglA", [("Vi", 8, 6), ("Sejuani", 5, 3), ("Maokai", 4, 3)]),
        ])
        red = make_synthetic_scout("2", "RedSquad", [
            ("MidB", [("Azir", 9, 7), ("Orianna", 6, 4), ("Ahri", 2, 1)]),
            ("JglB", [("Vi", 7, 5), ("Viego", 4, 2)]),
        ])

        # Game 3: Azir and Orianna were already played in Games 1-2 -> locked out!
        rec_ban = recommend_fearless_draft(
            blue_scout=blue,
            red_scout=red,
            locked_champions=["Azir", "Orianna", "K'Sante"],
            current_bans=["Vi"],
            current_picks=[],
            acting_side="blue",
            action_kind="ban",
            game_number=3,
        )
        rec_names = [r["champion"] for r in rec_ban["recommendations"]]
        self.assertNotIn("Azir", rec_names)
        self.assertNotIn("Orianna", rec_names)
        self.assertNotIn("Vi", rec_names)
        self.assertIn("Ahri", rec_names)
        # MidB only has 1 top champion left (Ahri) -> CRITICAL pinch alert!
        mid_pinch = next(p for p in rec_ban["redPinchAlerts"] if p["playerName"] == "MidB")
        self.assertEqual(mid_pinch["severity"], "CRITICAL")
        self.assertEqual(mid_pinch["remainingTopPool"], 1)

        rec_pick = recommend_fearless_draft(
            blue_scout=blue,
            red_scout=red,
            locked_champions=["K'Sante", "Vi"],
            current_bans=[],
            current_picks=[],
            acting_side="blue",
            action_kind="pick",
            game_number=3,
        )
        pick_names = [r["champion"] for r in rec_pick["recommendations"]]
        self.assertNotIn("K'Sante", pick_names)
        self.assertNotIn("Vi", pick_names)
        self.assertIn("Rumble", pick_names)

    def test_pinch_escalation_opponent_replies_and_pool_attrition(self):
        blue = make_synthetic_scout("1", "BlueSquad", [
            ("TopA", [("K'Sante", 6, 5), ("Rumble", 5, 4), ("Renekton", 4, 3), ("Gnar", 3, 2), ("Jax", 2, 1)]),
            ("JglA", [("Vi", 8, 6), ("Sejuani", 5, 3), ("Maokai", 4, 3), ("Viego", 3, 2), ("Poppy", 2, 1)]),
        ])
        red = make_synthetic_scout("2", "RedSquad", [
            ("MidB", [("Azir", 9, 7), ("Orianna", 6, 4), ("Ahri", 3, 2)]),
            ("JglB", [("Skarner", 7, 5), ("Nocturne", 4, 3), ("Wukong", 3, 2)]),
        ])

        # MidB has 3 top picks (WARN); banning Azir drops MidB from 3 -> 2 (CRITICAL escalation!)
        rec = recommend_fearless_draft(
            blue_scout=blue,
            red_scout=red,
            locked_champions=["Poppy"],
            current_bans=[],
            current_picks=[],
            acting_side="blue",
            action_kind="ban",
            game_number=2,
        )
        azir_rec = next(r for r in rec["recommendations"] if r["champion"] == "Azir")
        self.assertIsNotNone(azir_rec["pinchEscalation"])
        self.assertEqual(azir_rec["pinchEscalation"]["playerName"], "MidB")
        self.assertEqual(azir_rec["pinchEscalation"]["beforeSeverity"], "WARN")
        self.assertEqual(azir_rec["pinchEscalation"]["afterSeverity"], "CRITICAL")
        self.assertEqual(azir_rec["pinchEscalation"]["beforeRemaining"], 3)
        self.assertEqual(azir_rec["pinchEscalation"]["afterRemaining"], 2)

        # Opponent replies must exclude Azir and locked champions
        reply_names = [rep["champion"] for rep in azir_rec["opponentReplies"]]
        self.assertEqual(len(reply_names), 2)
        self.assertNotIn("Azir", reply_names)
        self.assertNotIn("Poppy", reply_names)

        # Pool attrition compares Blue (9 remaining) vs Red (6 remaining) -> Blue edge
        attr = rec["poolAttrition"]
        self.assertEqual(attr["lockedCount"], 1)
        self.assertEqual(attr["blueProvenRemaining"], 9)
        self.assertEqual(attr["redProvenRemaining"], 6)
        self.assertEqual(attr["advantageSide"], "blue")

    def test_live_grid_starter_integration_if_present(self):
        data_dir = resolve_data_dir()
        if not (data_dir / "meta" / "games.csv").exists():
            self.skipTest("Local GRID starter repo not present (synthetic-only CI environment)")

        idx = load_meta_index(data_dir)
        self.assertGreater(idx["totalValidGames"], 1000)
        self.assertGreater(idx["invalidGamesSkipped"], 0)

        # Find Cloud9 Kia
        c9 = next((t for t in idx["teams"].values() if "Cloud9" in t["name"]), None)
        self.assertIsNotNone(c9)

        cache = {}
        report = build_team_scouting_report(idx, c9["teamId"], macro_cache=cache)
        self.assertGreater(report["totals"]["games"], 20)
        self.assertGreaterEqual(len(report["roster"]), 5)
        self.assertGreaterEqual(len(report["fearlessCurve"]), 2)

        # Verify streaming zstd parser on a real feed if checked out
        feed = data_dir / "lol" / "events_3000378_grid.jsonl.zst"
        if feed.exists():
            macro = stream_series_macro(feed)
            self.assertGreaterEqual(macro["gamesParsed"], 3)
            self.assertEqual(len(macro["teams"]), 2)
            for t in macro["teams"].values():
                self.assertGreater(len(t["topBansByTeam"]), 0)
                self.assertGreaterEqual(t["topRiverBiasPct"], 0.0)
                self.assertLessEqual(t["topRiverBiasPct"], 100.0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
