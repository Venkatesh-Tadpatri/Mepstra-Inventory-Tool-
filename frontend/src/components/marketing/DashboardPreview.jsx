import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Stack from "@mui/material/Stack";
import CircularProgress from "@mui/material/CircularProgress";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import Inventory from "@mui/icons-material/Inventory";
import PaidIcon from "@mui/icons-material/Paid";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import AssignmentLateIcon from "@mui/icons-material/AssignmentLate";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";

import StatCard from "../common/StatCard";
import StockStatusDonut from "../charts/StockStatusDonut";
import ScrollReveal from "../common/ScrollReveal";
import { useAuth } from "../../context/AuthContext";
import { useDashboardSummary } from "../../api/dashboard";
import { brand } from "../../theme";

// Illustrative sample data shown only for visitors who aren't logged in —
// real, live figures are fetched from /dashboard/summary once authenticated.
const SAMPLE_SUMMARY = {
  total_items: 1258,
  total_stock_qty: 18560,
  inventory_value: 24580000,
  out_of_stock_items: 23,
  low_stock_items: 45,
  open_purchase_requisitions: 12,
};

const SAMPLE_STOCK_STATUS = { available_value: 17206000, shortage_value: 4916000, out_of_stock_value: 2458000 };

const SAMPLE_LOW_STOCK = [
  { item_code: "CT100/5", description: "Current Transformer 100/5A", available_qty: 4 },
  { item_code: "Relay24VDC", description: "Control Relay 24V DC", available_qty: 3 },
  { item_code: "MCB63A3P", description: "MCB 63A 3 Pole", available_qty: 2 },
  { item_code: "SMPS24V10A", description: "SMPS 24V 10A", available_qty: 1 },
];

function formatINR(value) {
  return `Rs. ${Number(value).toLocaleString("en-IN")}`;
}

export default function DashboardPreview() {
  const { user } = useAuth();
  const { data, isLoading } = useDashboardSummary({ enabled: !!user });

  const isLive = !!user && !!data;
  const summary = isLive ? data : SAMPLE_SUMMARY;
  const stockStatus = isLive ? data.stock_status : SAMPLE_STOCK_STATUS;
  const lowStockRows = isLive ? data.top_low_stock_items : SAMPLE_LOW_STOCK;

  if (user && isLoading) {
    return (
      <Box id="dashboard-preview" sx={{ py: { xs: 7, md: 10 }, bgcolor: brand.bg, scrollMarginTop: "70px" }}>
        <Container maxWidth="lg" sx={{ display: "flex", justifyContent: "center" }}>
          <CircularProgress />
        </Container>
      </Box>
    );
  }

  return (
    <Box id="dashboard-preview" sx={{ py: { xs: 7, md: 10 }, bgcolor: brand.bg, scrollMarginTop: "70px" }}>
      <Container maxWidth="lg">
        <Box display="flex" justifyContent="center" mb={1}>
          <Chip
            label={isLive ? "Your live data" : "Sample preview"}
            size="small"
            color={isLive ? "success" : "warning"}
            sx={{ fontWeight: 700 }}
          />
        </Box>
        <Typography variant="h4" fontWeight={800} align="center" mb={1}>
          {isLive ? "Your Dashboard" : "Live Dashboard Preview"}
        </Typography>
        <Typography variant="body1" color="text.secondary" align="center" mb={5} maxWidth={640} mx="auto">
          {isLive
            ? "Real-time figures from your own inventory, updated automatically."
            : "Illustrative numbers shown for demonstration — log in to see your own inventory update in real time."}
        </Typography>

        <Grid container spacing={2} mb={3}>
          {[
            { icon: <Inventory2Icon />, label: "Total Items", value: summary.total_items.toLocaleString(), color: brand.blue },
            { icon: <Inventory />, label: "Total Stock Qty", value: summary.total_stock_qty.toLocaleString(), color: brand.green },
            { icon: <PaidIcon />, label: "Inventory Value", value: formatINR(summary.inventory_value), color: brand.orange },
            { icon: <WarningAmberIcon />, label: "Low Stock Items", value: summary.low_stock_items, color: brand.amber },
            { icon: <ReportProblemIcon />, label: "Out of Stock Items", value: summary.out_of_stock_items, color: brand.red },
            { icon: <AssignmentLateIcon />, label: "Open Purchase Req.", value: summary.open_purchase_requisitions, color: brand.navy },
          ].map((stat, idx) => (
            <Grid item xs={12} sm={6} md={4} key={stat.label}>
              <ScrollReveal delay={idx * 80}>
                <StatCard icon={stat.icon} label={stat.label} value={stat.value} color={stat.color} />
              </ScrollReveal>
            </Grid>
          ))}
        </Grid>

        <Grid container spacing={2}>
          <Grid item xs={12} md={5}>
            <ScrollReveal sx={{ height: "100%" }}>
              <Paper sx={{ p: 2.5, height: "100%" }}>
                <StockStatusDonut stockStatus={stockStatus} />
              </Paper>
            </ScrollReveal>
          </Grid>

          <Grid item xs={12} md={7}>
            <ScrollReveal delay={100} sx={{ height: "100%" }}>
              <Paper sx={{ p: 2.5, height: "100%", overflow: "hidden" }}>
                <Stack direction="row" alignItems="center" spacing={1} mb={1.5}>
                  <Typography variant="h6" fontWeight={700}>
                    Top Low Stock Items
                  </Typography>
                  {lowStockRows.length > 0 && (
                    <Chip
                      size="small"
                      label={`${lowStockRows.length} item${lowStockRows.length === 1 ? "" : "s"}`}
                      sx={{ fontWeight: 700, color: brand.red, bgcolor: `${brand.red}1a` }}
                    />
                  )}
                </Stack>
                <TableContainer sx={{ borderRadius: 2, border: "1px solid rgba(13,27,76,0.08)" }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow
                        sx={{
                          "& th": {
                            bgcolor: brand.navy,
                            color: "#fff",
                            fontWeight: 700,
                            fontSize: 12,
                            letterSpacing: 0.4,
                            textTransform: "uppercase",
                            border: "none",
                          },
                        }}
                      >
                        <TableCell>Item Code</TableCell>
                        <TableCell>Description</TableCell>
                        <TableCell align="right">Available Qty</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {lowStockRows.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={3} align="center" sx={{ py: 4, color: "text.secondary" }}>
                            No low stock items right now.
                          </TableCell>
                        </TableRow>
                      )}
                      {lowStockRows.map((row, idx) => (
                        <TableRow
                          key={row.item_code}
                          hover
                          sx={{
                            bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                            "& td": { borderColor: "rgba(13,27,76,0.06)" },
                          }}
                        >
                          <TableCell>
                            <Typography variant="body2" fontWeight={700} sx={{ color: brand.blue }}>
                              {row.item_code}
                            </Typography>
                          </TableCell>
                          <TableCell>{row.description}</TableCell>
                          <TableCell align="right">
                            <Chip
                              icon={<ErrorOutlineIcon sx={{ fontSize: 16 }} />}
                              label={row.available_qty}
                              size="small"
                              sx={{
                                fontWeight: 700,
                                color: brand.red,
                                bgcolor: `${brand.red}1a`,
                                "& .MuiChip-icon": { color: "inherit" },
                              }}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </ScrollReveal>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
