import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as fixtures from "../docs/js/synthetic-fixture.js";

const app = readFileSync(new URL("../docs/js/app.js", import.meta.url), "utf8");
const code = app.slice(app.indexOf("const root"), app.indexOf("// Event bindings"));
function harness(fetch) {
  const document = {
    getElementById: () => ({ replaceChildren() {} }), querySelectorAll: () => [],
    createElement: () => ({ appendChild() {}, setAttribute() {} }),
    createTextNode: text => ({ text }),
  };
  const context = { document, fetch, URLSearchParams, ...fixtures };
  return runInNewContext(code + `
    render = () => {};
    state.blueTeamId = 'syn-nimbus';
    state.redTeamId = 'syn-apex';
    ({ state, loadScoutingPair, refreshRecommendation, changeGame, autoFillCurrentGame, assignChampionToNextSlot, undoLastSlot, buildPrepBriefMarkdown });
  `, context);
}

test("synthetic patch switches update scoped records, pool priorities, recommendations and brief", async () => {
  const h = harness();
  const results = [];
  for (const patch of [...fixtures.SYNTHETIC_PATCHES, "ALL"]) {
    h.state.patch = patch;
    await h.loadScoutingPair();
    const brief = h.buildPrepBriefMarkdown();
    assert.ok(brief.includes(patch));
    assert.ok(brief.includes("Synthetic patch telemetry"));
    assert.equal(h.state.blueScout.patchFilter, patch);
    results.push({
      games: h.state.blueScout.totals.games, wins: h.state.blueScout.totals.wins,
      peak: h.state.redScout.macroTelemetry.topRiverBiasPct,
      recommendation: h.state.recommendation.recommendations[0].champion,
      target: h.state.redScout.championPool[0].champion,
    });
  }
  assert.equal(new Set(results.slice(0, 3).map(row => row.games)).size, 3);
  assert.equal(new Set(results.slice(0, 3).map(row => row.peak)).size, 3);
  assert.ok(new Set(results.slice(0, 3).map(row => row.recommendation)).size >= 2);
  assert.ok(new Set(results.slice(0, 3).map(row => row.target)).size >= 2);
  assert.equal(results[3].games, results.slice(0, 3).reduce((sum, row) => sum + row.games, 0));
  assert.equal(results[3].wins, results.slice(0, 3).reduce((sum, row) => sum + row.wins, 0));
  console.log("Synthetic patch sample", JSON.stringify(results));
});

test("a slow response cannot write to either game after switching during auto-fill", async () => {
  const pending = [];
  const h = harness((_url, options) => new Promise(resolve => pending.push({ resolve, query: JSON.parse(options.body) })));
  h.state.mode = "LIVE_GRID";
  h.state.blueScout = fixtures.SYNTHETIC_REPORTS["syn-nimbus"];
  h.state.redScout = fixtures.SYNTHETIC_REPORTS["syn-apex"];
  const old = h.autoFillCurrentGame();
  const current = h.changeGame(2);
  assert.deepEqual(pending.map(request => request.query.gameNumber), [1, 2]);
  const response = champion => ({ ok: true, json: async () => ({ recommendations: [{ champion }] }) });
  pending[1].resolve(response("Current Suggestion"));
  await current;
  pending[0].resolve(response("Old Suggestion"));
  await old;
  assert.equal(h.state.recommendation.recommendations[0].champion, "Current Suggestion");
  assert.ok(h.state.games[1].every(slot => slot === null));
  assert.ok(h.state.games[2].every(slot => slot === null));
});

test("synthetic recommendation emits pinchEscalation, opponentReplies, poolAttrition, and safe undoLastSlot", async () => {
  const h = harness();
  await h.loadScoutingPair();
  const rec = h.state.recommendation;
  assert.ok(rec.poolAttrition);
  assert.equal(rec.poolAttrition.lockedCount, 0);
  assert.ok(rec.poolAttrition.blueProvenRemaining > rec.poolAttrition.redProvenRemaining);
  assert.equal(rec.poolAttrition.advantageSide, "blue");

  const first = rec.recommendations[0];
  assert.ok(Array.isArray(first.opponentReplies) && first.opponentReplies.length === 2);
  assert.ok(!first.opponentReplies.some(r => r.champion === first.champion));

  // Assign a champion, verify brief includes Section 5, then undo cleanly
  await h.assignChampionToNextSlot(first.champion);
  assert.equal(h.state.games[1][0], first.champion);
  const brief = h.buildPrepBriefMarkdown();
  assert.ok(brief.includes("## 5. Live Pinch Escalation & Opponent Counter-Response Outlook"));

  await h.undoLastSlot();
  assert.equal(h.state.games[1][0], null);
  // Undo on empty game is a safe no-op
  await h.undoLastSlot();
  assert.ok(h.state.games[1].every(slot => slot === null));
});
