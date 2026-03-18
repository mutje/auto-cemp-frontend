import axios from 'axios';

const BASE_ID = 'appC3KNm40EOCfmzH';
const TABLE_NAME = 'Attempts';
const TOKEN = 'patgYBSjKpvQw75Uo.591b01a207989bd42d8869202a3b2237ef9e845e34d69e5588f01ec83ad6f5c7';

const airtable = axios.create({
  baseURL: `https://api.airtable.com/v0/${BASE_ID}`,
  headers: {
    Authorization: `Bearer ${TOKEN}`,
  },
});

export async function fetchActiveBlock() {
  const res = await airtable.get(`/Settings`, {
    params: {
      filterByFormula: `{key} = 'active_overall_block'`,
      maxRecords: 1,
    },
  });
  const record = res.data.records[0];
  return record?.fields?.Value ?? 1;
}

// Season → block mapping:
// Season 1: blocks 1-4 (4 weeks, 4 one-week blocks)
// Season 2: blocks 5-8 (4 weeks, 4 one-week blocks)
// Season N (N >= 3): 3 blocks of 2 weeks each
export function getSeasonBlocks(season) {
  if (season === 1) return [1, 2, 3, 4];
  if (season === 2) return [5, 6, 7, 8];
  const startBlock = 9 + (season - 3) * 3;
  return [startBlock, startBlock + 1, startBlock + 2];
}

export function getTotalSeasons(activeBlock) {
  if (activeBlock <= 4) return 1;
  if (activeBlock <= 8) return 2;
  return 2 + Math.ceil((activeBlock - 8) / 3);
}

export async function fetchSeasonData(season) {
  const blocks = getSeasonBlocks(season);

  // Fetch rankings and attempts for all blocks in the season in parallel
  const [rankingResponses, attemptsResponses] = await Promise.all([
    Promise.all(
      blocks.map(b =>
        airtable.get(`/Rankings`, {
          params: { filterByFormula: `{Block} = ${b}`, maxRecords: 200 },
        })
      )
    ),
    Promise.all(
      blocks.map(b =>
        airtable.get(`/Attempts`, {
          params: { filterByFormula: `{OverallBlock} = ${b}`, maxRecords: 200 },
        })
      )
    ),
  ]);

  // Build competitorId → full name map from attempts
  const nameById = new Map();
  for (const res of attemptsResponses) {
    for (const r of res.data.records) {
      const f = r.fields;
      if (f.CompetitorId && f.CompetitorFullName) {
        nameById.set(f.CompetitorId, f.CompetitorFullName);
      }
    }
  }

  // Aggregate points per competitor across all blocks in the season
  const pointsByCompetitor = new Map();

  for (let i = 0; i < blocks.length; i++) {
    const blockNum = blocks[i];
    for (const r of rankingResponses[i].data.records) {
      const f = r.fields;
      if (!f.Competitor) continue;
      if (!pointsByCompetitor.has(f.Competitor)) {
        pointsByCompetitor.set(f.Competitor, {
          league: f.League ?? '',
          blockPoints: {},
        });
      }
      pointsByCompetitor.get(f.Competitor).blockPoints[blockNum] = f.Points ?? 0;
    }
  }

  // Group by league, sum points, rank within league
  const leagueGroups = { A: [], B: [], C: [], D: [] };

  for (const [competitorId, data] of pointsByCompetitor.entries()) {
    if (!leagueGroups[data.league]) continue;
    const totalPoints = Object.values(data.blockPoints).reduce((a, b) => a + b, 0);
    leagueGroups[data.league].push({
      id: competitorId,
      CompetitorFullName: nameById.get(competitorId) ?? competitorId,
      totalPoints,
      blockPoints: data.blockPoints,
      blocks,
    });
  }

  // Sort by totalPoints desc and assign ranks
  for (const league of Object.keys(leagueGroups)) {
    leagueGroups[league].sort((a, b) => b.totalPoints - a.totalPoints);
    leagueGroups[league].forEach((row, idx) => {
      row.Rank = idx + 1;
    });
  }

  return leagueGroups;
}

export async function fetchCempData(overallBlock = 3) {
  const leagueColors = { A: '#ff9900', B: '#ffff00', C: '#00ff00', D: '#00ffff' };

  // Fetch rankings
  const rankingsRes = await airtable.get(`/Rankings`, {
    params: {
      filterByFormula: `{Block} = ${overallBlock}`,
      maxRecords: 200,
    },
  });

  const summaryByKey = new Map();
  for (const r of rankingsRes.data.records) {
    const f = r.fields;
    const key = `${f.Competitor}||${f.Block}`;
    summaryByKey.set(key, {
      Rank: f.Position ?? '',
      Points: f.Points ?? '',
      League: f.League ?? '',
    });
  }

  // Fetch attempts
  const attemptsRes = await airtable.get(`/Attempts`, {
    params: {
      filterByFormula: `{OverallBlock} = ${overallBlock}`,
      maxRecords: 200,
    },
  });

  const grouped = new Map();
  for (const r of attemptsRes.data.records) {
    const f = r.fields;
    const key = `${f.CompetitorId}||${f.OverallBlock}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(f);
  }

  console.log(grouped)

  const leagueGroups = { A: [], B: [], C: [], D: [] };

  for (const [key, attempts] of grouped.entries()) {
    const sorted = attempts.sort((a, b) => (a.Id ?? 0) - (b.Id ?? 0));
    const summary = summaryByKey.get(key);

    if (!summary || !sorted[0]) continue;

    const row = {
      id: key,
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

    if (leagueGroups[row.League]) {
      leagueGroups[row.League].push(row);
    }
  }

  console.log('Final leagueGroups:', leagueGroups);

  return leagueGroups;
}
