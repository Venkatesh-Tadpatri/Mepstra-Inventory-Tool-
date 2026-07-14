import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import LinearProgress from "@mui/material/LinearProgress";
import CircularProgress from "@mui/material/CircularProgress";
import Chip from "@mui/material/Chip";
import Avatar from "@mui/material/Avatar";
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import GridOnIcon from "@mui/icons-material/GridOn";
import AssessmentIcon from "@mui/icons-material/Assessment";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";

import { downloadReport } from "../api/reports";
import { useBomReports } from "../api/bom";
import { brand } from "../theme";

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - i);

function formatDate(value) {
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatINR(value) {
  return `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;
}

function percentageColor(pct) {
  if (pct >= 80) return brand.green;
  if (pct >= 50) return brand.amber;
  return brand.red;
}

const REPORTS = [
  {
    title: "Stock Valuation Report",
    description: "Full inventory list with available quantity, status, and value.",
    pdf: "/reports/inventory.pdf",
    excel: "/reports/inventory.xlsx",
    pdfName: "stock_valuation_report.pdf",
    excelName: "stock_valuation_report.xlsx",
  },
  {
    title: "Auto Purchase Recommendation",
    description: "Open shortages that need to be purchased right now.",
    pdf: "/reports/purchase-recommendations.pdf",
    excel: "/reports/purchase-recommendations.xlsx",
    pdfName: "purchase_recommendations.pdf",
    excelName: "purchase_recommendations.xlsx",
  },
];

export default function Reports() {
  const navigate = useNavigate();

  const [monthInput, setMonthInput] = useState("");
  const [yearInput, setYearInput] = useState("");
  const [projectNameInput, setProjectNameInput] = useState("");
  const [startDateInput, setStartDateInput] = useState("");
  const [endDateInput, setEndDateInput] = useState("");
  const [filters, setFilters] = useState({ month: "", year: "", projectName: "", startDate: "", endDate: "" });

  const usingDateRange = Boolean(startDateInput || endDateInput);

  const { data: bomReports, isLoading: bomReportsLoading } = useBomReports(filters);

  function handleSearch() {
    setFilters({
      month: usingDateRange ? "" : monthInput,
      year: usingDateRange ? "" : yearInput,
      projectName: projectNameInput,
      startDate: startDateInput,
      endDate: endDateInput,
    });
  }

  function clearDateRange() {
    setStartDateInput("");
    setEndDateInput("");
    setFilters((f) => ({ ...f, startDate: "", endDate: "" }));
  }

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={1}>
        Reports
      </Typography>
      <Typography variant="body2" color="text.secondary" mb={3}>
        Download MEPSTRA-branded PDF or Excel reports. BOM check and project allocation reports are
        available from their respective pages.
      </Typography>

      <Grid container spacing={2} mb={4}>
        {REPORTS.map((report) => (
          <Grid item xs={12} md={6} key={report.title}>
            <Card>
              <CardContent>
                <Stack direction="row" spacing={2} alignItems="flex-start">
                  <Box
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: 2,
                      bgcolor: brand.navy,
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <AssessmentIcon />
                  </Box>
                  <Box flex={1}>
                    <Typography variant="h6" fontWeight={700}>
                      {report.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" mb={2}>
                      {report.description}
                    </Typography>
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<PictureAsPdfIcon />}
                        onClick={() => downloadReport(report.pdf, report.pdfName)}
                      >
                        PDF
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<GridOnIcon />}
                        onClick={() => downloadReport(report.excel, report.excelName)}
                      >
                        Excel
                      </Button>
                    </Stack>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Typography variant="h6" fontWeight={700} mb={1.5}>
        BOM Upload & Check History
      </Typography>
      <Typography variant="body2" color="text.secondary" mb={2}>
        Every BOM uploaded and checked against stock, with how much of each project's requirement was
        available in inventory.
      </Typography>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap>
          <TextField
            select
            label="Month"
            size="small"
            value={monthInput}
            disabled={usingDateRange}
            onChange={(e) => setMonthInput(e.target.value)}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="">All Months</MenuItem>
            {MONTHS.map((m) => (
              <MenuItem key={m.value} value={m.value}>
                {m.label}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            label="Year"
            size="small"
            value={yearInput}
            disabled={usingDateRange}
            onChange={(e) => setYearInput(e.target.value)}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="">All Years</MenuItem>
            {YEARS.map((y) => (
              <MenuItem key={y} value={y}>
                {y}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="From"
            type="date"
            size="small"
            value={startDateInput}
            onChange={(e) => setStartDateInput(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 160 }}
          />

          <TextField
            label="To"
            type="date"
            size="small"
            value={endDateInput}
            onChange={(e) => setEndDateInput(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 160 }}
          />

          {usingDateRange && (
            <Button size="small" onClick={clearDateRange}>
              Clear Dates
            </Button>
          )}

          <TextField
            label="Project Name"
            size="small"
            placeholder="Search by project name"
            value={projectNameInput}
            onChange={(e) => setProjectNameInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            sx={{ flex: 1, minWidth: 220 }}
          />

          <Button variant="contained" startIcon={<SearchIcon />} onClick={handleSearch}>
            Search
          </Button>
        </Stack>
      </Paper>

      <Paper sx={{ overflow: "hidden" }}>
        {bomReportsLoading ? (
          <Box display="flex" justifyContent="center" py={5}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer>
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
                  <TableCell>Project</TableCell>
                  <TableCell>File</TableCell>
                  <TableCell>Uploaded Date</TableCell>
                  <TableCell sx={{ minWidth: 200 }}>In Stock %</TableCell>
                  <TableCell align="right">Stock Value</TableCell>
                  <TableCell align="right">Purchase Value</TableCell>
                  <TableCell align="center">Details</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(!bomReports || bomReports.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 5, color: "text.secondary" }}>
                      No BOM uploads found for the selected filters.
                    </TableCell>
                  </TableRow>
                )}
                {bomReports?.map((row, idx) => (
                  <TableRow
                    key={row.bom_header_id}
                    hover
                    sx={{
                      bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                      transition: "background-color 0.2s ease",
                      "& td": { borderColor: "rgba(13,27,76,0.06)" },
                    }}
                  >
                    <TableCell>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar sx={{ bgcolor: brand.blue, width: 34, height: 34, fontSize: 14, fontWeight: 700 }}>
                          {row.project_name.charAt(0).toUpperCase()}
                        </Avatar>
                        <Typography variant="body2" fontWeight={700}>
                          {row.project_name}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} alignItems="center" color="text.secondary">
                        <InsertDriveFileOutlinedIcon fontSize="inherit" />
                        <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: 200 }}>
                          {row.file_name || "—"}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} alignItems="center" color="text.secondary">
                        <CalendarMonthOutlinedIcon fontSize="inherit" />
                        <Typography variant="body2" color="text.secondary">
                          {formatDate(row.uploaded_at)}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1.25} alignItems="center">
                        <LinearProgress
                          variant="determinate"
                          value={row.in_stock_percentage}
                          sx={{
                            flex: 1,
                            height: 9,
                            borderRadius: 5,
                            bgcolor: "rgba(0,0,0,0.08)",
                            "& .MuiLinearProgress-bar": {
                              borderRadius: 5,
                              bgcolor: percentageColor(row.in_stock_percentage),
                            },
                          }}
                        />
                        <Chip
                          label={`${row.in_stock_percentage}%`}
                          size="small"
                          sx={{
                            fontWeight: 700,
                            minWidth: 56,
                            color: percentageColor(row.in_stock_percentage),
                            bgcolor: `${percentageColor(row.in_stock_percentage)}1a`,
                          }}
                        />
                      </Stack>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={700} sx={{ color: brand.green }}>
                        {formatINR(row.total_stock_value)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={700} sx={{ color: brand.orange }}>
                        {formatINR(row.total_purchase_value)}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Tooltip title="View full BOM check details">
                        <IconButton
                          size="small"
                          onClick={() => navigate(`/bom/${row.bom_header_id}`)}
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
        )}
      </Paper>
    </Box>
  );
}
