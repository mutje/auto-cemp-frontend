import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    primary: { main: '#1976d2' },
    secondary: { main: '#f50057' },
    background: { default: '#f5f5f5' },
  },
  typography: {
    fontFamily: ['Inter', 'sans-serif'].join(','),
    h1: { fontFamily: 'Montserrat' },
    h2: { fontFamily: 'Montserrat' },
    h3: { fontFamily: 'Montserrat' },
    h4: { fontFamily: 'Montserrat' },
    h5: { fontFamily: 'Montserrat' },
    h6: { fontFamily: 'Montserrat' },
  },
});

export default theme;
