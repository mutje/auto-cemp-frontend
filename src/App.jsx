import { ThemeProvider, CssBaseline, Box, Tabs, Tab } from '@mui/material';
import { useState } from 'react';
import theme from './theme';
import CempTable from './CempTable';
import SeasonRankings from './SeasonRankings';

export default function App() {
  const [tab, setTab] = useState(0);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ backgroundColor: 'background.default', minHeight: '100vh', p: 4 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
          <Tab label="Bloky" />
          <Tab label="Sezónní pořadí" />
        </Tabs>
        {tab === 0 && <CempTable />}
        {tab === 1 && <SeasonRankings />}
      </Box>
    </ThemeProvider>
  );
}
