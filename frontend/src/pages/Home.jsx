import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Avatar from "@mui/material/Avatar";
import Stack from "@mui/material/Stack";
import Fade from "@mui/material/Fade";
import Grow from "@mui/material/Grow";
import LoginIcon from "@mui/icons-material/Login";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import GroupsIcon from "@mui/icons-material/Groups";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import Inventory from "@mui/icons-material/Inventory";
import PaidIcon from "@mui/icons-material/Paid";
import FactoryIcon from "@mui/icons-material/Factory";
import PrecisionManufacturingIcon from "@mui/icons-material/PrecisionManufacturing";
import BoltIcon from "@mui/icons-material/Bolt";
import EngineeringIcon from "@mui/icons-material/Engineering";
import SolarPowerIcon from "@mui/icons-material/SolarPower";
import EvStationIcon from "@mui/icons-material/EvStation";
import DescriptionIcon from "@mui/icons-material/Description";
import StorageIcon from "@mui/icons-material/Storage";
import SecurityIcon from "@mui/icons-material/Security";

import MarketingNavbar from "../components/marketing/MarketingNavbar";
import ScrollReveal from "../components/common/ScrollReveal";
import FeatureCards from "../components/marketing/FeatureCards";
import DashboardPreview from "../components/marketing/DashboardPreview";
import MarketingFooter from "../components/marketing/MarketingFooter";
import heroDashboardImg from "../assets/images/hero-dashboard.png";
import { useAuth } from "../context/AuthContext";
import { brand } from "../theme";

// Illustrative example figures (same sample shown in the dashboard preview),
// not a claim of actual customer usage.
const ACHIEVEMENT_TILES = [
];

const KEY_BENEFITS = [
  { icon: <Inventory2Icon />, title: "Reduce Material Shortages", desc: "Prevent project delays with real-time alerts", color: brand.blue },
  { icon: <FactCheckIcon />, title: "Faster BOM Verification", desc: "Instant stock availability check & shortage detection", color: brand.green },
  { icon: <ShoppingCartIcon />, title: "Better Procurement Planning", desc: "Auto purchase recommendations on shortage", color: brand.orange },
  { icon: <PaidIcon />, title: "Accurate Inventory Valuation", desc: "Real-time stock value & reporting", color: brand.navy },
  { icon: <AccountTreeIcon />, title: "Project-wise Stock Control", desc: "Track allocation & consumption accurately", color: brand.amber },
  { icon: <GroupsIcon />, title: "Role-Based & Reliable", desc: "Super Admin controlled user access for every team", color: brand.red },
];

const INDUSTRIES = [
  { icon: <FactoryIcon />, label: "Electrical Panel Manufacturing" },
  { icon: <PrecisionManufacturingIcon />, label: "Industrial Automation" },
  { icon: <BoltIcon />, label: "Power Distribution" },
  { icon: <EngineeringIcon />, label: "EPC Contractors" },
  { icon: <SolarPowerIcon />, label: "Solar Manufacturing" },
  { icon: <EvStationIcon />, label: "EV Charging Infrastructure" },
];

const BUILT_ON = [
  { icon: <DescriptionIcon />, label: "Excel / CSV Import & Export" },
  { icon: <StorageIcon />, label: "MySQL Database" },
  { icon: <SecurityIcon />, label: "JWT Secured Access" },
  { icon: <PictureAsPdfIcon />, label: "Branded PDF / Excel Reports" },
];

export default function Home() {
  const { user } = useAuth();

  return (
    <Box sx={{ bgcolor: "#fff" }}>
      <MarketingNavbar />

      <Box id="home" sx={{ scrollMarginTop: "70px", bgcolor: brand.bg, pt: { xs: 6, md: 9 }, pb: { xs: 6, md: 8 } }}>
        <Container maxWidth="lg">
          <Grid container spacing={3} alignItems="flex-start">
            <Grid item xs={12} md={5}>
              <Fade in timeout={600}>
                <Box>
                  <Typography variant="h3" fontWeight={800} sx={{ lineHeight: 1.2 }}>
                    Smarter Inventory.
                    <Box component="span" sx={{ color: brand.blue, display: "block" }}>
                      Accurate BOM.
                    </Box>
                    Seamless Manufacturing.
                  </Typography>
                  <Typography variant="body1" color="text.secondary" sx={{ mt: 2, mb: 3, maxWidth: 480 }}>
                    Real-time stock visibility, BOM verification, project allocation and auto purchase
                    recommendations — all in one platform designed for panel manufacturers.
                  </Typography>

                  <Stack direction="row" spacing={2} mb={4} flexWrap="wrap">
                    <Button
                      component={Link}
                      to={user ? "/" : "/login"}
                      variant="contained"
                      size="large"
                      startIcon={<LoginIcon />}
                      sx={{
                        transition: "transform 0.25s ease, box-shadow 0.25s ease",
                        "&:hover": { transform: "translateY(-3px) scale(1.03)", boxShadow: "0 12px 22px rgba(13,27,76,0.25)" },
                      }}
                    >
                      {user ? "Go to Dashboard" : "Login"}
                    </Button>
                    <Button
                      href="#features"
                      variant="outlined"
                      size="large"
                      sx={{
                        transition: "transform 0.25s ease",
                        "&:hover": { transform: "translateY(-3px) scale(1.03)" },
                      }}
                    >
                      See How It Works
                    </Button>
                  </Stack>

                  <Grid container spacing={1.5}>
                    {ACHIEVEMENT_TILES.map((tile) => (
                      <Grid item xs={6} key={tile.label}>
                        <Paper sx={{ p: 1.75, display: "flex", alignItems: "center", gap: 1.25, borderRadius: 2 }}>
                          <Avatar sx={{ bgcolor: tile.color, width: 36, height: 36 }}>{tile.icon}</Avatar>
                          <Box>
                            <Typography variant="subtitle1" fontWeight={800} lineHeight={1.1}>
                              {tile.value}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {tile.label}
                            </Typography>
                          </Box>
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>
                  
                </Box>
              </Fade>
            </Grid>

            <Grid item xs={12} md={7}>
              <Grow in timeout={700}>
                <Box
                  component="img"
                  src={heroDashboardImg}
                  alt="Mepstra dashboard preview with panel components"
                  sx={{
                    width: "100%",
                    maxWidth: 640,
                    display: "block",
                    mx: "auto",
                    mt: -15, // Move image up
                    filter: "drop-shadow(0 16px 30px rgba(13,27,76,0.18))",
                    animation: "mepstra-float 4.5s ease-in-out infinite",
                    "@keyframes mepstra-float": {
                      "0%, 100%": { transform: "translateY(0px)" },
                      "50%": { transform: "translateY(-14px)" },
                    },
                  }}
                />
              </Grow>
            </Grid>
          </Grid>
        </Container>
      </Box>

      <FeatureCards />

      <DashboardPreview />

      <Box sx={{ py: { xs: 7, md: 9 } }}>
        <Container maxWidth="lg">
          <Typography variant="h4" fontWeight={800} align="center" mb={5}>
            Key Benefits
          </Typography>
          <Grid container spacing={3}>
            {KEY_BENEFITS.map((benefit, idx) => (
              <Grid item xs={12} sm={6} md={4} key={benefit.title}>
                <ScrollReveal delay={idx * 100}>
                  <Stack
                    direction="row"
                    spacing={2}
                    alignItems="flex-start"
                    sx={{
                      p: 1.5,
                      borderRadius: 2,
                      transition: "transform 0.25s ease, background-color 0.25s ease",
                      "&:hover": { transform: "translateX(4px)", bgcolor: "rgba(13,27,76,0.04)" },
                      "&:hover .benefit-avatar": { transform: "scale(1.1) rotate(6deg)" },
                    }}
                  >
                    <Avatar
                      className="benefit-avatar"
                      sx={{ bgcolor: benefit.color, width: 44, height: 44, transition: "transform 0.25s ease" }}
                    >
                      {benefit.icon}
                    </Avatar>
                    <Box>
                      <Typography variant="subtitle1" fontWeight={700}>
                        {benefit.title}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {benefit.desc}
                      </Typography>
                    </Box>
                  </Stack>
                </ScrollReveal>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>

      <Box sx={{ py: { xs: 7, md: 9 }, bgcolor: brand.bg }}>
        <Container maxWidth="lg">
          <Typography variant="h4" fontWeight={800} align="center" mb={5}>
            Industries We Serve
          </Typography>
          <Grid container spacing={3} justifyContent="center">
            {INDUSTRIES.map((industry, idx) => (
              <Grid item xs={6} sm={4} md={2} key={industry.label}>
                <ScrollReveal delay={idx * 80}>
                  <Stack alignItems="center" spacing={1} textAlign="center">
                    <Avatar
                      sx={{
                        bgcolor: "#fff",
                        color: brand.blue,
                        width: 56,
                        height: 56,
                        border: `1px solid #e6e9f0`,
                        transition: "transform 0.25s ease, box-shadow 0.25s ease",
                        "&:hover": { transform: "translateY(-6px) scale(1.08)", boxShadow: "0 10px 18px rgba(13,27,76,0.18)" },
                      }}
                    >
                      {industry.icon}
                    </Avatar>
                    <Typography variant="caption" fontWeight={600}>
                      {industry.label}
                    </Typography>
                  </Stack>
                </ScrollReveal>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>
      <MarketingFooter />
    </Box>
  );
}

