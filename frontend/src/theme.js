import { createTheme } from "@mui/material/styles";

export const brand = {
  navy: "#0d1b4c",
  blue: "#2f6fed",
  green: "#3cb878",
  orange: "#f5821f",
  red: "#e53935",
  amber: "#f5a623",
  bg: "#f4f6fb",
};

const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: brand.blue, dark: brand.navy },
    secondary: { main: brand.green },
    warning: { main: brand.amber },
    error: { main: brand.red },
    success: { main: brand.green },
    background: { default: brand.bg, paper: "#ffffff" },
  },
  typography: {
    fontFamily: '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    h1: { fontWeight: 700 },
    h2: { fontWeight: 700 },
    h3: { fontWeight: 700 },
    h4: { fontWeight: 700 },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: { scrollBehavior: "smooth" },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: "none" },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: { textTransform: "none", fontWeight: 600, borderRadius: 8 },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: { backgroundColor: brand.navy },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: "0 2px 10px rgba(13, 27, 76, 0.08)",
        },
      },
    },
  },
});

export default theme;
