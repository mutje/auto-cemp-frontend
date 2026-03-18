import {
  Box,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  IconButton,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { DataGrid } from '@mui/x-data-grid';
import { useEffect, useState } from 'react';
import { fetchSeasonData, fetchActiveBlock, getTotalSeasons, getSeasonBlocks } from './airtableClient';

function buildSeasonColumns(blocks) {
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
  ];

  for (const b of blocks) {
    cols.push({
      field: `block_${b}`,
      headerName: `Blok ${b}`,
      width: 90,
      sortable: false,
      valueGetter: (value, row) => row.blockPoints?.[b] ?? '-',
    });
  }

  cols.push({ field: 'totalPoints', headerName: 'Celkem bodů', width: 130 });
  return cols;
}

export default function SeasonRankings() {
  const [tables, setTables] = useState({ A: [], B: [], C: [], D: [] });
  const [season, setSeason] = useState(null);
  const [totalSeasons, setTotalSeasons] = useState(1);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(true);

  useEffect(() => {
    setSettingsLoading(true);
    fetchActiveBlock().then(activeBlock => {
      const total = getTotalSeasons(activeBlock);
      setTotalSeasons(total);
      setSeason(total);
      setSettingsLoading(false);
    });
  }, []);

  useEffect(() => {
    if (season == null) return;
    setBlocks(getSeasonBlocks(season));
    setLoading(true);
    fetchSeasonData(season)
      .then(setTables)
      .finally(() => setLoading(false));
  }, [season]);

  if (settingsLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  const columns = buildSeasonColumns(blocks);

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <IconButton
          aria-label="Previous season"
          onClick={() => setSeason(s => Math.max(1, s - 1))}
          disabled={season <= 1}
        >
          <ArrowBackIcon />
        </IconButton>
        <FormControl sx={{ minWidth: 180 }}>
          <InputLabel id="season-select-label">Sezóna</InputLabel>
          <Select
            labelId="season-select-label"
            value={season}
            label="Sezóna"
            onChange={e => setSeason(e.target.value)}
          >
            {Array.from({ length: totalSeasons }, (_, i) => i + 1).map(s => (
              <MenuItem key={s} value={s}>
                Sezóna {s}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <IconButton
          aria-label="Next season"
          onClick={() => setSeason(s => Math.min(totalSeasons, s + 1))}
          disabled={season >= totalSeasons}
        >
          <ArrowForwardIcon />
        </IconButton>
      </Box>
      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
        Bloky: {blocks.join(', ')}
      </Typography>
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        Object.entries(tables).map(([league, rows]) =>
          rows.length > 0 ? (
            <Box key={league} sx={{ mt: 4 }}>
              <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 1 }}>
                Liga {league}
              </Typography>
              <DataGrid
                rows={rows}
                columns={columns}
                autoHeight
                disableColumnMenu
                sortingOrder={['asc', 'desc']}
                density="comfortable"
                hideFooter
                initialState={{
                  sorting: {
                    sortModel: [{ field: 'Rank', sort: 'asc' }],
                  },
                }}
              />
            </Box>
          ) : null
        )
      )}
    </Box>
  );
}
