import {
  Box,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  IconButton
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { DataGrid } from '@mui/x-data-grid';
import { useEffect, useState } from 'react';
import { fetchCempData, getSeasonForBlock } from './airtableClient';

const leagueColors = {
  A: '#ff9900',
  B: '#ffff00',
  C: '#00ff00',
  D: '#00ffff',
};

function formatTimeCemp(input) {
    const [h, m, s] = input.split(':');
    const [sec, ms = "0"] = s.split('.');
    const totalMinutes = parseInt(h, 10) * 60 + parseInt(m, 10);
    const totalSeconds = parseInt(sec, 10);
    const formattedMinutes = totalMinutes.toString();
    const formattedSeconds = totalSeconds.toString().padStart(2, '0');

    if (totalMinutes < 10) {
      // display only hundreths
      const msNum = parseInt(ms.padEnd(3, '0'), 10);
      const truncatedMs = Math.floor(msNum / 10).toString().padStart(2, '0');

      return `${formattedMinutes}:${formattedSeconds}.${truncatedMs}`;
    } else {
      return `${formattedMinutes}:${formattedSeconds}`;
    }
}

function formatMbldResult(result)
{
    if (!result)
    {
      return "DNS"
    }  

    if (result["Attempted"] === 0)
    {
      return "DNF"
    }

    return (result["Solved"] ?? 0)
        + "/" + result["Attempted"]
        + " " + formatTimeCemp(result["Time"]);
}

const columns = [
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
  { field: 'CompetitorFullName', headerName: 'Soutěžící', flex: 2, minWidth: 200},
  { field: 'attempt1', headerName: 'Pokus 1', flex: 1, minWidth: 150, sortable: false, renderCell: params => formatMbldResult(params.value) },
  { field: 'attempt2', headerName: 'Pokus 2', flex: 1, minWidth: 150, sortable: false, renderCell: params => formatMbldResult(params.value)  },
  { field: 'attempt3', headerName: 'Pokus 3', flex: 1, minWidth: 150, sortable: false, renderCell: params => formatMbldResult(params.value)  },
  { field: 'attempt4', headerName: 'Pokus 4', flex: 1, minWidth: 150, sortable: false, renderCell: params => formatMbldResult(params.value)  },
  { field: 'Points', headerName: 'Bodů', width: 100 },
];

export default function CempTable({ blocks }) {
  const [tables, setTables] = useState({ A: [], B: [], C: [], D: [] });
  const [block, setBlock] = useState(blocks[blocks.length - 1] ?? null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (block == null) return;
    setLoading(true);
    fetchCempData(block)
      .then(setTables)
      .finally(() => setLoading(false));
  }, [block]);

  const index = blocks.indexOf(block);
  const handlePrevBlock = () => setBlock(blocks[Math.max(0, index - 1)]);
  const handleNextBlock = () => setBlock(blocks[Math.min(blocks.length - 1, index + 1)]);

  if (blocks.length === 0) {
    return <Typography>V tomto ročníku zatím nejsou žádné bloky.</Typography>;
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <IconButton
          aria-label="Previous block"
          onClick={handlePrevBlock}
          disabled={index <= 0}
        >
          <ArrowBackIcon />
        </IconButton>
        <FormControl sx={{ minWidth: 220 }}>
          <InputLabel id="block-select-label">Blok</InputLabel>
          <Select
            labelId="block-select-label"
            value={block}
            label="Blok"
            onChange={e => setBlock(e.target.value)}
          >
            {blocks.map(b => (
              <MenuItem key={b} value={b}>
                ČeMP {b} (sezóna {getSeasonForBlock(b)})
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <IconButton
          aria-label="Next block"
          onClick={handleNextBlock}
          disabled={index >= blocks.length - 1}
        >
          <ArrowForwardIcon />
        </IconButton>
      </Box>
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
