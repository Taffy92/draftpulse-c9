# Junie Guidelines (DraftPulse C9)

See `.junie/AGENTS.md` for full project architecture, strict GRID license compliance rules, XSS-safe DOM rules, dual-mode (`LIVE_GRID` + `SYNTHETIC_DEMO`) parity requirements, and mandatory Python + Node test commands.

Quick Checklist for Every Junie Task:
1. Keep zero third-party runtime dependencies in both Python 3.14 backend and ES6 frontend.
2. Never commit real GRID files or derived pro match data into git or `docs/`.
3. Never use `innerHTML` for dynamic strings; use `el()` + `textContent`.
4. Run both `unittest` (`tests/`) and `node --test tests/frontend.test.mjs` and confirm all tests pass.
