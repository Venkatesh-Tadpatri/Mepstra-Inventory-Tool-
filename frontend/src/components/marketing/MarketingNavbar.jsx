import { Link as RouterLink } from "react-router-dom";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Link from "@mui/material/Link";
import useMediaQuery from "@mui/material/useMediaQuery";

import Logo from "../../assets/Logo";
import { useAuth } from "../../context/AuthContext";
import { brand } from "../../theme";

const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "Reports", href: "#dashboard-preview" },
];

export default function MarketingNavbar() {
  const { user } = useAuth();
  const showLinks = useMediaQuery("(min-width:960px)");

  return (
    <AppBar position="sticky" elevation={2} sx={{ bgcolor: brand.navy }}>
      <Toolbar sx={{ display: "flex", justifyContent: "space-between", py: 0.75 }}>
        <Logo size="medium" tagline backdrop={false} />

        {showLinks && (
          <Stack direction="row" spacing={3} alignItems="center">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                underline="none"
                sx={{
                  position: "relative",
                  color: "rgba(255,255,255,0.85)",
                  fontWeight: 600,
                  fontSize: 14,
                  pb: 0.5,
                  transition: "color 0.2s ease",
                  "&:hover": { color: "#fff" },
                  "&::after": {
                    content: '""',
                    position: "absolute",
                    left: 0,
                    bottom: 0,
                    width: 0,
                    height: "2px",
                    bgcolor: brand.orange,
                    transition: "width 0.25s ease",
                  },
                  "&:hover::after": { width: "100%" },
                }}
              >
                {link.label}
              </Link>
            ))}
          </Stack>
        )}

        <Stack direction="row" spacing={1.5}>
          <Button
            component={RouterLink}
            to="/login"
            variant="outlined"
            sx={{ color: "#fff", borderColor: "rgba(255,255,255,0.5)", "&:hover": { borderColor: "#fff" } }}
          >
            Login
          </Button>
          <Button component={RouterLink} to={user ? "/" : "/login"} variant="contained" color="warning">
            {user ? "Go to Dashboard" : "Get Started"}
          </Button>
        </Stack>
      </Toolbar>
    </AppBar>
  );
}
