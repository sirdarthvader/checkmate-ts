import { createTheme } from '@mui/material/styles';

/** Colours used on and around the board, where MUI's palette doesn't reach. */
export const board = {
  light: '#f3f1ea',
  dark: '#93a1ec',
  field: '#2f40cf',
  lastMove: 'rgba(255, 211, 107, 0.75)',
  good: '#0b7a55',
  bad: '#d93a1c',
  hint: '#121742',
};

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: board.field },
    secondary: { main: '#ff6a4d', contrastText: '#23060a' },
    success: { main: board.good },
    error: { main: board.bad },
    text: { primary: '#121742', secondary: '#565d8c' },
    divider: '#d5d9f2',
  },
  shape: { borderRadius: 6 },
  typography: {
    fontFamily: '"Schibsted Grotesk", system-ui, sans-serif',
    h4: { fontWeight: 800, fontSize: '1.9rem', lineHeight: 1.1 },
    h5: { fontWeight: 800, fontSize: '1.45rem', lineHeight: 1.15 },
    h6: { fontWeight: 800, fontSize: '1.1rem' },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
  },
});

export default theme;
