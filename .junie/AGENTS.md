# DraftPulse C9 — JetBrains Junie & Air Agent Guidelines

## Project Overview
DraftPulse C9 is a Pro League of Legends Macro Scouting & Modular Bo5 Fearless Draft War Room built for the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (Category 2 + Best AI-Powered Workflow Story).

## Architecture & Tech Stack
- **Backend**: Pure Python 3.14 standard library (`backend/grid_engine.py`, `backend/server.py`) using stdlib `compression.zstd` (with optional `zstandard` fallback for Python <=3.13). **Zero third-party pip dependencies required.**
- **Frontend**: Zero-dependency ES6 modules (`docs/index.html`, `docs/styles.css`, `docs/js/app.js`, `docs/js/synthetic-fixture.js`).
- **Dual-Mode Runtime**:
  - `LIVE_GRID`: Local Python server reading an external sparse clone of `cloud9esports/stl-hackathon-2026-grid-starter` via `STL_DATA_DIR`.
  - `SYNTHETIC_DEMO`: Static GitHub Pages preview (`docs/`) using 100% fictional teams (`syn-nimbus`, `syn-apex`, `syn-vanguard`) with zero live API dependency and zero 404 console errors.

## Hard Non-Negotiable Constraints
1. **Strict GRID Data License Compliance**: NEVER copy, commit, cache, or embed any real GRID CSVs, `.jsonl.zst` feeds, or derived pro match statistics into this repository or `docs/`.
2. **XSS-Safe DOM Rendering**: NEVER use `innerHTML`, `outerHTML`, or `insertAdjacentHTML` for dynamic strings (team names, player handles, champion names, notes). Always construct DOM nodes with `el()` / `document.createElement` + `textContent`.
3. **Deterministic Coaching Engine**: All Ban/Pick recommendations, Fearless Draft lockouts, Pinch Radar alerts, and Game 1–5 analytics must be deterministic, reproducible, and backed by sample sizes (`n` games, win rate, side split) — never hardcoded or hallucinated.
4. **Dual-Mode Parity**: Every new coaching metric or Fearless Draft feature added to `backend/grid_engine.py` must also be supported cleanly in `docs/js/synthetic-fixture.js` and `docs/js/app.js` so the hosted GitHub Pages preview works identically without a backend.

## Verification Commands (Mandatory Before Completing Any Task)
Run both test suites from the repository root (`f:\Antigravity Money\draftpulse-c9`):
- Python unit & live GRID integration tests:
  `C:\Users\Administrator\AppData\Local\Programs\Python\Python314\python.exe -m unittest discover -s tests -v`
- Frontend ES module tests (Node 24):
  `node --test tests/frontend.test.mjs`

## Code Style & Repository Hygiene
- Keep functions small, pure, and readable.
- Maintain `.idea/` WebStorm inspection compliance (no unused imports, no unresolved symbols).
- Never commit `.cache/`, `__pycache__/`, temporary test logs, or any credentials/license codes.
