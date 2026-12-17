import {
  SYNTHETIC_DRAFT_SEQUENCE,
  SYNTHETIC_REPORTS,
  SYNTHETIC_PATCHES,
  getSyntheticScouting,
  computeSyntheticRecommendation,
} from './synthetic-fixture.js';

const root = document.getElementById('app-root');
const blueSelect = document.getElementById('blue-team-select');
const redSelect = document.getElementById('red-team-select');
const patchSelect = document.getElementById('patch-select');
const modeBadge = document.getElementById('mode-badge');

const state = {
  mode: 'SYNTHETIC_DEMO',
  meta: null,
  teams: [],
  champions: [],
  draftSequence: SYNTHETIC_DRAFT_SEQUENCE,
  blueTeamId: '',
  redTeamId: '',
  patch: 'ALL',
  activeTab: 'macro',
  blueScout: null,
  redScout: null,
  // Bo5 Fearless Draft state: games[1..5] = array of 20 slot champions (or null)
  currentGame: 1,
  games: {
    1: Array(20).fill(null),
    2: Array(20).fill(null),
    3: Array(20).fill(null),
    4: Array(20).fill(null),
    5: Array(20).fill(null),
  },
  manualSearch: '',
  recommendation: null,
  copyMsg: '',
  requestError: '',
};

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className') node.className = String(v);
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), /** @type {EventListener} */ (v));
    else if (k in node && k !== 'list') node[k] = v;
    else node.setAttribute(k, String(v));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) node.appendChild(child);
    else node.appendChild(document.createTextNode(String(child)));
  }
  return node;
}

function getPriorLockedChampions(upToGame) {
  const locked = [];
  const seen = new Set();
  for (let g = 1; g < upToGame; g++) {
    const slots = state.games[g] || [];
    for (let i = 0; i < slots.length; i++) {
      const [, kind] = state.draftSequence[i];
      const champ = slots[i];
      if (kind === 'pick' && champ && !seen.has(champ.toLowerCase())) {
        seen.add(champ.toLowerCase());
        locked.push(champ);
      }
    }
  }
  return locked;
}

function getCurrentDraftParts(gameNum) {
  const slots = state.games[gameNum] || [];
  const bans = [];
  const picks = [];
  let nextIndex = slots.findIndex((x) => !x);
  for (let i = 0; i < slots.length; i++) {
    if (!slots[i]) continue;
    const [, kind] = state.draftSequence[i];
    if (kind === 'ban') bans.push(slots[i]);
    else picks.push(slots[i]);
  }
  return { bans, picks, nextIndex };
}

async function fetchBootstrap() {
  const host = window.location.hostname || '';
  const params = new URLSearchParams(window.location.search || '');
  const isStaticHost = host.endsWith('github.io') || window.location.protocol === 'file:';
  const tryLocalApi = !isStaticHost || params.get('api') === '1';

  if (tryLocalApi) {
    try {
      const res = await fetch('/api/bootstrap', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        state.mode = 'LIVE_GRID';
        state.meta = data;
        state.teams = data.teams || [];
        state.champions = data.champions || [];
        state.draftSequence = data.draftSequence || SYNTHETIC_DRAFT_SEQUENCE;
        modeBadge.className = 'pill pill-live';
        modeBadge.textContent = `● LIVE GRID DATA · ${data.totalValidGames} Pro Games · ${data.localFeedsAvailable} zstd Feeds`;

        // Default Blue = Cloud9 Kia, Red = LYON (or FlyQuest / second LCS team)
        const c9 = state.teams.find((t) => /cloud9/i.test(t.name)) || state.teams[0];
        const opp = state.teams.find((t) => t.teamId !== c9?.teamId && /lyon|flyquest|liquid/i.test(t.name)) || state.teams[1];
        state.blueTeamId = c9?.teamId || '';
        state.redTeamId = opp?.teamId || '';
        populateSelectors(data.patches || []);
        return;
      }
    } catch {
      // Fall through to zero-install synthetic sandbox mode when local API is unavailable
    }
  }

  // Graceful zero-install fallback for GitHub Pages (zero GRID redistribution!)
  state.mode = 'SYNTHETIC_DEMO';
  state.teams = Object.values(SYNTHETIC_REPORTS).map((r) => ({
    teamId: r.teamId,
    name: r.teamName,
    seriesCount: 10,
  }));
  const allChamps = new Set();
  Object.values(SYNTHETIC_REPORTS).forEach((r) => r.championPool.forEach((c) => allChamps.add(c.champion)));
  state.champions = [...allChamps].sort();
  state.blueTeamId = 'syn-nimbus';
  state.redTeamId = 'syn-apex';
  modeBadge.className = 'pill pill-demo';
  modeBadge.textContent = '★ SYNTHETIC DEMO MODE (Run Local Python Server for Full 1,741-Game GRID Feed)';
  populateSelectors(SYNTHETIC_PATCHES);
}

function populateSelectors(patches) {
  blueSelect.replaceChildren(...state.teams.map((t) =>
    el('option', { value: t.teamId, selected: t.teamId === state.blueTeamId }, `${t.name} (${t.seriesCount} series)`)
  ));
  redSelect.replaceChildren(...state.teams.map((t) =>
    el('option', { value: t.teamId, selected: t.teamId === state.redTeamId }, `${t.name} (${t.seriesCount} series)`)
  ));
  patchSelect.replaceChildren(
    el('option', { value: 'ALL', selected: state.patch === 'ALL' }, 'All Recent Patches'),
    ...patches.map((p) => el('option', { value: p, selected: state.patch === p }, `Patch ${p}`))
  );
}

let scoutRequestSeq = 0;
let recommendationRequestSeq = 0;
let simRunId = 0;
let simulationRunning = false;

const teamFilter = () => JSON.stringify([state.blueTeamId, state.redTeamId, state.patch]);
const draftContext = () => JSON.stringify([teamFilter(), state.currentGame, state.games]);

function stopSimulation() {
  simRunId += 1;
  simulationRunning = false;
  recommendationRequestSeq += 1;
}

async function readJson(response) {
  if (!response.ok) throw new Error(`Local API returned HTTP ${response.status}.`);
  return response.json();
}

async function loadScoutingPair() {
  stopSimulation();
  const request = ++scoutRequestSeq;
  const snapshot = draftContext();
  const teams = teamFilter();
  const { blueTeamId, redTeamId, patch } = state;
  state.copyMsg = '';
  state.requestError = '';
  state.blueScout = null;
  state.redScout = null;
  state.recommendation = null;
  render();
  try {
    let blue, red;
    if (state.mode === 'LIVE_GRID') {
      const query = (teamId, opponentId) => new URLSearchParams({ teamId, opponentId, patch });
      [blue, red] = await Promise.all([
        fetch(`/api/scout?${query(blueTeamId, redTeamId)}`).then(readJson),
        fetch(`/api/scout?${query(redTeamId, blueTeamId)}`).then(readJson),
      ]);
    } else {
      blue = getSyntheticScouting(blueTeamId, patch, redTeamId);
      red = getSyntheticScouting(redTeamId, patch, blueTeamId);
    }
    if (request !== scoutRequestSeq || teams !== teamFilter()) return;
    if (snapshot !== draftContext()) return loadScoutingPair();
    state.blueScout = blue;
    state.redScout = red;
    await refreshRecommendation();
  } catch (error) {
    if (request !== scoutRequestSeq || snapshot !== draftContext()) return;
    state.requestError = error.message;
  }
  if (request === scoutRequestSeq) render();
}

async function refreshRecommendation() {
  if (!state.blueScout || !state.redScout) return null;
  const request = ++recommendationRequestSeq;
  const snapshot = draftContext();
  const { currentGame, blueTeamId, redTeamId, patch } = state;
  const locked = getPriorLockedChampions(currentGame);
  const { bans, picks, nextIndex } = getCurrentDraftParts(currentGame);
  state.recommendation = null;
  state.requestError = '';
  if (nextIndex < 0) return null;
  const [actingSide, actionKind] = state.draftSequence[nextIndex];
  try {
    let recommendation;
    if (state.mode === 'LIVE_GRID') {
      recommendation = await fetch('/api/draft/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blueTeamId, redTeamId, patch,
          lockedChampions: locked, currentBans: bans, currentPicks: picks,
          actingSide, actionKind, gameNumber: currentGame,
        }),
      }).then(readJson);
    } else {
      recommendation = computeSyntheticRecommendation(
        state.blueScout, state.redScout, locked, bans, picks, actingSide, actionKind, currentGame
      );
    }
    if (request !== recommendationRequestSeq || snapshot !== draftContext()) return null;
    state.recommendation = recommendation;
    return recommendation;
  } catch (error) {
    if (request === recommendationRequestSeq && snapshot === draftContext()) state.requestError = error.message;
    return null;
  }
}

async function assignChampionToNextSlot(champion) {
  stopSimulation();
  const { nextIndex, bans, picks } = getCurrentDraftParts(state.currentGame);
  if (nextIndex < 0) return;
  const locked = getPriorLockedChampions(state.currentGame);
  const taken = new Set([...locked, ...bans, ...picks].map((c) => c.toLowerCase()));
  if (taken.has(champion.toLowerCase())) return;
  state.games[state.currentGame][nextIndex] = champion;
  state.manualSearch = '';
  await refreshRecommendation();
  render();
}

async function autoFillCurrentGame() {
  if (simulationRunning) {
    stopSimulation();
    await refreshRecommendation();
    render();
    return;
  }
  const run = ++simRunId;
  const { currentGame } = state;
  simulationRunning = true;
  render();
  try {
    for (let step = 0; step < 20; step++) {
      const { nextIndex } = getCurrentDraftParts(currentGame);
      if (nextIndex < 0) break;
      const snapshot = draftContext();
      const result = await refreshRecommendation();
      if (run !== simRunId || currentGame !== state.currentGame || snapshot !== draftContext() || !result) return;
      const { bans, picks } = getCurrentDraftParts(currentGame);
      const locked = getPriorLockedChampions(currentGame);
      const taken = new Set([...locked, ...bans, ...picks].map((c) => c.toLowerCase()));
      const candidate = result.recommendations?.[0]?.champion;
      const chosen = candidate && !taken.has(candidate.toLowerCase()) ? candidate
        : state.champions.find((champion) => !taken.has(champion.toLowerCase()));
      if (!chosen) break;
      state.games[currentGame][nextIndex] = chosen;
    }
    await refreshRecommendation();
  } finally {
    if (run === simRunId) {
      simulationRunning = false;
      render();
    }
  }
}

async function changeGame(game) {
  stopSimulation();
  state.currentGame = game;
  render();
  await refreshRecommendation();
  render();
}

async function undoLastSlot() {
  stopSimulation();
  const slots = state.games[state.currentGame];
  for (let i = slots.length - 1; i >= 0; i--) {
    if (slots[i]) {
      slots[i] = null;
      break;
    }
  }
  await refreshRecommendation();
  render();
}

async function resetCurrentGame() {
  stopSimulation();
  state.games[state.currentGame] = Array(20).fill(null);
  await refreshRecommendation();
  render();
}

function renderBar(label, val, color = '#00aeef', suffix = '%') {
  const clamped = Math.max(0, Math.min(100, Number(val) || 0));
  return el('div', { className: 'bar-row' },
    el('div', { className: 'bar-meta' },
      el('span', {}, label),
      el('strong', {}, `${val ?? '—'}${val !== null && val !== undefined ? suffix : ''}`)
    ),
    el('div', { className: 'bar-track' },
      el('div', { className: 'bar-fill', style: { width: `${clamped}%`, background: color } })
    )
  );
}

/**
 * Renders an SVG Rift Jungle River Pathing & Turret Plate Bias visual.
 */
function buildMacroRiftSvg(scout, accentColor) {
  const ns = 'http://www.w3.org/2000/svg';
  const m = scout.macroTelemetry || {};
  const topRiver = m.topRiverBiasPct ?? 50;
  const botRiver = Math.round((100 - topRiver) * 10) / 10;
  const topPlate = m.topPlateSharePct ?? 33.3;
  const botPlate = m.botPlateSharePct ?? 33.3;

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 380 210');
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '210');

  const mk = (tag, attrs, txt) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (txt !== undefined) n.textContent = String(txt);
    svg.appendChild(n);
    return n;
  };

  mk('rect', { x: 2, y: 2, width: 376, height: 206, rx: 12, fill: '#081122', stroke: '#253454' });
  // Diagonal river band
  mk('line', { x1: 60, y1: 24, x2: 320, y2: 186, stroke: '#1d4ed8', 'stroke-width': 16, 'stroke-opacity': 0.25, 'stroke-linecap': 'round' });
  // Top & Bot lane arcs
  mk('path', { d: 'M 34 176 L 34 26 L 340 26', fill: 'none', stroke: '#334155', 'stroke-width': 4 });
  mk('path', { d: 'M 40 184 L 346 184 L 346 34', fill: 'none', stroke: '#334155', 'stroke-width': 4 });

  // Top River / Grubs Node
  mk('circle', { cx: 124, cy: 66, r: 22 + Math.round(topRiver / 10), fill: accentColor, 'fill-opacity': 0.22, stroke: accentColor, 'stroke-width': 2 });
  mk('text', { x: 124, y: 63, 'text-anchor': 'middle', fill: '#f8fafc', 'font-size': 13, 'font-weight': 800 }, `${topRiver}%`);
  mk('text', { x: 124, y: 78, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 9.5 }, 'TOP RIVER');

  // Bot River / Dragon Node
  mk('circle', { cx: 256, cy: 144, r: 22 + Math.round(botRiver / 10), fill: '#f59e0b', 'fill-opacity': 0.2, stroke: '#f59e0b', 'stroke-width': 2 });
  mk('text', { x: 256, y: 141, 'text-anchor': 'middle', fill: '#f8fafc', 'font-size': 13, 'font-weight': 800 }, `${botRiver}%`);
  mk('text', { x: 256, y: 156, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 9.5 }, 'BOT RIVER');

  // Top & Bot Plate Badges
  mk('rect', { x: 184, y: 14, width: 148, height: 24, rx: 6, fill: '#162038', stroke: '#334155' });
  mk('text', { x: 258, y: 30, 'text-anchor': 'middle', fill: '#e2e8f0', 'font-size': 11, 'font-weight': 700 }, `Top Plates: ${topPlate}%`);

  mk('rect', { x: 48, y: 170, width: 148, height: 24, rx: 6, fill: '#162038', stroke: '#334155' });
  mk('text', { x: 122, y: 186, 'text-anchor': 'middle', fill: '#e2e8f0', 'font-size': 11, 'font-weight': 700 }, `Bot Plates: ${botPlate}%`);

  return svg;
}

function renderTeamMacroCard(scout, sideLabel, accentColor) {
  const t = scout.totals;
  const m = scout.macroTelemetry || {};
  const hasStream = (m.gamesAnalyzed || 0) > 0;

  return el('section', { className: 'card' },
    el('h2', {},
      el('span', {}, `${sideLabel}: ${scout.teamName}`),
      el('span', { className: 'pill pill-info' }, `${t.wins}W–${t.games - t.wins}L (${t.winRate}%)`)
    ),
    el('div', { className: 'kpi-row' },
      el('div', { className: 'kpi' }, el('div', { className: 'kpi-label' }, 'Blue Side WR'), el('div', { className: 'kpi-val', style: { color: '#60a5fa' } }, `${t.blueWinRate}%`)),
      el('div', { className: 'kpi' }, el('div', { className: 'kpi-label' }, 'Red Side WR'), el('div', { className: 'kpi-val', style: { color: '#f87171' } }, `${t.redWinRate}%`)),
      el('div', { className: 'kpi' }, el('div', { className: 'kpi-label' }, 'Unique Champs'), el('div', { className: 'kpi-val' }, String(t.uniqueChampionsPlayed))),
      el('div', { className: 'kpi' }, el('div', { className: 'kpi-label' }, 'zstd Feeds'), el('div', { className: 'kpi-val' }, `${m.gamesAnalyzed || 0}g`))
    ),
    el('h3', {}, 'Jungle River Pathing (Scuttler) & Early Plate Pressure'),
    buildMacroRiftSvg(scout, accentColor),
    el('div', { style: { marginTop: '12px' } },
      hasStream
        ? [
            renderBar(`First Blood Rate (n=${m.gamesAnalyzed} streamed games)`, m.firstBloodPct, '#38bdf8'),
            renderBar(`First Tower Rate (n=${m.gamesAnalyzed})`, m.firstTowerPct, '#10b981'),
            renderBar(`First Dragon Control (n=${m.gamesAnalyzed})`, m.firstDragonPct, '#f59e0b'),
            el('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '8px', fontSize: '12px', color: '#94a3b8' } },
              el('span', {}, `Drakes/G: ${m.dragonsPerGame}`),
              el('span', {}, `Barons/G: ${m.baronsPerGame}`),
              el('span', {}, `Voidgrubs/G: ${m.voidgrubsPerGame}`)
            ),
          ]
        : el('div', { style: { fontSize: '12.5px', color: '#94a3b8', padding: '8px 0' } },
            'No local .jsonl.zst feeds checked out for this team yet — showing full GRID meta/games.csv & rosters.csv analytics. Run `git sparse-checkout add lol/events_<id>_grid.jsonl.zst` to unlock live event telemetry.'
          )
    ),
    (m.topBansAgainstTeam?.length > 0)
      ? el('div', { style: { marginTop: '12px' } },
          el('h3', {}, `Most Target-Banned Against ${scout.teamName} (Streamed Drafts)`),
          el('div', { className: 'lock-vault' },
            ...m.topBansAgainstTeam.slice(0, 6).map(([ch, cnt]) =>
              el('span', { className: 'lock-chip' }, `${ch} (${cnt} bans)`)
            )
          )
        )
      : null
  );
}

function renderMacroTab() {
  const b = state.blueScout;
  const r = state.redScout;
  const h2h = b.headToHead;

  const container = el('div', {});
  if (h2h && h2h.games > 0) {
    container.appendChild(
      el('div', { className: 'card', style: { marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' } },
        el('div', {},
          el('strong', {}, `Head-to-Head History: ${b.teamName} vs ${r.teamName}`),
          el('div', { style: { color: '#94a3b8', fontSize: '12.5px' } },
            `${b.teamName} ${h2h.wins > h2h.games - h2h.wins ? 'leads' : h2h.wins < h2h.games - h2h.wins ? 'trails' : 'is tied'} ${h2h.wins}W–${h2h.games - h2h.wins}L across ${h2h.games} valid GRID games in current filter.`
          )
        ),
        el('span', { className: 'pill pill-info' }, `H2H WR: ${Math.round((h2h.wins * 100) / h2h.games)}% (n=${h2h.games})`)
      )
    );
  }

  container.appendChild(
    el('div', { className: 'grid-2' },
      renderTeamMacroCard(b, 'BLUE SIDE', '#3b82f6'),
      renderTeamMacroCard(r, 'RED SIDE', '#ef4444')
    )
  );

  // Fearless Game 1 -> Game 5 Win Rate & Pool Expansion comparison
  const makeCurveTable = (scout) => el('div', { className: 'card' },
    el('h2', {}, `Fearless Depth Curve (Game 1 → Game 5): ${scout.teamName}`),
    el('table', {},
      el('thead', {}, el('tr', {}, el('th', {}, 'Series Game'), el('th', {}, 'Sample (n)'), el('th', {}, 'Win Rate'), el('th', {}, 'Unique Champs'))),
      el('tbody', {},
        ...(scout.fearlessCurve || []).map((row) =>
          el('tr', {},
            el('td', { className: 'mono' }, `Game ${row.gameNumber}${row.gameNumber >= 3 ? ' (Deep Fearless)' : ''}`),
            el('td', {}, `${row.games}g`),
            el('td', {}, el('span', { className: row.winRate >= 55 ? 'pill pill-ok' : row.winRate >= 45 ? 'pill pill-warn' : 'pill pill-danger' }, `${row.winRate}%`)),
            el('td', {}, String(row.uniqueChampions))
          )
        )
      )
    )
  );

  container.appendChild(el('div', { className: 'grid-2' }, makeCurveTable(b), makeCurveTable(r)));
  return container;
}

function renderDraftTab() {
  const locked = getPriorLockedChampions(state.currentGame);
  const { bans, picks, nextIndex } = getCurrentDraftParts(state.currentGame);
  const slots = state.games[state.currentGame];
  const rec = state.recommendation || { recommendations: [], bluePinchAlerts: [], redPinchAlerts: [] };

  const nextInfo = nextIndex >= 0 ? state.draftSequence[nextIndex] : null;
  const unavailable = new Set([...locked, ...bans, ...picks].map((c) => c.toLowerCase()));

  const wrap = el('div', {});

  // Bo5 Game switcher + action controls
  wrap.appendChild(
    el('div', { className: 'game-strip' },
      ...[1, 2, 3, 4, 5].map((g) => {
        const filled = state.games[g].filter(Boolean).length;
        return el('button', {
          className: `game-pill${state.currentGame === g ? ' active' : ''}`,
          onclick: () => changeGame(g),
        }, `Game ${g}${filled > 0 ? ` (${filled}/20)` : ''}`);
      }),
      el('button', { className: 'btn-primary', onclick: autoFillCurrentGame }, simulationRunning ? 'Cancel Simulation' : '⚡ Auto-Simulate Game'),
      el('button', { className: 'btn-secondary', onclick: undoLastSlot }, '↩ Undo Slot'),
      el('button', { className: 'btn-ghost', onclick: resetCurrentGame }, 'Reset Game')
    )
  );

  // Fearless Lockout Vault + Pool Attrition banner
  const attrition = rec.poolAttrition;
  const edgeDelta = attrition ? Math.abs(attrition.blueProvenRemaining - attrition.redProvenRemaining) : 0;
  const attritionStrip = attrition
    ? el('div', { className: 'attrition-strip' },
        el('div', { className: 'attrition-metric' },
          el('span', { className: 'kpi-label' }, 'Prior Fearless Lockouts'),
          el('strong', {}, `${attrition.lockedCount} burned`)
        ),
        el('div', { className: 'attrition-metric' },
          el('span', { className: 'kpi-label blue-label' }, `${state.blueScout.teamName} Comfort Pool`),
          el('strong', {}, `${attrition.blueProvenRemaining} picks left`)
        ),
        el('div', { className: 'attrition-metric' },
          el('span', { className: 'kpi-label red-label' }, `${state.redScout.teamName} Comfort Pool`),
          el('strong', {}, `${attrition.redProvenRemaining} picks left`)
        ),
        el('span', {
          className: attrition.advantageSide === 'blue' ? 'pill pill-ok' : attrition.advantageSide === 'red' ? 'pill pill-danger' : 'pill pill-info',
        }, attrition.advantageSide === 'even'
          ? 'EVEN POOL DEPTH'
          : `${attrition.advantageSide.toUpperCase()} POOL EDGE +${edgeDelta}`
        )
      )
    : null;

  wrap.appendChild(
    el('div', { className: 'card', style: { marginBottom: '14px' } },
      el('h2', {},
        el('span', {}, `Fearless Draft Lockout Vault (Game ${state.currentGame} · ${locked.length} Champions Burned from Prior Games)`),
        nextInfo
          ? el('span', { className: 'pill pill-info' }, `ON CLOCK: ${nextInfo[0].toUpperCase()} ${nextInfo[1].toUpperCase()} (${nextInfo[2]})`)
          : el('span', { className: 'pill pill-ok' }, `GAME ${state.currentGame} DRAFT COMPLETE`)
      ),
      attritionStrip,
      locked.length === 0
        ? el('div', { style: { color: '#94a3b8', fontSize: '12.5px' } },
            'Game 1 starts with all champions unlocked. Complete or Auto-Simulate Game 1, then switch to Game 2–5 to watch cumulative Fearless lockouts pinch opponent champion pools!'
          )
        : el('div', { className: 'lock-vault' }, ...locked.map((c) => el('span', { className: 'lock-chip' }, `🔒 ${c}`)))
    )
  );

  // Side columns helper
  const renderSideCol = (side, teamName) => {
    const sideBans = [];
    const sidePicks = [];
    state.draftSequence.forEach(([s, kind, label], idx) => {
      if (s !== side) return;
      const item = el('div', { className: `draft-slot ${kind}${idx === nextIndex ? ' current' : ''}` },
        el('span', { className: 'slot-tag mono' }, label),
        el('strong', {}, slots[idx] || (idx === nextIndex ? 'Select champion…' : '—'))
      );
      if (kind === 'ban') sideBans.push(item);
      else sidePicks.push(item);
    });
    return el('div', { className: `side-col ${side}` },
      el('h2', {}, `${side.toUpperCase()}: ${teamName}`),
      el('h3', {}, 'Bans (5)'),
      el('div', { className: 'slot-list', style: { marginBottom: '12px' } }, ...sideBans),
      el('h3', {}, 'Picks (5)'),
      el('div', { className: 'slot-list' }, ...sidePicks)
    );
  };

  // Center Advisor Column
  const searchMatches = state.manualSearch.trim()
    ? state.champions.filter((c) => c.toLowerCase().includes(state.manualSearch.trim().toLowerCase()) && !unavailable.has(c.toLowerCase())).slice(0, 8)
    : [];

  const centerCol = el('div', { className: 'card' },
    el('h2', {}, nextInfo ? `Recommended ${nextInfo[1].toUpperCase()}s (${nextInfo[0].toUpperCase()})` : 'Draft Locked'),
    el('div', { style: { marginBottom: '10px' } },
      el('input', {
        type: 'text',
        style: { width: '100%' },
        placeholder: 'Search any unlocked champion to lock in…',
        value: state.manualSearch,
        oninput: (e) => { state.manualSearch = e.target.value; render(); },
      }),
      searchMatches.length > 0
        ? el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' } },
            ...searchMatches.map((c) =>
              el('button', { className: 'btn-secondary', style: { padding: '4px 9px', fontSize: '12px' }, onclick: () => assignChampionToNextSlot(c) }, `+ ${c}`)
            )
          )
        : null
    ),
    ...(rec.recommendations || []).map((r) => {
      const esc = r.pinchEscalation;
      const replies = r.opponentReplies || [];
      return el('div', { className: 'rec-card' },
        el('div', { className: 'rec-body' },
          el('div', { className: 'rec-head' },
            el('strong', {}, r.champion),
            el('span', { className: 'pill pill-info' }, `Score ${r.score}`),
            esc
              ? el('span', { className: esc.afterSeverity === 'CRITICAL' ? 'pill pill-danger' : 'pill pill-warn' },
                  esc.beforeSeverity === esc.afterSeverity
                    ? `⚡ ${esc.playerName}: ${esc.afterSeverity} (${esc.beforeRemaining}→${esc.afterRemaining} left)`
                    : `⚡ ${esc.playerName}: ${esc.beforeSeverity}→${esc.afterSeverity} (${esc.afterRemaining} left)`
                )
              : null
          ),
          el('div', { style: { fontSize: '11.5px', color: '#94a3b8', marginTop: '2px' } }, r.reason),
          replies.length > 0
            ? el('div', { className: 'reply-row' },
                el('span', { className: 'reply-label' }, 'If taken → Opp replies:'),
                ...replies.map((rep) =>
                  el('span', { className: 'reply-chip' }, `${rep.champion} (${rep.winRate}%)`)
                )
              )
            : null
        ),
        nextInfo
          ? el('button', { className: 'btn-primary', style: { padding: '5px 10px', fontSize: '12px' }, onclick: () => assignChampionToNextSlot(r.champion) },
              nextInfo[1] === 'ban' ? 'Ban' : 'Pick'
            )
          : null
      );
    }),
    el('h3', { style: { marginTop: '14px' } }, `Live Opponent Pinch Radar (${state.redScout.teamName})`),
    ...(rec.redPinchAlerts || []).map((p) =>
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', padding: '5px 0', borderBottom: '1px solid #1e293b' } },
        el('span', {}, el('strong', {}, p.playerName), ` · ${p.remainingTopPool} top left`),
        el('span', { className: p.severity === 'CRITICAL' ? 'pill pill-danger' : p.severity === 'WARN' ? 'pill pill-warn' : 'pill pill-ok' }, p.severity)
      )
    )
  );

  wrap.appendChild(
    el('div', { className: 'draft-board' },
      renderSideCol('blue', state.blueScout.teamName),
      centerCol,
      renderSideCol('red', state.redScout.teamName)
    )
  );

  return wrap;
}

function renderPoolsTab() {
  const renderRosterCard = (scout, sideLabel) => el('section', { className: 'card' },
    el('h2', {}, `${sideLabel} Roster & Fearless Pinch Risk: ${scout.teamName}`),
    el('table', {},
      el('thead', {}, el('tr', {}, el('th', {}, 'Player'), el('th', {}, 'Games / WR'), el('th', {}, 'Unique / Top-3%'), el('th', {}, 'Pinch Risk'), el('th', {}, 'Signature Picks'))),
      el('tbody', {},
        ...(scout.roster || []).map((p) =>
          el('tr', {},
            el('td', {}, el('strong', {}, p.playerName)),
            el('td', {}, `${p.games}g · ${p.winRate}%`),
            el('td', {}, `${p.uniqueChampions} ch · ${p.top3ConcentrationPct}%`),
            el('td', {}, el('span', { className: p.fearlessPinchRisk === 'HIGH' ? 'pill pill-danger' : p.fearlessPinchRisk === 'MEDIUM' ? 'pill pill-warn' : 'pill pill-ok' }, p.fearlessPinchRisk)),
            el('td', { style: { fontSize: '11.5px', color: '#cbd5e1' } },
              (p.topChampions || []).slice(0, 4).map((c) => `${c.champion} (${c.games}g, ${c.winRate}%)`).join(' · ')
            )
          )
        )
      )
    )
  );

  return el('div', {},
    renderRosterCard(state.redScout, 'OPPONENT TARGETS'),
    el('div', { style: { height: '16px' } }),
    renderRosterCard(state.blueScout, 'OUR ROSTER DEPTH')
  );
}

function buildPrepBriefMarkdown() {
  const b = state.blueScout;
  const r = state.redScout;
  const rm = r.macroTelemetry || {};
  const bm = b.macroTelemetry || {};
  const topTargetBans = (r.championPool || []).slice(0, 5)
    .map((c) => `- **${c.champion}** (${c.primaryPlayer}): ${c.games} games, ${c.winRate}% WR${c.isFlex ? ' [FLEX]' : ''}`)
    .join('\n');
  const highPinch = (r.roster || []).filter((p) => p.fearlessPinchRisk === 'HIGH')
    .map((p) => `- **${p.playerName}** — ${p.uniqueChampions} unique champs, top-3 concentration ${p.top3ConcentrationPct}% (${p.topChampions.slice(0, 3).map((c) => c.champion).join(', ')})`)
    .join('\n') || '- No narrow-pool players flagged in current filter.';

  const fearlessSummary = [1, 2, 3, 4, 5]
    .map((g) => {
      const picks = state.games[g]
        .map((ch, idx) => (ch && state.draftSequence[idx][1] === 'pick' ? `${state.draftSequence[idx][2]}:${ch}` : null))
        .filter(Boolean);
      return picks.length ? `- **Game ${g} Picks:** ${picks.join(', ')}` : null;
    })
    .filter(Boolean)
    .join('\n') || '- (No simulated games locked yet — use Tab 2 to run a Bo5 Fearless Draft simulation.)';

  const liveRec = state.recommendation;
  const counterSection = liveRec?.recommendations?.length
    ? [
        '',
        '## 5. Live Pinch Escalation & Opponent Counter-Response Outlook',
        liveRec.poolAttrition
          ? `- **Bo5 Pool Attrition (Game ${liveRec.gameNumber}):** ${liveRec.poolAttrition.lockedCount} prior lockouts · Blue ${liveRec.poolAttrition.blueProvenRemaining} vs Red ${liveRec.poolAttrition.redProvenRemaining} comfort picks remaining (${liveRec.poolAttrition.advantageSide.toUpperCase()} edge).`
          : '',
        ...liveRec.recommendations.slice(0, 3).map((item) => {
          const esc = item.pinchEscalation
            ? (item.pinchEscalation.beforeSeverity === item.pinchEscalation.afterSeverity
                ? ` | Pinch Escalation: ${item.pinchEscalation.playerName} ${item.pinchEscalation.afterSeverity} (${item.pinchEscalation.beforeRemaining}->${item.pinchEscalation.afterRemaining} left)`
                : ` | Pinch Escalation: ${item.pinchEscalation.playerName} ${item.pinchEscalation.beforeSeverity}->${item.pinchEscalation.afterSeverity} (${item.pinchEscalation.afterRemaining} left)`)
            : '';
          const reps = item.opponentReplies?.length
            ? ` | Expected Opp Replies: ${item.opponentReplies.map((rep) => `${rep.champion} (${rep.winRate}%)`).join(', ')}`
            : '';
          return `- **${item.champion}** (Score ${item.score})${esc}${reps}`;
        }),
      ].filter(Boolean)
    : [];

  return [
    `# Pre-Match Coaching Brief: ${b.teamName} (Blue) vs ${r.teamName} (Red)`,
    `- **Data Mode:** ${state.mode} · **Patch Filter:** ${state.patch}`,
    `- **${b.teamName}:** ${b.totals.wins}W–${b.totals.games - b.totals.wins}L (${b.totals.winRate}% WR | Blue ${b.totals.blueWinRate}% / Red ${b.totals.redWinRate}%)`,
    `- **${r.teamName}:** ${r.totals.wins}W–${r.totals.games - r.totals.wins}L (${r.totals.winRate}% WR | Blue ${r.totals.blueWinRate}% / Red ${r.totals.redWinRate}%)`,
    '',
    '## 1. Opponent Early Macro & Jungle Pathing Tendencies',
    rm.gamesAnalyzed
      ? `- ${state.mode === 'LIVE_GRID' ? 'Streamed GRID Telemetry' : 'Synthetic patch telemetry'} (n=${rm.gamesAnalyzed} games): First Blood ${rm.firstBloodPct}%, First Tower ${rm.firstTowerPct}%, First Dragon ${rm.firstDragonPct}%.\n- River Scuttler Bias: **${rm.topRiverBiasPct}% Top River** vs **${(100 - rm.topRiverBiasPct).toFixed(1)}% Bot River**.\n- Early Turret Plate Focus: Top ${rm.topPlateSharePct}% / Bot ${rm.botPlateSharePct}%.`
      : `- Full GRID metadata indexed (${r.totals.games} games). Check out opponent .jsonl.zst feeds locally for per-minute scuttler/plate streams.`,
    bm.gamesAnalyzed
      ? `- Our Baseline (${b.teamName}, n=${bm.gamesAnalyzed}g): First Blood ${bm.firstBloodPct}%, First Tower ${bm.firstTowerPct}%, Top River Bias ${bm.topRiverBiasPct}%.`
      : '',
    '',
    '## 2. Priority Phase-1 Target Bans vs Opponent',
    topTargetBans,
    '',
    '## 3. Fearless Bo5 Pinch Targets (Game 3–5 Exploitation)',
    highPinch,
    '',
    '## 4. Simulated Bo5 Fearless Series Plan',
    fearlessSummary,
    ...counterSection,
  ].filter(Boolean).join('\n');
}

function renderBriefTab() {
  const md = buildPrepBriefMarkdown();
  return el('section', { className: 'card' },
    el('h2', {},
      el('span', {}, 'Exportable Pre-Match Coach Prep Brief (Markdown)'),
      el('div', { style: { display: 'flex', gap: '8px' } },
        el('button', {
          className: 'btn-primary',
          onclick: async () => {
            await navigator.clipboard.writeText(md);
            state.copyMsg = 'Copied Prep Brief to clipboard!';
            render();
          },
        }, 'Copy Markdown'),
        el('button', {
          className: 'btn-secondary',
          onclick: () => {
            const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `draftpulse-brief-${state.blueScout.teamName.replace(/\s+/g, '-')}-vs-${state.redScout.teamName.replace(/\s+/g, '-')}.md`;
            a.click();
            URL.revokeObjectURL(url);
          },
        }, 'Download .md')
      )
    ),
    state.copyMsg ? el('div', { className: 'pill pill-ok', style: { marginBottom: '10px' } }, state.copyMsg) : null,
    el('textarea', { className: 'brief-box', readOnly: true, value: md })
  );
}

function render() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
  });

  if (!state.blueScout || !state.redScout) {
    root.replaceChildren(el('div', { className: 'card', role: 'status' }, state.requestError || 'Loading scouting datasets…'));
    return;
  }

  let view;
  if (state.activeTab === 'macro') view = renderMacroTab();
  else if (state.activeTab === 'draft') view = renderDraftTab();
  else if (state.activeTab === 'pools') view = renderPoolsTab();
  else view = renderBriefTab();

  const notice = state.requestError ? el('p', { className: 'card', role: 'status' }, state.requestError) : null;
  root.replaceChildren(...(notice ? [notice, view] : [view]));
}

// Event bindings
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeTab = btn.dataset.tab;
    state.copyMsg = '';
    render();
  });
});

blueSelect.addEventListener('change', (e) => {
  state.blueTeamId = e.target.value;
  void loadScoutingPair();
});
redSelect.addEventListener('change', (e) => {
  state.redTeamId = e.target.value;
  void loadScoutingPair();
});
patchSelect.addEventListener('change', (e) => {
  state.patch = e.target.value;
  void loadScoutingPair();
});

(async () => {
  await fetchBootstrap();
  await loadScoutingPair();
})();
