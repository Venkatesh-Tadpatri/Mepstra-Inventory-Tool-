import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Avatar from "@mui/material/Avatar";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";

import { brand } from "../../theme";
import FeatureIllustration from "./FeatureIllustration";
import ScrollReveal from "../common/ScrollReveal";

const FEATURES = [
  {
    id: "feature-inventory",
    icon: <Inventory2Icon />,
    color: brand.blue,
    title: "Inventory Management",
    illustration: "warehouse",
    points: ["Real-time stock tracking", "Multi-location inventory", "Stock valuation", "Full stock transaction ledger"],
  },
  {
    id: "feature-bom",
    icon: <FactCheckIcon />,
    color: brand.green,
    title: "BOM Verification",
    illustration: "excel",
    points: ["Upload Excel/CSV BOM", "Instant BOM vs stock check", "Shortage identification", "Auto purchase recommendation"],
  },
  {
    id: "feature-allocation",
    icon: <AccountTreeIcon />,
    color: brand.orange,
    title: "Project Allocation",
    illustration: "panel",
    points: ["Allocate stock to projects", "Track consumption", "Project-wise reporting", "Auto stock deduction"],
  },
  {
    id: "feature-procurement",
    icon: <ShoppingCartIcon />,
    color: brand.navy,
    title: "Procurement",
    illustration: "delivery",
    points: ["Auto purchase recommendation", "Purchase order management", "Goods receipt tracking", "PDF & Excel purchase reports"],
  },
];

export default function FeatureCards() {
  return (
    <Box id="features" sx={{ py: { xs: 7, md: 10 } }}>
      <Container maxWidth="lg">
        <Typography variant="h4" fontWeight={800} align="center" mb={1}>
          Powerful Features for Smarter Manufacturing
        </Typography>
        <Typography variant="body1" color="text.secondary" align="center" mb={6} maxWidth={640} mx="auto">
          Everything you need to track stock, verify BOMs, and keep projects supplied — in one tool.
        </Typography>

        <Grid container spacing={3}>
          {FEATURES.map((feature, idx) => (
            <Grid item xs={12} sm={6} md={3} key={feature.title}>
              <ScrollReveal delay={idx * 120} sx={{ height: "100%" }}>
                <Paper
                  id={feature.id}
                  elevation={2}
                  sx={{
                    p: 3,
                    height: "100%",
                    borderRadius: 3,
                    scrollMarginTop: "90px",
                    transition: "transform 0.25s ease, box-shadow 0.25s ease",
                    "&:hover": { transform: "translateY(-6px)", boxShadow: "0 14px 28px rgba(13,27,76,0.15)" },
                    "&:hover .feature-avatar": { transform: "scale(1.12) rotate(-4deg)" },
                  }}
                >
                  <Avatar
                    className="feature-avatar"
                    sx={{ bgcolor: feature.color, width: 52, height: 52, mb: 2, transition: "transform 0.25s ease" }}
                  >
                    {feature.icon}
                  </Avatar>
                  <Typography variant="h6" fontWeight={700} mb={1} sx={{ color: feature.color }}>
                    {feature.title}
                  </Typography>
                  <List dense disablePadding>
                    {feature.points.map((point) => (
                      <ListItem key={point} disableGutters disablePadding sx={{ py: 0.4 }}>
                        <ListItemIcon sx={{ minWidth: 28 }}>
                          <CheckCircleIcon fontSize="small" sx={{ color: feature.color }} />
                        </ListItemIcon>
                        <ListItemText primaryTypographyProps={{ variant: "body2" }} primary={point} />
                      </ListItem>
                    ))}
                  </List>
                  <FeatureIllustration type={feature.illustration} color={feature.color} />
                </Paper>
              </ScrollReveal>
            </Grid>
          ))}
        </Grid>
      </Container>
    </Box>
  );
}
