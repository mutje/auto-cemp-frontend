import { ThemeProvider, CssBaseline, Box } from '@mui/material';
import theme from './theme';
import CempTable from './CempTable';

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ backgroundColor: 'background.default', minHeight: '100vh', p: 4 }}>
        <CempTable />
      </Box>
    </ThemeProvider>
  );
}
