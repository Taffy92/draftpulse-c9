/**
 * 100% Synthetic / Illustrative Sandbox Fixture for Zero-Install GitHub Pages Demo.
 * Contains ZERO proprietary GRID match data — strictly complies with Cloud9 x JetBrains
 * Hackathon data licensing (no GRID redistribution). When run locally with
 * `python backend/server.py`, DraftPulse C9 switches automatically to LIVE_GRID mode.
 */

export const SYNTHETIC_DRAFT_SEQUENCE = [
  ['blue', 'ban', 'BB1'], ['red', 'ban', 'RB1'],
  ['blue', 'ban', 'BB2'], ['red', 'ban', 'RB2'],
  ['blue', 'ban', 'BB3'], ['red', 'ban', 'RB3'],
  ['blue', 'pick', 'B1'],
  ['red', 'pick', 'R1'], ['red', 'pick', 'R2'],
  ['blue', 'pick', 'B2'], ['blue', 'pick', 'B3'],
  ['red', 'pick', 'R3'],
  ['red', 'ban', 'RB4'], ['blue', 'ban', 'BB4'],
  ['red', 'ban', 'RB5'], ['blue', 'ban', 'BB5'],
  ['red', 'pick', 'R4'],
  ['blue', 'pick', 'B4'], ['blue', 'pick', 'B5'],
  ['red', 'pick', 'R5'],
];

function makeTeam(id, name, winRate, blueWR, redWR, topRiverBias, topPlate, botPlate, fb, ft, fd, roster) {
  const championPool = [];
  for (const p of roster) {
    for (const c of p.topChampions) {
      championPool.push({
        champion: c.champion,
        games: c.games,
        wins: c.wins,
        winRate: c.winRate,
        pickRate: Math.round((c.games / 24) * 1000) / 10,
        game1Picks: Math.max(1, Math.floor(c.games / 2)),
        lateFearlessPicks: c.games >= 3 ? 2 : 1,
        primaryPlayer: p.playerName,
        isFlex: ['Jayce', 'Rumble', 'Aurora', 'Tristana', 'Poppy'].includes(c.champion),
        blueGames: Math.ceil(c.games / 2),
        redGames: Math.floor(c.games / 2),
      });
    }
  }
  championPool.sort((a, b) => b.games - a.games || b.winRate - a.winRate);
  return {
    teamId: id,
    teamName: name,
    events: ['Synthetic Pro Sandbox League 2026'],
    patchFilter: 'ALL',
    totals: {
      games: 24,
      wins: Math.round((24 * winRate) / 100),
      winRate,
      blueGames: 12,
      blueWinRate: blueWR,
      redGames: 12,
      redWinRate: redWR,
      uniqueChampionsPlayed: championPool.length,
    },
    headToHead: { games: 5, wins: winRate > 55 ? 3 : 2, opponentName: 'Opponent' },
    fearlessCurve: [
      { gameNumber: 1, games: 8, wins: Math.round(8 * (winRate / 100)), winRate, uniqueChampions: 22 },
      { gameNumber: 2, games: 8, wins: Math.round(8 * ((winRate - 4) / 100)), winRate: Math.max(30, winRate - 4), uniqueChampions: 25 },
      { gameNumber: 3, games: 5, wins: Math.round(5 * ((winRate - 8) / 100)), winRate: Math.max(25, winRate - 8), uniqueChampions: 20 },
      { gameNumber: 4, games: 3, wins: winRate > 55 ? 2 : 1, winRate: winRate > 55 ? 66.7 : 33.3, uniqueChampions: 14 },
    ],
    patchHistory: [
      { patch: '16.18', games: 10, wins: Math.round(10 * (winRate / 100)) },
      { patch: '16.16', games: 8, wins: Math.round(8 * ((winRate - 3) / 100)) },
      { patch: '16.14', games: 6, wins: Math.round(6 * ((winRate + 2) / 100)) },
    ],
    roster,
    championPool,
    macroTelemetry: {
      feedsAnalyzed: 6,
      gamesAnalyzed: 18,
      firstBloodPct: fb,
      firstTowerPct: ft,
      firstDragonPct: fd,
      dragonsPerGame: fd > 55 ? 2.8 : 2.1,
      baronsPerGame: winRate > 55 ? 0.95 : 0.62,
      voidgrubsPerGame: topRiverBias > 55 ? 3.9 : 2.4,
      topRiverBiasPct: topRiverBias,
      topPlateSharePct: topPlate,
      botPlateSharePct: botPlate,
      scuttlerTop: topRiverBias > 55 ? 24 : 14,
      scuttlerBot: topRiverBias > 55 ? 14 : 23,
      platesTop: Math.round(topPlate),
      platesMid: 18,
      platesBot: Math.round(botPlate),
      topBansByTeam: [['Azir', 6], ['Vi', 5], ['Rumble', 4], ['Kalista', 4]],
      topBansAgainstTeam: [[championPool[0].champion, 7], [championPool[1].champion, 5], [championPool[2].champion, 4]],
      analyzedSeries: [],
    },
  };
}

const BASE_SYNTHETIC_REPORTS = {
  'syn-nimbus': makeTeam('syn-nimbus', 'Nimbus Nine (Synthetic)', 66.7, 75.0, 58.3, 62.5, 44.0, 34.0, 61.1, 66.7, 55.6, [
    { playerId: 'p1', playerName: 'Aegis (Top)', games: 24, wins: 16, winRate: 66.7, uniqueChampions: 7, provenChampions: 5, top3ConcentrationPct: 50, fearlessPinchRisk: 'LOW', topChampions: [{ champion: "K'Sante", games: 6, wins: 5, winRate: 83.3 }, { champion: 'Rumble', games: 5, wins: 4, winRate: 80.0 }, { champion: 'Jayce', games: 4, wins: 3, winRate: 75.0 }, { champion: 'Gnar', games: 3, wins: 2, winRate: 66.7 }, { champion: 'Renekton', games: 3, wins: 2, winRate: 66.7 }] },
    { playerId: 'p2', playerName: 'Vortex (Jgl)', games: 24, wins: 16, winRate: 66.7, uniqueChampions: 6, provenChampions: 5, top3ConcentrationPct: 54, fearlessPinchRisk: 'MEDIUM', topChampions: [{ champion: 'Vi', games: 6, wins: 5, winRate: 83.3 }, { champion: 'Sejuani', games: 5, wins: 3, winRate: 60.0 }, { champion: 'Maokai', games: 4, wins: 3, winRate: 75.0 }, { champion: 'Viego', games: 4, wins: 3, winRate: 75.0 }, { champion: 'Xin Zhao', games: 3, wins: 2, winRate: 66.7 }] },
    { playerId: 'p3', playerName: 'Cipher (Mid)', games: 24, wins: 16, winRate: 66.7, uniqueChampions: 7, provenChampions: 5, top3ConcentrationPct: 48, fearlessPinchRisk: 'LOW', topChampions: [{ champion: 'Azir', games: 5, wins: 4, winRate: 80.0 }, { champion: 'Orianna', games: 5, wins: 4, winRate: 80.0 }, { champion: 'Aurora', games: 4, wins: 3, winRate: 75.0 }, { champion: 'Ahri', games: 4, wins: 2, winRate: 50.0 }, { champion: 'Taliyah', games: 3, wins: 2, winRate: 66.7 }] },
    { playerId: 'p4', playerName: 'Pulse (Bot)', games: 24, wins: 16, winRate: 66.7, uniqueChampions: 6, provenChampions: 4, top3ConcentrationPct: 56, fearlessPinchRisk: 'MEDIUM', topChampions: [{ champion: 'Ezreal', games: 6, wins: 4, winRate: 66.7 }, { champion: 'KaiSa', games: 5, wins: 4, winRate: 80.0 }, { champion: 'Varus', games: 4, wins: 3, winRate: 75.0 }, { champion: 'Corki', games: 4, wins: 3, winRate: 75.0 }, { champion: 'Jhin', games: 3, wins: 2, winRate: 66.7 }] },
    { playerId: 'p5', playerName: 'Warden (Sup)', games: 24, wins: 16, winRate: 66.7, uniqueChampions: 6, provenChampions: 5, top3ConcentrationPct: 50, fearlessPinchRisk: 'LOW', topChampions: [{ champion: 'Rell', games: 6, wins: 4, winRate: 66.7 }, { champion: 'Nautilus', games: 5, wins: 4, winRate: 80.0 }, { champion: 'Poppy', games: 4, wins: 3, winRate: 75.0 }, { champion: 'Alistar', games: 4, wins: 3, winRate: 75.0 }, { champion: 'Rakan', games: 3, wins: 2, winRate: 66.7 }] },
  ]),
  'syn-apex': makeTeam('syn-apex', 'Apex Vanguard (Synthetic)', 54.2, 58.3, 50.0, 38.4, 29.0, 48.0, 44.4, 50.0, 66.7, [
    { playerId: 'a1', playerName: 'Kael (Top)', games: 24, wins: 13, winRate: 54.2, uniqueChampions: 5, provenChampions: 3, top3ConcentrationPct: 68, fearlessPinchRisk: 'HIGH', topChampions: [{ champion: 'Ambessa', games: 7, wins: 5, winRate: 71.4 }, { champion: 'Gnar', games: 6, wins: 4, winRate: 66.7 }, { champion: 'Jax', games: 4, wins: 2, winRate: 50.0 }, { champion: 'Ornn', games: 2, wins: 1, winRate: 50.0 }] },
    { playerId: 'a2', playerName: 'Rift (Jgl)', games: 24, wins: 13, winRate: 54.2, uniqueChampions: 6, provenChampions: 4, top3ConcentrationPct: 58, fearlessPinchRisk: 'HIGH', topChampions: [{ champion: 'Skarner', games: 7, wins: 5, winRate: 71.4 }, { champion: 'Nocturne', games: 5, wins: 3, winRate: 60.0 }, { champion: 'Wukong', games: 4, wins: 2, winRate: 50.0 }, { champion: 'Poppy', games: 3, wins: 2, winRate: 66.7 }] },
    { playerId: 'a3', playerName: 'Sol (Mid)', games: 24, wins: 13, winRate: 54.2, uniqueChampions: 5, provenChampions: 3, top3ConcentrationPct: 71, fearlessPinchRisk: 'HIGH', topChampions: [{ champion: 'Syndra', games: 7, wins: 5, winRate: 71.4 }, { champion: 'Tristana', games: 6, wins: 4, winRate: 66.7 }, { champion: 'Sylas', games: 4, wins: 2, winRate: 50.0 }, { champion: 'Yone', games: 2, wins: 1, winRate: 50.0 }] },
    { playerId: 'a4', playerName: 'Nova (Bot)', games: 24, wins: 13, winRate: 54.2, uniqueChampions: 6, provenChampions: 5, top3ConcentrationPct: 52, fearlessPinchRisk: 'MEDIUM', topChampions: [{ champion: 'Kalista', games: 6, wins: 5, winRate: 83.3 }, { champion: 'Xayah', games: 5, wins: 3, winRate: 60.0 }, { champion: 'Lucian', games: 4, wins: 2, winRate: 50.0 }, { champion: 'Zeri', games: 4, wins: 2, winRate: 50.0 }] },
    { playerId: 'a5', playerName: 'Loom (Sup)', games: 24, wins: 13, winRate: 54.2, uniqueChampions: 6, provenChampions: 4, top3ConcentrationPct: 55, fearlessPinchRisk: 'MEDIUM', topChampions: [{ champion: 'Renata Glasc', games: 6, wins: 4, winRate: 66.7 }, { champion: 'Leona', games: 5, wins: 3, winRate: 60.0 }, { champion: 'Braum', games: 4, wins: 3, winRate: 75.0 }, { champion: 'Nami', games: 4, wins: 2, winRate: 50.0 }] },
  ]),
};

export const SYNTHETIC_PATCHES = ["16.18", "16.16", "16.14"];
// Each patch is a separate fictional sample. All counts are independent of the GRID data.
const PATCH_SAMPLES = {
  "16.18": {
    "syn-nimbus": { blue: [6, 5], red: [4, 2], river: 70, topPlate: 52, botPlate: 28, early: [70, 70, 60], preference: 0, h2h: [2, 2] },
    "syn-apex": { blue: [5, 2], red: [4, 2], river: 36, topPlate: 26, botPlate: 54, early: [44, 44, 67], preference: 0, h2h: [2, 0] },
  },
  "16.16": {
    "syn-nimbus": { blue: [4, 2], red: [4, 2], river: 48, topPlate: 37, botPlate: 40, early: [50, 50, 50], preference: 1, h2h: [2, 1] },
    "syn-apex": { blue: [5, 3], red: [3, 2], river: 58, topPlate: 45, botPlate: 33, early: [63, 63, 50], preference: 1, h2h: [2, 1] },
  },
  "16.14": {
    "syn-nimbus": { blue: [3, 2], red: [3, 3], river: 57, topPlate: 43, botPlate: 35, early: [67, 67, 50], preference: 2, h2h: [1, 1] },
    "syn-apex": { blue: [3, 1], red: [4, 2], river: 29, topPlate: 21, botPlate: 60, early: [29, 43, 71], preference: 2, h2h: [1, 0] },
  },
};
const winsPct = (wins, games) => games ? Math.round(wins * 1000 / games) / 10 : 0;
const add = values => values.reduce((sum, value) => sum + value, 0);
const gamesIn = sample => sample.blue[0] + sample.red[0];
const winsIn = sample => sample.blue[1] + sample.red[1];

export function getSyntheticScouting(teamId, patch = "ALL", opponentId = "") {
  const base = BASE_SYNTHETIC_REPORTS[teamId];
  if (!base) return null;
  const versions = SYNTHETIC_PATCHES.includes(patch) ? [patch] : SYNTHETIC_PATCHES;
  const samples = versions.map(version => PATCH_SAMPLES[version][teamId]);
  const games = add(samples.map(gamesIn));
  const wins = add(samples.map(winsIn));
  const blueGames = add(samples.map(sample => sample.blue[0]));
  const redGames = games - blueGames;
  const weighted = fn => Math.round(add(samples.map(sample => fn(sample) * gamesIn(sample))) * 10 / games) / 10;
  const roster = base.roster.map(player => {
    const pool = new Map();
    for (const sample of samples) {
      const champions = player.topChampions.map(item => item.champion);
      const priorities = [...champions.slice(sample.preference), ...champions.slice(0, sample.preference)];
      const rotation = [0, 0, 1, 0, 2, 1, 3, 0, 4, 2];
      for (let i = 0; i < gamesIn(sample); i++) {
        const champion = priorities[rotation[i % rotation.length] % priorities.length];
        const record = pool.get(champion) || { champion, games: 0, wins: 0 };
        record.games++;
        if ((i + sample.preference) % gamesIn(sample) < winsIn(sample)) record.wins++;
        pool.set(champion, record);
      }
    }
    const topChampions = [...pool.values()].map(item => ({ ...item, winRate: winsPct(item.wins, item.games) }))
      .sort((a, b) => b.games - a.games || b.winRate - a.winRate || a.champion.localeCompare(b.champion));
    const concentration = winsPct(add(topChampions.slice(0, 3).map(item => item.games)), games);
    return {
      ...player, games, wins, winRate: winsPct(wins, games), topChampions,
      uniqueChampions: topChampions.length, provenChampions: topChampions.filter(item => item.games >= 2).length,
      top3ConcentrationPct: concentration, fearlessPinchRisk: concentration >= 90 ? 'HIGH' : concentration >= 75 ? 'MEDIUM' : 'LOW',
    };
  });
  const report = makeTeam(teamId, base.teamName, winsPct(wins, games),
    winsPct(add(samples.map(s => s.blue[1])), blueGames), winsPct(add(samples.map(s => s.red[1])), redGames),
    weighted(s => s.river), weighted(s => s.topPlate), weighted(s => s.botPlate),
    ...[0,1,2].map(i => weighted(s => s.early[i])), roster);
  report.patchFilter = versions.length === 1 ? versions[0] : "ALL";
  Object.assign(report.totals, { games, wins, blueGames, redGames });
  for (const champion of report.championPool) champion.pickRate = winsPct(champion.games, games);
  report.patchHistory = versions.map((version, i) => ({ patch: version, games: gamesIn(samples[i]), wins: winsIn(samples[i]) }));
  report.headToHead = opponentId && teamId !== opponentId && BASE_SYNTHETIC_REPORTS[opponentId]
    ? { games: add(samples.map(s => s.h2h[0])), wins: add(samples.map(s => s.h2h[1])),
      opponentName: BASE_SYNTHETIC_REPORTS[opponentId].teamName } : null;
  const curveCounts = [Math.ceil(games * 0.36), Math.floor(games * 0.3), Math.floor(games * 0.2)];
  curveCounts.push(games - add(curveCounts));
  report.fearlessCurve = curveCounts.map((count, index) => {
    const won = Math.round(count * wins / games);
    return { gameNumber: index + 1, games: count, wins: won, winRate: winsPct(won, count),
      uniqueChampions: Math.min(count * 5, report.championPool.length) };
  });
  report.macroTelemetry.gamesAnalyzed = games;
  report.macroTelemetry.feedsAnalyzed = versions.length;
  return report;
}

export const SYNTHETIC_REPORTS = Object.fromEntries(Object.keys(BASE_SYNTHETIC_REPORTS)
  .map(teamId => [teamId, getSyntheticScouting(teamId)]));

export function computeSyntheticRecommendation(blueScout, redScout, locked, bans, picks, actingSide, actionKind, gameNumber) {
  const unavailable = new Set([...locked, ...bans, ...picks].map((c) => c.toLowerCase()));
  const ally = actingSide === 'blue' ? blueScout : redScout;
  const enemy = actingSide === 'blue' ? redScout : blueScout;
  const enemySide = actingSide === 'blue' ? 'red' : 'blue';
  const severityOf = (count) => (count <= 2 ? 'CRITICAL' : count <= 4 ? 'WARN' : 'HEALTHY');
  const severityRank = { HEALTHY: 0, WARN: 1, CRITICAL: 2 };

  const pinches = (scout) => (scout.roster || []).slice(0, 5).map((pl) => {
    const rem = (pl.topChampions || []).filter((c) => !unavailable.has(c.champion.toLowerCase()));
    const burned = (pl.topChampions || []).filter((c) => unavailable.has(c.champion.toLowerCase())).map((c) => c.champion);
    return {
      playerName: pl.playerName,
      remainingTopPool: rem.length,
      burnedFavorites: burned,
      bestRemaining: rem.slice(0, 3).map((c) => c.champion),
      severity: severityOf(rem.length),
    };
  });

  const computePinchEscalation = (champName) => {
    const low = champName.toLowerCase();
    let best = null;
    let bestRank = -1;
    let bestAfter = Infinity;
    for (const pl of (enemy.roster || []).slice(0, 5)) {
      const tops = pl.topChampions || [];
      if (!tops.some((c) => c.champion.toLowerCase() === low)) continue;
      const beforeRem = tops.filter((c) => !unavailable.has(c.champion.toLowerCase())).length;
      const afterRem = Math.max(0, beforeRem - 1);
      const beforeSev = severityOf(beforeRem);
      const afterSev = severityOf(afterRem);
      const escalates = severityRank[afterSev] > severityRank[beforeSev] || (beforeSev === 'CRITICAL' && afterRem < beforeRem);
      if (!escalates) continue;
      const rank = severityRank[afterSev];
      if (rank > bestRank || (rank === bestRank && afterRem < bestAfter)) {
        bestRank = rank;
        bestAfter = afterRem;
        best = {
          playerName: pl.playerName,
          beforeSeverity: beforeSev,
          afterSeverity: afterSev,
          beforeRemaining: beforeRem,
          afterRemaining: afterRem,
        };
      }
    }
    return best;
  };

  const computeOpponentReplies = (champName) => {
    const nextBlocked = new Set([...unavailable, champName.toLowerCase()]);
    return (enemy.championPool || [])
      .filter((c) => !nextBlocked.has(c.champion.toLowerCase()))
      .map((c) => {
        const sideGames = enemySide === 'blue' ? (c.blueGames || 0) : (c.redGames || 0);
        const flexBonus = c.isFlex ? 9 : 0;
        const fearlessBonus = gameNumber >= 3 && (c.lateFearlessPicks || 0) > 0 ? 8 : 0;
        const score = Math.round((c.games * 2.4 + (c.winRate - 45) * 0.65 + sideGames * 1.1 + flexBonus + fearlessBonus) * 10) / 10;
        return { champion: c.champion, primaryPlayer: c.primaryPlayer, winRate: c.winRate, score, games: c.games };
      })
      .sort((a, b) => b.score - a.score || b.games - a.games || a.champion.localeCompare(b.champion))
      .slice(0, 2)
      .map(({ champion, primaryPlayer, winRate }) => ({ champion, primaryPlayer, winRate }));
  };

  const enemyPinches = pinches(enemy);
  const allyPinches = pinches(ally);
  const eMap = Object.fromEntries(enemyPinches.map((p) => [p.playerName, p]));
  const src = actionKind === 'ban' ? enemy : ally;

  const recs = (src.championPool || [])
    .filter((c) => !unavailable.has(c.champion.toLowerCase()))
    .map((c) => {
      const pInfo = eMap[c.primaryPlayer];
      const pinchBonus = actionKind === 'ban' && pInfo && pInfo.remainingTopPool <= 4 ? 18 : 0;
      const flexBonus = c.isFlex ? 9 : 0;
      const score = Math.round((c.games * 2.5 + (c.winRate - 45) * 0.6 + pinchBonus + flexBonus) * 10) / 10;
      const parts = [`${src.teamName} ${c.games}g (${c.winRate}% WR, ${c.primaryPlayer})`];
      if (c.isFlex) parts.push('Flex threat');
      if (pinchBonus > 0) parts.push(`Pinches ${c.primaryPlayer} (${pInfo.remainingTopPool} left)`);
      return {
        champion: c.champion,
        score,
        primaryPlayer: c.primaryPlayer,
        sampleSize: c.games,
        winRate: c.winRate,
        reason: parts.join(' · '),
        pinchEscalation: computePinchEscalation(c.champion),
        opponentReplies: computeOpponentReplies(c.champion),
      };
    })
    .sort((a, b) => b.score - a.score || b.sampleSize - a.sampleSize || a.champion.localeCompare(b.champion))
    .slice(0, 6);

  const bluePinchAlerts = actingSide === 'blue' ? allyPinches : enemyPinches;
  const redPinchAlerts = actingSide === 'blue' ? enemyPinches : allyPinches;
  const blueProvenRemaining = bluePinchAlerts.reduce((sum, p) => sum + p.remainingTopPool, 0);
  const redProvenRemaining = redPinchAlerts.reduce((sum, p) => sum + p.remainingTopPool, 0);
  const advantageSide = blueProvenRemaining > redProvenRemaining ? 'blue' : redProvenRemaining > blueProvenRemaining ? 'red' : 'even';

  return {
    actingSide,
    actionKind,
    gameNumber,
    lockedCount: locked.length,
    recommendations: recs,
    bluePinchAlerts,
    redPinchAlerts,
    poolAttrition: {
      lockedCount: locked.length,
      blueProvenRemaining,
      redProvenRemaining,
      advantageSide,
    },
  };
}
