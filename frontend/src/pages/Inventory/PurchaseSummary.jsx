import { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Stack from "@mui/material/Stack";
import Avatar from "@mui/material/Avatar";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Menu from "@mui/material/Menu";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import StorefrontIcon from "@mui/icons-material/Storefront";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import PaidIcon from "@mui/icons-material/Paid";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import VisibilityIcon from "@mui/icons-material/Visibility";

import { usePurchaseSummary, viewUploadHistoryFile } from "../../api/inventory";
import { brand } from "../../theme";

const MONTH_OPTIONS = [
  { value: "all", label: "All Months" },
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

const NOW = new Date();
const CURRENT_YEAR = NOW.getFullYear();
const CURRENT_MONTH = String(NOW.getMonth() + 1);
const YEAR_OPTIONS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - i).map((y) => ({
  value: String(y),
  label: String(y),
}));

function pad2(n) {
  return String(n).padStart(2, "0");
}

function getMonthRange(year, month) {
  if (month === "all") {
    return { startDate: `${year}-01-01`, endDate: `${year}-12-31` };
  }
  const lastDay = new Date(Number(year), Number(month), 0).getDate();
  return {
    startDate: `${year}-${pad2(month)}-01`,
    endDate: `${year}-${pad2(month)}-${pad2(lastDay)}`,
  };
}

function formatINR(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const SUMMARY_CARDS = [
  { key: "total_amount", label: "Total Purchase Value", icon: <PaidIcon />, color: brand.green, format: formatINR },
  { key: "total_qty", label: "Total Quantity Purchased", icon: <Inventory2Icon />, color: brand.blue, format: (v) => Number(v || 0).toLocaleString("en-IN") },
  { key: "total_invoices", label: "Invoices Uploaded", icon: <ReceiptLongIcon />, color: brand.orange, format: (v) => v ?? 0 },
  { key: "vendors_count", label: "Vendors / Shops", icon: <StorefrontIcon />, color: brand.navy, format: (v) => v ?? 0 },
];

export default function PurchaseSummary() {
  const [year, setYear] = useState(String(CURRENT_YEAR));
  const [month, setMonth] = useState(CURRENT_MONTH);
  const [invoiceMenu, setInvoiceMenu] = useState(null);

  const range = year === "all" ? {} : getMonthRange(year, month);
  const { data, isLoading } = usePurchaseSummary(range);

  function handleViewClick(event, vendor) {
    if (vendor.invoices.length === 1) {
      viewUploadHistoryFile(vendor.invoices[0].id, vendor.invoices[0].file_name);
    } else {
      setInvoiceMenu({ anchorEl: event.currentTarget, invoices: vendor.invoices });
    }
  }

  const summary = {
    total_amount: data?.total_amount || 0,
    total_qty: data?.total_qty || 0,
    total_invoices: data?.total_invoices || 0,
    vendors_count: data?.vendors?.length || 0,
  };

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={1}>
        Purchase Summary
      </Typography>
      <Typography variant="body2" color="text.secondary" mb={3}>
        How much inventory was purchased and which vendors it came from, based on the invoices
        uploaded in Upload Inventory.
      </Typography>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
          <TextField
            select
            label="Month"
            size="small"
            value={month}
            disabled={year === "all"}
            onChange={(e) => setMonth(e.target.value)}
            sx={{ minWidth: 150 }}
          >
            {MONTH_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Year"
            size="small"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              if (e.target.value === "all") setMonth("all");
            }}
            sx={{ minWidth: 130 }}
          >
            <MenuItem value="all">All Years</MenuItem>
            {YEAR_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </Paper>

      <Grid container spacing={2} mb={3}>
        {SUMMARY_CARDS.map((card) => (
          <Grid item xs={12} sm={6} md={3} key={card.key}>
            <Card>
              <CardContent>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: 2,
                      bgcolor: `${card.color}1a`,
                      color: card.color,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {card.icon}
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      {card.label}
                    </Typography>
                    <Typography variant="h6" fontWeight={700}>
                      {card.format(summary[card.key])}
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Paper sx={{ overflow: "hidden" }}>
        {isLoading ? (
          <Box display="flex" justifyContent="center" py={5}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer sx={{ borderRadius: 2, border: "1px solid rgba(13,27,76,0.08)" }}>
            <Table>
              <TableHead>
                <TableRow
                  sx={{
                    "& th": {
                      bgcolor: brand.navy,
                      color: "#fff",
                      fontWeight: 700,
                      fontSize: 12.5,
                      letterSpacing: 0.4,
                      textTransform: "uppercase",
                      border: "none",
                      whiteSpace: "nowrap",
                    },
                  }}
                >
                  <TableCell>Vendor / Shop</TableCell>
                  <TableCell align="right">Invoices</TableCell>
                  <TableCell align="right">Qty Purchased</TableCell>
                  <TableCell align="right">Total Amount</TableCell>
                  <TableCell>Last Purchase</TableCell>
                  <TableCell align="center">View</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {!data?.vendors?.length && (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 5, color: "text.secondary" }}>
                      No invoice purchases found for this period.
                    </TableCell>
                  </TableRow>
                )}
                {data?.vendors?.map((v, idx) => (
                  <TableRow
                    key={v.vendor}
                    hover
                    sx={{
                      bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                      "& td": { borderColor: "rgba(13,27,76,0.06)" },
                    }}
                  >
                    <TableCell>
                      <Stack direction="row" spacing={1.25} alignItems="center">
                        <Avatar sx={{ bgcolor: brand.orange, width: 32, height: 32, fontSize: 14, fontWeight: 700 }}>
                          {v.vendor.charAt(0).toUpperCase()}
                        </Avatar>
                        <Typography variant="body2" fontWeight={700}>
                          {v.vendor}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell align="right">{v.invoices_count}</TableCell>
                    <TableCell align="right">{Number(v.items_qty).toLocaleString("en-IN")}</TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={700} sx={{ color: brand.green }}>
                        {formatINR(v.total_amount)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} alignItems="center" color="text.secondary">
                        <CalendarMonthOutlinedIcon fontSize="inherit" />
                        <Typography variant="body2" color="text.secondary">
                          {new Date(v.last_purchase_at).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell align="center">
                      <Tooltip title={v.invoices.length > 1 ? "View invoices" : "View invoice"}>
                        <span>
                          <IconButton
                            size="small"
                            disabled={!v.invoices.length}
                            onClick={(e) => handleViewClick(e, v)}
                            sx={{
                              bgcolor: "rgba(47,111,237,0.08)",
                              color: brand.blue,
                              "&:hover": { bgcolor: brand.blue, color: "#fff" },
                            }}
                          >
                            <VisibilityIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Menu
        anchorEl={invoiceMenu?.anchorEl}
        open={Boolean(invoiceMenu)}
        onClose={() => setInvoiceMenu(null)}
      >
        {invoiceMenu?.invoices.map((inv) => (
          <MenuItem
            key={inv.id}
            onClick={() => {
              viewUploadHistoryFile(inv.id, inv.file_name);
              setInvoiceMenu(null);
            }}
          >
            <ListItemIcon>
              <VisibilityIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText
              primary={inv.invoice_no || inv.file_name}
              secondary={new Date(inv.uploaded_at).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            />
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
