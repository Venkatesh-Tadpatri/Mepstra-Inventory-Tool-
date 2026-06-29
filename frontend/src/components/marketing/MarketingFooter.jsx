import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import EmailIcon from "@mui/icons-material/Email";
import Divider from "@mui/material/Divider";

import Logo from "../../assets/Logo";
import { brand } from "../../theme";

const QUICK_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "Inventory", href: "#feature-inventory" },
  { label: "BOM Check", href: "#feature-bom" },
  { label: "Dashboard Preview", href: "#dashboard-preview" },
];

export default function MarketingFooter() {
  return (
    <Box sx={{ bgcolor: brand.navy, color: "rgba(255,255,255,0.85)", pt: 6, pb: 3 }}>
      <Container maxWidth="lg">
        <Grid container spacing={4}>
          <Grid item xs={12} md={5}>
            <Logo size="small" tagline backdrop={false} />
            <Typography variant="body2" sx={{ mt: 2, opacity: 0.8, maxWidth: 360 }}>
              Inventory & BOM management built for panel manufacturers — track stock, verify BOMs,
              and keep every project supplied from one place.
            </Typography>
          </Grid>

          <Grid item xs={6} md={3.5}>
            <Typography variant="subtitle2" fontWeight={700} mb={1.5}>
              Quick Links
            </Typography>
            <Stack spacing={1}>
              {QUICK_LINKS.map((link) => (
                <Link key={link.label} href={link.href} underline="hover" color="inherit" sx={{ opacity: 0.85, fontSize: 14 }}>
                  {link.label}
                </Link>
              ))}
            </Stack>
          </Grid>

          <Grid item xs={6} md={3.5}>
            <Typography variant="subtitle2" fontWeight={700} mb={1.5}>
              Contact
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <EmailIcon fontSize="small" />
              <Typography variant="body2" sx={{ opacity: 0.85 }}>
                sales@mepstra.com
              </Typography>
            </Stack>
          </Grid>
        </Grid>

        <Divider sx={{ borderColor: "rgba(255,255,255,0.15)", my: 3 }} />

        <Typography variant="caption" sx={{ opacity: 0.6, display: "block", textAlign: "center" }}>
          &copy; {new Date().getFullYear()} Mepstra. All rights reserved.
        </Typography>
      </Container>
    </Box>
  );
}
