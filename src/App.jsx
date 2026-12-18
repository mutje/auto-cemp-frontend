import { ThemeProvider, CssBaseline, Box, Tabs, Tab, Typography, CircularProgress, Alert } from '@mui/material';
import { useEffect, useState } from 'react';
import theme from './theme';
import CempTable from './CempTable';
import SeasonRankings from './SeasonRankings';
import YearRankings from './YearRankings';
import { fetchActiveBlock, fetchBlockYears, buildYears } from './airtableClient';

export default function App() {
  const [years, setYears] = useState(null);
  const [year, setYear] = useState(null);
  const [view, setView] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchActiveBlock()
      .then(fetchBlockYears)
      .then(blockYears => {
        const list = buildYears(blockYears);
        setYears(list);
        setYear(list[list.length - 1]?.year ?? null);
      })
      .catch(err => setError(err.message ?? String(err)));
  }, []);

  const current = years?.find(y => y.year === year);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ backgroundColor: 'background.default', minHeight: '100vh', p: { xs: 2, md: 4 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap', mb: 1 }}>
          <Typography variant="h4" component="h1">ČeMP</Typography>
          {years && (
            <Tabs
              value={year}
              onChange={(_, v) => setYear(v)}
              variant="scrollable"
              scrollButtons="auto"
              aria-label="Ročník"
            >
              {years.map(y => <Tab key={y.year} value={y.year} label={`Ročník ${y.year}`} />)}
            </Tabs>
          )}
        </Box>

        {error && <Alert severity="error" sx={{ my: 2 }}>Nepodařilo se načíst data: {error}</Alert>}

        {!years && !error && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}><CircularProgress /></Box>
        )}

        {current && (
          <>
            <Tabs value={view} onChange={(_, v) => setView(v)} sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}>
              <Tab label="Bloky" />
              <Tab label="Sezónní pořadí" />
              <Tab label="Celý ročník" />
            </Tabs>
            {/* key={year} resets each view's selection when the year changes */}
            {view === 0 && <CempTable key={year} blocks={current.blocks} />}
            {view === 1 && <SeasonRankings key={year} seasons={current.seasons} />}
            {view === 2 && <YearRankings key={year} year={year} blocks={current.blocks} />}
          </>
        )}
      </Box>
    </ThemeProvider>
  );
}
