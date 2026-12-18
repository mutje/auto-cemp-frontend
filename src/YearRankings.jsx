import { Box, Typography, CircularProgress, Alert } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { useEffect, useState } from 'react';
import { fetchYearData, getSeasonForBlock } from './airtableClient';

function buildYearColumns(seasons) {
  const cols = [
    {
      field: 'Rank',
      headerName: 'Pořadí',
      width: 90,
      renderCell: (params) => {
        const value = params.value;
        if (value === 1) return '1 🥇';
        if (value === 2) return '2 🥈';
        if (value === 3) return '3 🥉';
        return value;
      },
    },
    { field: 'CompetitorFullName', headerName: 'Soutěžící', flex: 2, minWidth: 200 },
    { field: 'League', headerName: 'Liga', width: 70 },
  ];

  for (const s of seasons) {
    cols.push({
      field: `season_${s}`,
      headerName: `Sezóna ${s}`,
      width: 100,
      valueGetter: (value, row) => row.seasonPoints?.[s] ?? '-',
    });
  }

  cols.push({ field: 'blocksPlayed', headerName: 'Bloků', width: 80 });
  cols.push({ field: 'totalPoints', headerName: 'Celkem bodů', width: 130 });
  return cols;
}

export default function YearRankings({ year, blocks }) {
  // seasons actually touched by this year's blocks (a season may cross New Year)
  const seasons = [...new Set(blocks.map(getSeasonForBlock))];
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    fetchYearData(blocks)
      .then(setRows)
      .catch(err => setError(err.message ?? String(err)))
      .finally(() => setLoading(false));
  }, [blocks]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) return <Alert severity="error">Nepodařilo se načíst ročník: {error}</Alert>;

  return (
    <Box>
      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
        Součet bodů ze všech bloků ročníku {year} (bloky {blocks[0]}–{blocks[blocks.length - 1]}).
        Liga je podle posledního odehraného bloku.
      </Typography>
      {rows.length === 0 ? (
        <Typography>Pro tento ročník zatím nejsou žádné výsledky.</Typography>
      ) : (
        <DataGrid
          rows={rows}
          columns={buildYearColumns(seasons)}
          autoHeight
          disableColumnMenu
          sortingOrder={['asc', 'desc']}
          density="comfortable"
          hideFooter
          initialState={{ sorting: { sortModel: [{ field: 'Rank', sort: 'asc' }] } }}
        />
      )}
    </Box>
  );
}
