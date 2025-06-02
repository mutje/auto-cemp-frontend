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
