import axios from 'axios';

// All Airtable calls go through our own proxy, which adds the token server-side:
//  - locally: Vite dev-server proxy (see vite.config.js, token in .env.local)
//  - in production: Cloudflare Pages Function (functions/api/airtable/[[path]].js)
const airtable = axios.create({ baseURL: '/api/airtable' });

export const LEAGUES = ['A', 'B', 'C', 'D'];

function emptyLeagueGroups() {
  return Object.fromEntries(LEAGUES.map(l => [l, []]));
}

// Airtable returns at most 100 records per request; follow `offset` to get all of them.
async function fetchAll(table, params = {}) {
  const records = [];
  let offset;
  do {
    const res = await airtable.get(`/${table}`, { params: { ...params, offset } });
    records.push(...res.data.records);
    offset = res.data.offset;
  } while (offset);
  return records;
}

function orFormula(field, values) {
  if (values.length === 0) return 'FALSE()';
  if (values.length === 1) return `{${field}} = ${values[0]}`;
  return `OR(${values.map(v => `{${field}} = ${v}`).join(', ')})`;
}

export async function fetchActiveBlock() {
  const res = await airtable.get(`/Settings`, {
    params: {
      filterByFormula: `{key} = 'active_overall_block'`,
      maxRecords: 1,
    },
  });
  const record = res.data.records[0];
  return Number(record?.fields?.Value ?? 1);
}

// ---------- Seasons (must match autocemp/cemp_tools/cemp_season.py) ----------
// Season 1: blocks 1-4, Season 2: blocks 5-8 (4 one-week blocks each)
// Season N (N >= 3): 3 blocks of 2 weeks each
export function getSeasonBlocks(season) {
  if (season === 1) return [1, 2, 3, 4];
  if (season === 2) return [5, 6, 7, 8];
  const startBlock = 9 + (season - 3) * 3;
  return [startBlock, startBlock + 1, startBlock + 2];
}

export function getSeasonForBlock(block) {
  if (block <= 8) return Math.floor((block - 1) / 4) + 1;
  return Math.floor((block - 9) / 3) + 3;
}

// ---------- Years (ročníky) ----------
// A block belongs to the calendar year in which its first record was created in Airtable.
// Blocks with no data yet (e.g. the active block before anyone submitted) count as the current year.
export async function fetchBlockYears(activeBlock) {
  const firstCreated = new Map();
  const note = (block, createdTime) => {
    const b = Number(block);
    if (!b || !createdTime) return;
    const prev = firstCreated.get(b);
    if (!prev || createdTime < prev) firstCreated.set(b, createdTime);
  };

  const rankings = await fetchAll('Rankings', { 'fields[]': 'Block', pageSize: 100 });
  for (const r of rankings) note(r.fields.Block, r.createdTime);

  // Blocks without rankings yet (typically the active one) – look at their attempts.
  const missing = [];
  for (let b = 1; b <= activeBlock; b++) if (!firstCreated.has(b)) missing.push(b);
  if (missing.length > 0) {
    const attempts = await fetchAll('Attempts', {
      'fields[]': 'OverallBlock',
      filterByFormula: orFormula('OverallBlock', missing),
      pageSize: 100,
    });
    for (const r of attempts) note(r.fields.OverallBlock, r.createdTime);
  }

  const currentYear = new Date().getFullYear();
  const blockYears = new Map();
  for (let b = 1; b <= activeBlock; b++) {
    const created = firstCreated.get(b);
    blockYears.set(b, created ? new Date(created).getFullYear() : currentYear);
  }
  return blockYears;
}

// Turns block → year map into a sorted list of years with their blocks and seasons.
// A season belongs to the year of its first block (so a season spanning New Year isn't split).
export function buildYears(blockYears) {
  const byYear = new Map();
  const ensure = y => {
    if (!byYear.has(y)) byYear.set(y, { year: y, blocks: [], seasons: [] });
    return byYear.get(y);
  };

  for (const [block, year] of [...blockYears.entries()].sort((a, b) => a[0] - b[0])) {
    ensure(year).blocks.push(block);
  }

  const seenSeasons = new Set();
  for (const [block, year] of [...blockYears.entries()].sort((a, b) => a[0] - b[0])) {
    const season = getSeasonForBlock(block);
    if (seenSeasons.has(season)) continue;
    seenSeasons.add(season);
    ensure(year).seasons.push(season);
  }

  return [...byYear.values()].sort((a, b) => a.year - b.year);
}

// ---------- Data for views ----------
async function fetchRankingsForBlocks(blocks) {
  return fetchAll('Rankings', { filterByFormula: orFormula('Block', blocks), pageSize: 100 });
}

async function fetchAttemptsForBlocks(blocks, fields) {
  const params = { filterByFormula: orFormula('OverallBlock', blocks), pageSize: 100 };
  if (fields) params['fields[]'] = fields;
  return fetchAll('Attempts', params);
}

async function fetchNames(blocks) {
  const attempts = await fetchAttemptsForBlocks(blocks, ['CompetitorId', 'CompetitorFullName']);
  const nameById = new Map();
  for (const r of attempts) {
    const f = r.fields;
    if (f.CompetitorId && f.CompetitorFullName) nameById.set(f.CompetitorId, f.CompetitorFullName);
  }
  return nameById;
}

export async function fetchSeasonData(season) {
  const blocks = getSeasonBlocks(season);
  const [rankings, nameById] = await Promise.all([fetchRankingsForBlocks(blocks), fetchNames(blocks)]);

  const pointsByCompetitor = new Map();
  for (const r of rankings) {
    const f = r.fields;
    if (!f.Competitor) continue;
    if (!pointsByCompetitor.has(f.Competitor)) {
      pointsByCompetitor.set(f.Competitor, { league: f.League ?? '', blockPoints: {} });
    }
    pointsByCompetitor.get(f.Competitor).blockPoints[f.Block] = f.Points ?? 0;
  }

  const leagueGroups = emptyLeagueGroups();
  for (const [competitorId, data] of pointsByCompetitor.entries()) {
    if (!leagueGroups[data.league]) continue;
    const totalPoints = Object.values(data.blockPoints).reduce((a, b) => a + b, 0);
    leagueGroups[data.league].push({
      id: competitorId,
      CompetitorFullName: nameById.get(competitorId) ?? competitorId,
      totalPoints,
      blockPoints: data.blockPoints,
    });
  }

  for (const league of LEAGUES) {
    leagueGroups[league].sort((a, b) => b.totalPoints - a.totalPoints);
    leagueGroups[league].forEach((row, idx) => { row.Rank = idx + 1; });
  }

  return leagueGroups;
}

// Year summary: one table over all competitors, points summed over all blocks of the year,
// with a per-season breakdown. League shown is the one from the competitor's latest block.
export async function fetchYearData(blocks) {
  const [rankings, nameById] = await Promise.all([fetchRankingsForBlocks(blocks), fetchNames(blocks)]);

  const byCompetitor = new Map();
  for (const r of rankings) {
    const f = r.fields;
    if (!f.Competitor) continue;
    if (!byCompetitor.has(f.Competitor)) {
      byCompetitor.set(f.Competitor, { seasonPoints: {}, totalPoints: 0, blocksPlayed: 0, lastBlock: 0, league: '' });
    }
    const c = byCompetitor.get(f.Competitor);
    const points = f.Points ?? 0;
    const season = getSeasonForBlock(f.Block);
    c.seasonPoints[season] = (c.seasonPoints[season] ?? 0) + points;
    c.totalPoints += points;
    c.blocksPlayed += 1;
    if (f.Block > c.lastBlock) {
      c.lastBlock = f.Block;
      c.league = f.League ?? '';
    }
  }

  const rows = [...byCompetitor.entries()].map(([id, c]) => ({
    id,
    CompetitorFullName: nameById.get(id) ?? id,
    League: c.league,
    seasonPoints: c.seasonPoints,
    blocksPlayed: c.blocksPlayed,
    totalPoints: c.totalPoints,
  }));

  rows.sort((a, b) => b.totalPoints - a.totalPoints);
  rows.forEach((row, idx) => { row.Rank = idx + 1; });
  return rows;
}

export async function fetchCempData(overallBlock) {
  const [rankings, attempts] = await Promise.all([
    fetchRankingsForBlocks([overallBlock]),
    fetchAttemptsForBlocks([overallBlock]),
  ]);

  const summaryByCompetitor = new Map();
  for (const r of rankings) {
    const f = r.fields;
    summaryByCompetitor.set(f.Competitor, {
      Rank: f.Position ?? '',
      Points: f.Points ?? '',
      League: f.League ?? '',
    });
  }

  const grouped = new Map();
  for (const r of attempts) {
    const f = r.fields;
    if (!grouped.has(f.CompetitorId)) grouped.set(f.CompetitorId, []);
    grouped.get(f.CompetitorId).push(f);
  }

  const leagueGroups = emptyLeagueGroups();
  for (const [competitorId, list] of grouped.entries()) {
    const sorted = list.sort((a, b) => (a.Id ?? 0) - (b.Id ?? 0));
    const summary = summaryByCompetitor.get(competitorId);
    if (!summary || !sorted[0]) continue;

    const row = {
      id: `${competitorId}||${overallBlock}`,
      CompetitorFullName: sorted[0].CompetitorFullName ?? '(neznámý)',
      Rank: summary.Rank,
      Points: summary.Points,
      League: summary.League,
      attempt1: sorted[0] ?? null,
      attempt2: sorted[1] ?? null,
      attempt3: sorted[2] ?? null,
      attempt4: sorted[3] ?? null,
      OverallBlock: overallBlock,
    };

    if (leagueGroups[row.League]) leagueGroups[row.League].push(row);
  }

  return leagueGroups;
}
