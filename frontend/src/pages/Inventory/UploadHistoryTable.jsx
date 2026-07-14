import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";
import Avatar from "@mui/material/Avatar";
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import VisibilityIcon from "@mui/icons-material/Visibility";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import GridOnIcon from "@mui/icons-material/GridOn";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useState } from "react";

import { useUploadHistory, viewUploadHistoryFile } from "../../api/inventory";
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
const YEAR_OPTIONS = [
  { value: "all", label: "All Years" },
  ...Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - i).map((y) => ({
    value: String(y),
    label: String(y),
  })),
];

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
  return `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;
}

export default function UploadHistoryTable() {
  const [year, setYear] = useState(String(CURRENT_YEAR));
  const [month, setMonth] = useState(CURRENT_MONTH);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const usingDateRange = Boolean(startDate || endDate);
  const monthYearRange = year === "all" ? {} : getMonthRange(year, month);
  const effectiveRange = usingDateRange ? { startDate, endDate } : monthYearRange;
  const { data: history, isLoading, isFetching, refetch } = useUploadHistory(effectiveRange);

  function clearDateRange() {
    setStartDate("");
    setEndDate("");
  }

  return (
    <Paper sx={{ p: 3, mt: 3, overflow: "hidden" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2.5} flexWrap="wrap" gap={2}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="subtitle1" fontWeight={700}>
            Upload History
          </Typography>
          <Tooltip title="Refresh">
            <span>
              <IconButton
                size="small"
                onClick={() => refetch()}
                disabled={isFetching}
                sx={{
                  bgcolor: "rgba(47,111,237,0.08)",
                  color: brand.blue,
                  "&:hover": { bgcolor: brand.blue, color: "#fff" },
                }}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
          <TextField
            select
            label="Month"
            size="small"
            value={month}
            disabled={year === "all" || usingDateRange}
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
            disabled={usingDateRange}
            onChange={(e) => {
              setYear(e.target.value);
              if (e.target.value === "all") setMonth("all");
            }}
            sx={{ minWidth: 130 }}
          >
            {YEAR_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="From"
            type="date"
            size="small"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 150 }}
          />
          <TextField
            label="To"
            type="date"
            size="small"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 150 }}
          />
          {usingDateRange && (
            <Button size="small" onClick={clearDateRange}>
              Clear Dates
            </Button>
          )}
        </Stack>
      </Stack>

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
                },
              }}
            >
              <TableCell>File Name</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Vendor / Company</TableCell>
              <TableCell>Invoice / PO</TableCell>
              <TableCell>Payment</TableCell>
              <TableCell align="right">Outstanding</TableCell>
              <TableCell align="right">Items</TableCell>
              <TableCell>Uploaded By</TableCell>
              <TableCell>Date &amp; Time</TableCell>
              <TableCell align="center">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!isLoading && !history?.length && (
              <TableRow>
                <TableCell colSpan={10} align="center" sx={{ py: 5, color: "text.secondary" }}>
                  No documents uploaded for this period.
                </TableCell>
              </TableRow>
            )}
            {history?.map((doc, idx) => (
              <TableRow
                key={doc.id}
                hover
                sx={{
                  bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                  "& td": { borderColor: "rgba(13,27,76,0.06)" },
                }}
              >
                <TableCell>
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <InsertDriveFileOutlinedIcon fontSize="small" sx={{ color: "text.secondary" }} />
                    <Typography variant="body2" fontWeight={600} noWrap sx={{ maxWidth: 200 }}>
                      {doc.file_name}
                    </Typography>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    icon={doc.doc_type === "INVOICE" ? <ReceiptLongIcon /> : <GridOnIcon />}
                    label={doc.doc_type === "INVOICE" ? "Invoice" : "Excel/CSV"}
                    sx={{
                      fontWeight: 700,
                      color: doc.doc_type === "INVOICE" ? brand.blue : brand.green,
                      bgcolor: doc.doc_type === "INVOICE" ? `${brand.blue}1a` : `${brand.green}1a`,
                      "& .MuiChip-icon": { color: "inherit" },
                    }}
                  />
                </TableCell>
                <TableCell>
                  {doc.vendor ? (
                    <Stack direction="row" spacing={1.25} alignItems="center">
                      <Avatar sx={{ bgcolor: brand.orange, width: 30, height: 30, fontSize: 13, fontWeight: 700 }}>
                        {doc.vendor.charAt(0).toUpperCase()}
                      </Avatar>
                      <Typography variant="body2" fontWeight={600}>
                        {doc.vendor}
                      </Typography>
                    </Stack>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      —
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Typography variant="body2" fontWeight={600}>
                    {doc.invoice_no || "-"}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {[doc.invoice_date, doc.po_number].filter(Boolean).join(" / ") || ""}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={doc.payment_status || "-"}
                    color={doc.payment_status === "PAID" ? "success" : doc.payment_status === "PARTIAL" ? "warning" : "default"}
                  />
                </TableCell>
                <TableCell align="right">{formatINR(doc.outstanding_amount)}</TableCell>
                <TableCell align="right">
                  <Tooltip title={`${doc.created_count} new, ${doc.updated_count} updated`}>
                    <Chip
                      size="small"
                      label={`${doc.items_count} item${doc.items_count === 1 ? "" : "s"}`}
                      sx={{ fontWeight: 700, color: brand.navy, bgcolor: "rgba(13,27,76,0.06)" }}
                    />
                  </Tooltip>
                </TableCell>
                <TableCell>
                  <Stack direction="row" spacing={1.25} alignItems="center">
                    <Avatar sx={{ bgcolor: brand.blue, width: 28, height: 28, fontSize: 12, fontWeight: 700 }}>
                      {(doc.uploaded_by_name || "?").charAt(0).toUpperCase()}
                    </Avatar>
                    <Typography variant="body2">{doc.uploaded_by_name || "-"}</Typography>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Stack direction="row" spacing={0.75} alignItems="center" color="text.secondary">
                    <CalendarMonthOutlinedIcon fontSize="inherit" />
                    <Typography variant="body2" color="text.secondary">
                      {new Date(doc.uploaded_at).toLocaleString()}
                    </Typography>
                  </Stack>
                </TableCell>
                <TableCell align="center">
                  <Tooltip title="View document">
                    <IconButton
                      size="small"
                      onClick={() => viewUploadHistoryFile(doc.id, doc.file_name)}
                      sx={{
                        bgcolor: "rgba(47,111,237,0.08)",
                        color: brand.blue,
                        "&:hover": { bgcolor: brand.blue, color: "#fff" },
                      }}
                    >
                      <VisibilityIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}
