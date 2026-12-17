# AI-Powered Workflow Story — Building & Hardening DraftPulse C9 with JetBrains WebStorm, Air CLI & `.junie/AGENTS.md`

*Submission for the **Best AI-Powered Workflow Story** Bonus Prize ($1,000) — **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026**.*

- **Live Zero-Install Demo (Synthetic Sandbox):** https://taffy92.github.io/draftpulse-c9/
- **Open-Source Repository (Apache-2.0):** https://github.com/Taffy92/draftpulse-c9
- **Committed JetBrains Governance:** [`.idea/`](./.idea) · [`.junie/AGENTS.md`](./.junie/AGENTS.md) · [`.junie/guidelines.md`](./.junie/guidelines.md)

![DraftPulse C9 Game 3 Bo5 Fearless Pinch Escalation and Opponent Counter-Response Simulator](./docs/assets/pinch-escalation-counter-replies.png)

---

## 1. The Workflow Philosophy: Contract-First Agentic Engineering

Pro League of Legends coaches will never trust a hallucinated ban recommendation during a 30-second Bo5 Fearless Draft timer. Instead of treating AI as a black-box code generator or wrapping an LLM around raw esports spreadsheets, we built **DraftPulse C9** around a **three-layer JetBrains + AI engineering loop**:

1. **Persistent Agent Contracts ([`.junie/AGENTS.md`](./.junie/AGENTS.md) & [`.junie/guidelines.md`](./.junie/guidelines.md)):** Encode non-negotiable invariants directly in the repository—zero GRID data redistribution, zero `innerHTML` on dynamic strings, zero third-party runtime dependencies, 100% `LIVE_GRID` ↔ `SYNTHETIC_DEMO` parity, and mandatory Python + Node test gates before claiming completion.
2. **JetBrains Project & Static Governance ([`.idea/`](./.idea) + WebStorm `2026.3.1`):** Committed module boundaries (`.idea/draftpulse-c9.iml`), strict ES6 inspection profile (`.idea/inspectionProfiles/Project_Default.xml`), one-click Run Configurations (`DraftPulse_Server.xml`, `DraftPulse_Unit_Tests.xml`), and headless static code analysis via `WebStorm 2026.3.1\bin\inspect.bat` (`build WS-263.8311.213`).
3. **Deterministic Verification Before Every Claim:** Every coaching algorithm, async UI guard, and patch filter is backed by automated Python 3.14 `unittest`, Node 24 ES module tests, and headless Chromium Playwright checks.

---

## 2. Real-World Multi-Agent Setup & Navigating the Mainland China Cloud AI Boundary

A genuine workflow story should document what broke in production—not just the highlight reel:

- After redeeming our official Cloud9 x JetBrains Hackathon **All Products Pack** and **JetBrains AI Ultimate** promotional codes, we installed **JetBrains Air CLI `3.2.0`** and **JetBrains Junie CLI `26.12.2` (`4327.4`)**, authenticated via `air login`, verified our active AI Ultimate quota (`35.00 credits`), and routed Junie through the local Air proxy (`air agents add junie` → port `19516`).
- **What we hit:** Because our developer licenses were issued in Mainland China, invoking JetBrains-hosted global cloud models through Air returned `HTTP 477: Quota is blocked due to license suspension` (JetBrains' documented Mainland China cloud AI territory policy).
- **How our workflow adapted without losing rigor:** Because all engineering rules were already codified in portable **`.junie/AGENTS.md`** contracts and **`.idea/`** WebStorm inspection profiles, we kept the exact same contract-driven workflow—driving implementation and testing through **Antigravity** (which JetBrains Air itself detects natively alongside Junie, Claude, and Codex) while running **JetBrains WebStorm `2026.3.1`'s real headless `inspect.bat` analyzer** as our final static verification gate.

**Lesson learned:** Encoding architecture rules in `.junie/AGENTS.md` + IDE inspection profiles decouples code quality from any single cloud LLM endpoint.

---

## 3. Four Concrete Build & Hardening Cycles (Where AI Helped vs. Where Guardrails Took Over)

### Cycle 1 — Schema-First GRID Ingestion (No Blind Context Dumping)
- Official GRID `.jsonl.zst` feeds expand 50–150× in size (up to ~1 GB per match). Rather than feeding raw logs into an LLM, our workflow first read `AGENTS.md` / `README.md`, sparse-cloned `meta/*.csv` + `lol/series.csv` + 8 **Cloud9 Kia (LCS Split 3 2026)** `.jsonl.zst` series *outside* the repository, and streamed event histograms using Python 3.14's stdlib `compression.zstd`.
- That 10-second empirical probe locked in the exact GRID event contracts powering our macro desk:
  - `team-banned-character` & `team-picked-character` (`actor.id`, `actor.state.side`, `target.state.name`)
  - `player-completed-slayRiftScuttlerTop` vs. `player-completed-slayRiftScuttlerBot` (**Jungle Top-vs-Bot River Pathing Bias**)
  - `player-completed-destroyTurretPlateTop1/Mid1/Bot1` (**Early Lane Plate Share**)
  - `player-killed-ATierNPC`, `player-completed-slayDragon`, `player-completed-destroyTower` (`completedFirst: true`)
  - Strict `session_valid == True` filtering from `meta/games.csv` (automatically discarding invalid GRID sessions).

### Cycle 2 — Catching Async Race Conditions & Static-Host Bugs (`31b81fb`, `9062973`)
- Early UI testing revealed two subtle bugs that look invisible in happy-path demos:
  1. **Stale async overwrite during `Auto-Simulate Game`:** Switching from Game 1 to Game 2 while an in-flight `/api/draft/recommend` request was pending could write Game 1's late response into Game 2's board. We added monotonic sequence guards (`scoutRequestSeq`, `recommendationRequestSeq`, `simRunId`, `draftContext()`) and wrote an explicit regression test in [`tests/frontend.test.mjs`](./tests/frontend.test.mjs) that resolves out-of-order promises and asserts zero slot corruption.
  2. **Static GitHub Pages console 404:** Calling `/api/bootstrap` unconditionally on `*.github.io` logged a noisy 404 before falling back to synthetic mode. Detecting static hosts upfront eliminated all console errors on GitHub Pages.

### Cycle 3 — Bo5 Fearless Pinch Escalation, Counter-Response Simulator & Pool Attrition
Guided strictly by [`.junie/AGENTS.md`](./.junie/AGENTS.md), we upgraded both the Python GRID engine (`backend/grid_engine.py`) and the GitHub Pages synthetic engine (`docs/js/synthetic-fixture.js` + `docs/js/app.js`) in lockstep with three coach-requested features:
- **`pinchEscalation`:** Simulates removing each recommended champion from the board and flags when it actively worsens an opponent player's Fearless severity tier (`WARN→CRITICAL`) or squeezes an already-`CRITICAL` pool even tighter (`CRITICAL (2→1 left)`).
- **`opponentReplies`:** Computes the opponent's top-2 deterministic counter-pick responses (`If taken → Opp replies`) if the recommended ban/pick is locked in, helping coaches look one turn ahead in 30 seconds.
- **`poolAttrition` + `Undo Slot` + Prep Brief Section 5:** Displays live Blue vs. Red comfort-pool attrition (`BLUE POOL EDGE +6` / `RED POOL EDGE +2`), lets coaches safely step backward slot-by-slot without race conditions, and exports live counter-response notes directly into the Markdown Coach Prep Brief.

### Cycle 4 — Real JetBrains WebStorm `2026.3.1` Headless Inspection Gate
Running WebStorm's official offline inspector directly against our committed `.idea/inspectionProfiles/Project_Default.xml` caught **real ES6 quality issues that all 12 unit tests had missed**:

```powershell
& "C:\Program Files\JetBrains\WebStorm 2026.3.1\bin\inspect.bat" `
  "f:\Antigravity Money\draftpulse-c9" `
  "f:\Antigravity Money\draftpulse-c9\.idea\inspectionProfiles\Project_Default.xml" `
  "<report-dir>" -d "f:\Antigravity Money\draftpulse-c9\docs\js" -v1 -format json
```

| WebStorm `2026.3.1` Inspection Rule | Before Refactor | After Refactor | What WebStorm Caught & How We Fixed It |
| :--- | :---: | :---: | :--- |
| `ExceptionCaughtLocallyJS` | **2** | **0** | `fetchBootstrap()` used `throw new Error(...)` solely for local control flow into its own `catch` block; refactored to clean `if (tryLocalApi)` + `if (res.ok)` branching. |
| `JSIgnoredPromiseFromCall` | **3** | **0** | Unawaited `loadScoutingPair()` calls in the `blueSelect`, `redSelect`, and `patchSelect` change listeners; marked intentionally fire-and-forget with `void loadScoutingPair()`. |
| `UnnecessaryReturnJS` | **1** | **0** | Redundant trailing `return;` statement inside `fetchBootstrap()`. |
| `JSValidateTypes` | **1** | **0** | Generic prop value `v` assigned directly to `node.className`; tightened to `String(v)`. |
| `JSCheckFunctionSignatures` / `JSUnusedGlobalSymbols` | 2 | 2 | Benign dynamic-DOM-builder helper (`el()` dispatching `on*` listeners via `addEventListener`). |
| **Total Actionable Warnings / Errors** | **7 warnings / 0 errors** | **0 actionable / 0 errors** | **100% of control-flow, promise, and type-safety warnings resolved.** |

---

## 4. Verification Scorecard (Reproducible Locally in < 5 Seconds)

| Verification Gate | Command | Verified Result |
| :--- | :--- | :--- |
| **Python 3.14 Unit + Live GRID Integration** | `python -m unittest discover -s tests -v` | **9/9 PASS** (`3.86s`, indexes 1,697+ valid pro games & streams `events_3000378_grid.jsonl.zst`) |
| **Node 24 ES6 Frontend Suite** | `node --test tests/frontend.test.mjs` | **3/3 PASS** (`86.6ms`, patch scoping, out-of-order async guard, pinch escalation parity, safe `undoLastSlot`) |
| **Headless Chromium Playwright E2E** | Verified `LIVE_GRID` + `SYNTHETIC_DEMO` Games 1→3 | **0 console/page errors** in `LIVE_GRID`, verified Game 3 Pinch Escalation & Opponent Replies rendering |
| **XSS & GRID License Hygiene** | Static grep + git audit | **0** `innerHTML` / `outerHTML` calls; **0** GRID data files or credentials in git |
| **JetBrains WebStorm `2026.3.1` Inspect** | `inspect.bat` with `.idea/inspectionProfiles/Project_Default.xml` | **0 errors**, **7 → 0 actionable warnings** |

---

## 5. Key Takeaway

AI coding agents move fastest when constrained by **hard engineering rails**:
- **`.junie/AGENTS.md`** keeps every feature license-safe, XSS-safe, and dual-mode consistent.
- **JetBrains WebStorm's static analyzer** catches control-flow, promise-handling, and type bugs that runtime tests miss.
- **Deterministic unit & async-race tests** ensure coaches get reproducible, sample-size-backed Fearless Draft intelligence (`n` games, side WR, river scuttler split, pinch escalation, and counter-replies) in milliseconds.
