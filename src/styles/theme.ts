import { createTheme } from '@mui/material/styles';

/**
 * Colours MUI's palette has no place for. They are CSS variables, set for
 * light and dark in App.css, so that they also work inside SVG.
 */
export const board = {
  light: 'var(--square-light)',
  dark: 'var(--square-dark)',
  lastMove: 'var(--square-last)',
  selected: 'var(--square-selected)',
  check: 'var(--square-check)',
  ink: 'var(--square-ink)',
  good: 'var(--arrow-good)',
  bad: 'var(--arrow-bad)',
  hint: 'var(--arrow-hint)',
};

const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#c03a0a', dark: '#9c2e07', contrastText: '#fff' },
        secondary: { main: '#c03a0a', dark: '#9c2e07', contrastText: '#fff' },
        success: { main: '#14713f' },
        error: { main: '#b3261e' },
        background: { default: '#f5f5f6', paper: '#fff' },
        text: { primary: '#1a1a1e', secondary: '#5e5e67' },
        divider: '#dcdce0',
        action: { hover: '#ebebee', selected: '#e1e1e6' },
      },
    },
    dark: {
      palette: {
        primary: { main: '#ff8352', dark: '#ff9a72', contrastText: '#231008' },
        secondary: {
          main: '#ff8352',
          dark: '#ff9a72',
          contrastText: '#231008',
        },
        success: { main: '#63cf95', contrastText: '#0b1f14' },
        error: { main: '#ff8a80', contrastText: '#2b0906' },
        background: { default: '#17171a', paper: '#232327' },
        text: { primary: '#f1f1f3', secondary: '#a5a5ae' },
        divider: '#37373d',
        action: { hover: '#2a2a2f', selected: '#35353b' },
      },
    },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: '"Schibsted Grotesk", system-ui, sans-serif',
    h4: { fontWeight: 800, fontSize: '2rem', lineHeight: 1.1 },
    h5: { fontWeight: 800, fontSize: '1.5rem', lineHeight: 1.15 },
    h6: { fontWeight: 700, fontSize: '1.1rem' },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiLinearProgress: {
      styleOverrides: { root: { height: 6, borderRadius: 3 } },
    },
  },
});

export default theme;
