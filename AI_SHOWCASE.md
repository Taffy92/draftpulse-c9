# AI-Powered Workflow Story — Building DraftPulse C9 with JetBrains WebStorm & AI Agents

*Submission for the **Best AI-Powered Workflow Story** Bonus Prize ($1,000) — Cloud9 x JetBrains: Sky's The Limit Hackathon 2026.*

---

## 1. How JetBrains Tooling + AI Agents Powered the Build

Instead of treating AI as a blind code generator, we paired **JetBrains WebStorm 2026.3.1** (structured project model, ES6 static inspections, and reproducible Run Configurations in `.idea/`) with a disciplined, evidence-driven AI engineering workflow:

### Phase 1 — Schema-First GRID Ingestion (Zero Guesswork)
- Official GRID event feeds decompress to 50–150× their `.zst` size (up to ~1 GB per match). Rather than dumping huge logs into an LLM context window, our AI workflow first read `AGENTS.md` and `README.md`, executed a **sparse checkout** of `meta/*.csv` + `lol/series.csv` + 8 recent **Cloud9 Kia (LCS Split 3 2026)** `.jsonl.zst` series outside the project repo, and streamed event-type histograms via Python 3.14's built-in `compression.zstd`.
- That 10-second empirical probe revealed the exact GRID event contracts we built our macro scouting around:
  - `team-banned-character` & `team-picked-character` (`actor.id`, `actor.state.side`, `target.state.name`)
  - `player-completed-slayRiftScuttlerTop` vs. `player-completed-slayRiftScuttlerBot` (quantifying **Jungle Top-vs-Bot River Pathing Bias**)
  - `player-completed-destroyTurretPlateTop1/Mid1/Bot1` (quantifying **Early Lane Plate Pressure**)
  - `player-killed-ATierNPC` + `player-completed-slayDragon` + `player-completed-destroyTower` (`completedFirst: true`)
  - Strict `session_valid == True` filtering from `meta/games.csv` (filtering out invalid GRID sessions automatically).

### Phase 2 — Dual-Mode License-Safe Architecture in JetBrains WebStorm
- Cloud9's GRID license prohibits redistributing raw or derived GRID data in public repositories or hosted demos.
- Inside **JetBrains WebStorm 2026.3.1**, we structured `.idea/draftpulse-c9.iml` with explicit excluded directories (`.cache/`, `__pycache__/`), configured strict ES6 static inspections in `.idea/inspectionProfiles/Project_Default.xml` (`ES6UnusedImports`, `JSUnusedLocalSymbols`, `JSUnresolvedReference`), and created shared team Run Configurations:
  - [`.idea/runConfigurations/DraftPulse_Server.xml`](./.idea/runConfigurations/DraftPulse_Server.xml) — 1-click launch of the live Python 3.14 GRID server on `http://127.0.0.1:8792`.
  - [`.idea/runConfigurations/DraftPulse_Unit_Tests.xml`](./.idea/runConfigurations/DraftPulse_Unit_Tests.xml) — 1-click execution of both synthetic Fearless Draft unit tests and live GRID integration assertions.
- On the frontend (`docs/js/app.js`), WebStorm's ES6 module navigation and inspection rules kept our dual-mode architecture (`LIVE_GRID` local API with automatic graceful fallback to `docs/js/synthetic-fixture.js` on GitHub Pages) clean, zero-dependency, and completely XSS-safe (every dynamic team/player/champion string is rendered via `document.createElement` + `textContent`).

### Phase 3 — Deterministic Verification Before Claims
- Every core coaching claim was verified against deterministic automated tests (`tests/test_grid_engine.py`):
  1. Verified the 20-slot pro Bo5 draft sequence (`10 bans + 10 picks` in authentic Blue/Red order).
  2. Verified cumulative **Fearless Draft Lockouts**: champions picked in Games 1–2 are strictly excluded from Game 3–5 recommendations and trigger `CRITICAL` **Opponent Pinch Alerts** when a player drops to ≤2 remaining top picks.
  3. Verified live ingestion of **1,700+ valid pro LoL games** and streaming decompression of real **Cloud9 Kia vs. LYON** (`events_3000378_grid.jsonl.zst`) feeds in ~3.2 seconds with zero third-party Python dependencies.

---

## 2. Key Takeaway: Why Deterministic Engines + JetBrains Tooling Beat "Chatbot Wrappers"

Esports coaches don't trust hallucinated ban advice. By combining **JetBrains WebStorm's** clean project governance, static inspections, and reproducible Run Configurations with an AI-assisted streaming ETL pipeline and a deterministic Fearless Draft engine, **DraftPulse C9** delivers instant, sample-size-backed tactical insights (`n` games, exact side WR, exact river scuttler split, exact pinch severity) in seconds—not hours of spreadsheet wrangling.
