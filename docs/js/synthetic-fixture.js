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

export const SYNTHETIC_REPORTS = {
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

export function computeSyntheticRecommendation(blueScout, redScout, locked, bans, picks, actingSide, actionKind, gameNumber) {
  const unavailable = new Set([...locked, ...bans, ...picks].map((c) => c.toLowerCase()));
  const ally = actingSide === 'blue' ? blueScout : redScout;
  const enemy = actingSide === 'blue' ? redScout : blueScout;

  const pinches = (scout) => (scout.roster || []).slice(0, 5).map((pl) => {
    const rem = (pl.topChampions || []).filter((c) => !unavailable.has(c.champion.toLowerCase()));
    const burned = (pl.topChampions || []).filter((c) => unavailable.has(c.champion.toLowerCase())).map((c) => c.champion);
    return {
      playerName: pl.playerName,
      remainingTopPool: rem.length,
      burnedFavorites: burned,
      bestRemaining: rem.slice(0, 3).map((c) => c.champion),
      severity: rem.length <= 2 ? 'CRITICAL' : rem.length <= 4 ? 'WARN' : 'HEALTHY',
    };
  });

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
      return { champion: c.champion, score, primaryPlayer: c.primaryPlayer, sampleSize: c.games, winRate: c.winRate, reason: parts.join(' · ') };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  return {
    actingSide,
    actionKind,
    gameNumber,
    lockedCount: locked.length,
    recommendations: recs,
    bluePinchAlerts: actingSide === 'blue' ? allyPinches : enemyPinches,
    redPinchAlerts: actingSide === 'blue' ? enemyPinches : allyPinches,
  };
}
