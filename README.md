# DraftPulse C9 — Pro League of Legends Macro Scouting & Fearless Draft War Room

Built for **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (*Category 2: Macro Scouting & Draft Management System — League of Legends*) + **Bonus Prize: Best AI-Powered Workflow Story** ([`AI_SHOWCASE.md`](./AI_SHOWCASE.md)).

- **Zero-Install Live Web Demo (Synthetic Sandbox):** https://taffy92.github.io/draftpulse-c9/
- **Full Pro Data Mode (Local Official GRID Engine):** Streams all **745 pro LoL series (1,741 games)** and `.jsonl.zst` event feeds directly from a local clone of `cloud9esports/stl-hackathon-2026-grid-starter` with **zero GRID data redistribution**.
- **License:** Apache-2.0

---

## The Coaching Problem We Solve

In 2025–2026 pro League of Legends (**Fearless Draft Bo5**), coaches preparing for teams like **Cloud9 Kia**, **LYON**, **FlyQuest**, **Team Liquid**, **Gen.G**, and **T1** still juggle fragile Google Sheets across four disconnected problems:
1. **Fragmented Early-Game Macro Data:** Jungle top-vs-bot river pathing tendencies, early turret plate pressure, and objective priorities live buried inside multi-gigabyte zstd GRID event feeds.
2. **Game 3–5 Fearless Pool Collapse:** Every champion picked in Games 1–2 is permanently locked out for the remainder of the series—yet standard draft simulators don't quantify **which opponent player's champion pool is about to collapse** under cumulative Fearless lockouts.
3. **Unbacked Ban Decisions:** Coaches need exact sample sizes (`n` games, win rate, side split, flex threat, prior ban rate) when deciding Phase-1 bans in 30 seconds.
4. **Slow Prep-Brief Handoff:** Turning raw scouting into an actionable pre-match brief for players takes hours of manual copy-pasting.

---

## Key Features

1. **Streaming Python 3.14 GRID Engine (`backend/grid_engine.py`)**
   - Indexes all valid LoL games (`session_valid == True`, automatically filtering invalid GRID sessions) from `meta/*.csv` and `lol/series.csv`.
   - Streams `.jsonl.zst` event feeds **line-by-line** via Python 3.14's built-in `compression.zstd` (with `zstandard` fallback for Python ≤3.13)—zero multi-GB RAM spikes.
   - Extracts authentic coaching telemetry: **First Blood / First Tower / First Dragon rates**, **Dragons / Barons / Voidgrubs per game**, **Top vs. Bot River Scuttler Jungle Pathing Ratio**, **Top / Mid / Bot Turret Plate Share**, and **Draft Ban/Pick targeting**.
2. **Macro Scouting Desk + SVG Rift Pathing Visual**
   - Side-by-side **Blue vs. Red** team comparison, patch filtering, head-to-head record, **SVG Jungle River Pathing & Turret Plate Map**, and **Game 1 → Game 5 Fearless Depth Curve**.
3. **Modular Bo5 Fearless Draft War Room Simulator**
   - Authentic 20-slot pro draft order (`BB1–BB3`, `RB1–RB3`, `B1`, `R1–R2`, `B2–B3`, `R3`, `RB4–RB5`, `BB4–BB5`, `R4`, `B4–B5`, `R5`) across **Games 1–5** with **Undo Slot**, **Reset Game**, and **Auto-Simulate**.
   - **Cumulative Fearless Lockout Vault & Pool Attrition Strip** automatically locks every champion picked in prior games and tracks live Blue vs. Red comfort-pool edge (`BLUE POOL EDGE +N` / `RED POOL EDGE +N`).
   - **Deterministic Ban & Pick Recommendation Engine + Pinch Escalation Badges** scores every unlocked champion using sample size, win rate, flex threat, side performance, streamed ban history, and **Opponent Role Pinch Escalation** (highlighting `WARN→CRITICAL` and `CRITICAL (2→1 left)` triggers).
   - **Next-Turn Opponent Counter-Response Simulator** previews the opponent's top-2 deterministic counter-pick replies (`If taken → Opp replies`) for every recommended ban or pick.
   - **Live Opponent Pinch Radar** flags players dropping to `CRITICAL` (≤2 top picks remaining) in Games 3–5.
4. **1-Click Coach Prep Brief Exporter**
   - Generates and downloads a structured pre-match Markdown scouting, Bo5 Fearless contingency, and live Pinch Escalation / Counter-Response brief ready for team Discord or Confluence.

---

## Strict GRID Data License Compliance

Per Cloud9 & GRID's official hackathon license (`AGENTS.md` / `LICENSE.md`):
- **Zero GRID data files, CSVs, or derived caches are committed to this repository or deployed to GitHub Pages.**
- The hosted GitHub Pages preview uses a 100% synthetic/illustrative fixture (`docs/js/synthetic-fixture.js`, fictional teams) including patch-specific 16.18, 16.16, 16.14, and combined ALL reports.
- Running `python backend/server.py` locally reads directly from `STL_DATA_DIR` (default `../stl-hackathon-2026-grid-starter`).

---

## Quick Start (Live Local GRID Mode)

```bash
# 1. Sparse-clone official Cloud9 GRID LoL metadata + desired Cloud9 Kia feeds OUTSIDE this repo
git clone --filter=blob:none --no-checkout --depth 1 https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter
cd ../stl-hackathon-2026-grid-starter
git sparse-checkout set --no-cone /meta/* /lol/series.csv /lol/events_3000378_grid.jsonl.zst /lol/events_3000374_grid.jsonl.zst /lol/events_3000372_grid.jsonl.zst
git checkout

# 2. Run unit & live GRID integration tests (Python 3.14+ requires zero pip installs!)
# On Windows use py -3.14 in place of python. Older Python needs python -m pip install zstandard.
cd ../draftpulse-c9
python -m unittest discover -s tests -v

# 3. Launch the Live GRID Coaching War Room
python backend/server.py
# Open http://127.0.0.1:8792
```

---

## JetBrains Tooling Used

Built, governed, and statically inspected with **JetBrains All Products Pack — WebStorm 2026.3.1 (build WS-263.8311.213)**, **JetBrains Air CLI 3.2.0**, and **JetBrains Junie CLI 26.12.2** (see committed [`.idea/`](./.idea) module definitions, ES6 inspection profile, one-click Run Configurations, and [`.junie/AGENTS.md`](./.junie/AGENTS.md) + [`.junie/guidelines.md`](./.junie/guidelines.md) agent guardrails). Full engineering workflow breakdown in [`AI_SHOWCASE.md`](./AI_SHOWCASE.md).
