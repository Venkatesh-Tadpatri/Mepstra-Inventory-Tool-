import { Link } from "react-router-dom";
import Grid from "@mui/material/Grid";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";

import Inventory2Icon from "@mui/icons-material/Inventory2";
import Inventory from "@mui/icons-material/Inventory";
import PaidIcon from "@mui/icons-material/Paid";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import AssignmentLateIcon from "@mui/icons-material/AssignmentLate";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import TimelineIcon from "@mui/icons-material/Timeline";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip as ChartTooltip } from "recharts";

import StatCard from "../components/common/StatCard";
import StockStatusDonut from "../components/charts/StockStatusDonut";
import { useDashboardSummary } from "../api/dashboard";
import { useBatchRecommendations, usePriceTrends, useSupplierFinancials } from "../api/inventory";
import { brand } from "../theme";

function formatINR(value) {
  return `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;
}

export default function Dashboard() {
  const { data, isLoading } = useDashboardSummary();
  const { data: supplierFinancials } = useSupplierFinancials();
  const { data: batchRecommendations } = useBatchRecommendations();
  const { data: priceTrends } = usePriceTrends();

  if (isLoading || !data) {
    return (
      <Box display="flex" justifyContent="center" mt={10}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>
        Outcomes & Dashboard
      </Typography>

      <Grid container spacing={2} mb={3}>
        <Grid item xs={12} sm={6} md={4}>
          <StatCard icon={<Inventory2Icon />} label="Total Items" value={data.total_items} color={brand.blue} />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <StatCard icon={<Inventory />} label="Total Stock Qty" value={data.total_stock_qty.toLocaleString()} color={brand.green} />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <StatCard icon={<PaidIcon />} label="Inventory Value" value={formatINR(data.inventory_value)} color={brand.orange} />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <StatCard icon={<ReportProblemIcon />} label="Out of Stock Items" value={data.out_of_stock_items} color={brand.red} />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <StatCard icon={<WarningAmberIcon />} label="Low Stock Items" value={data.low_stock_items} color={brand.amber} />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <StatCard icon={<AssignmentLateIcon />} label="Open Purchase Req." value={data.open_purchase_requisitions} color={brand.navy} />
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid item xs={12} md={5}>
          <Paper sx={{ p: 2.5, height: "100%" }}>
            <StockStatusDonut stockStatus={data.stock_status} />
          </Paper>
        </Grid>

        <Grid item xs={12} md={7}>
          <Paper sx={{ p: 2.5, height: "100%", overflow: "hidden" }}>
            <Stack direction="row" alignItems="center" spacing={1} mb={1.5}>
              <Typography variant="h6" fontWeight={700}>
                Top Low Stock Items
              </Typography>
              {data.top_low_stock_items.length > 0 && (
                <Chip
                  size="small"
                  label={`${data.top_low_stock_items.length} item${data.top_low_stock_items.length === 1 ? "" : "s"}`}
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
                    <TableCell>Part Number</TableCell>
                    <TableCell>Item Description</TableCell>
                    <TableCell align="right">Available Qty</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.top_low_stock_items.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} align="center" sx={{ py: 4, color: "text.secondary" }}>
                        No low stock items right now.
                      </TableCell>
                    </TableRow>
                  )}
                  {data.top_low_stock_items.map((row, idx) => (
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
        </Grid>
      </Grid>

      <Grid container spacing={2} mt={0}>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2.5, height: "100%" }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <LocalShippingIcon sx={{ color: brand.orange }} />
                <Typography variant="h6" fontWeight={700}>
                  Supplier Financials
                </Typography>
              </Stack>
              <Button component={Link} to="/inventory/suppliers" size="small">
                View all
              </Button>
            </Stack>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Supplier</TableCell>
                  <TableCell align="right">Outstanding</TableCell>
                  <TableCell align="right">Overdue</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(supplierFinancials || []).slice(0, 5).map((row) => (
                  <TableRow key={row.vendor}>
                    <TableCell>{row.vendor}</TableCell>
                    <TableCell align="right">{formatINR(row.outstanding_amount)}</TableCell>
                    <TableCell align="right">
                      <Chip size="small" label={row.overdue_invoices} color={row.overdue_invoices ? "error" : "default"} />
                    </TableCell>
                  </TableRow>
                ))}
                {!supplierFinancials?.length && (
                  <TableRow><TableCell colSpan={3} align="center" sx={{ color: "text.secondary" }}>No supplier invoices yet.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2.5, height: "100%" }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <ReceiptLongIcon sx={{ color: brand.green }} />
                <Typography variant="h6" fontWeight={700}>
                  FIFO / FEFO Priorities
                </Typography>
              </Stack>
              <Button component={Link} to="/inventory/batch-recommendations" size="small">
                View all
              </Button>
            </Stack>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Item</TableCell>
                  <TableCell>Batch</TableCell>
                  <TableCell>Recommendation</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(batchRecommendations || []).slice(0, 5).map((row, idx) => (
                  <TableRow key={`${row.item_id}-${row.batch || idx}`}>
                    <TableCell>{row.item_code}</TableCell>
                    <TableCell>{row.batch || "-"}</TableCell>
                    <TableCell>{row.recommendation}</TableCell>
                  </TableRow>
                ))}
                {!batchRecommendations?.length && (
                  <TableRow><TableCell colSpan={3} align="center" sx={{ color: "text.secondary" }}>No batch history yet.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2.5, height: "100%" }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <TimelineIcon sx={{ color: brand.blue }} />
                <Typography variant="h6" fontWeight={700}>
                  Purchase Price Trend
                </Typography>
              </Stack>
              <Button component={Link} to="/inventory/price-trends" size="small">
                View all
              </Button>
            </Stack>
            <Box sx={{ height: 210 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={priceTrends?.trends || []}>
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} width={48} />
                  <ChartTooltip />
                  <Line type="monotone" dataKey="average_rate" stroke={brand.blue} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
