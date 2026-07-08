import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Grid from "@mui/material/Grid";
import Alert from "@mui/material/Alert";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import CircularProgress from "@mui/material/CircularProgress";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import GridOnIcon from "@mui/icons-material/GridOn";
import RefreshIcon from "@mui/icons-material/Refresh";
import ListAltIcon from "@mui/icons-material/ListAlt";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";

import StatusChip from "../../components/common/StatusChip";
import StatCard from "../../components/common/StatCard";
import { useRunBomCheck } from "../../api/bom";
import { downloadReport } from "../../api/reports";
import { brand } from "../../theme";

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function groupRowsByCategory(rows) {
  const out = [];
  let lastCategory;
  let counter = 0;
  for (const row of rows || []) {
    const category = row.category || null;
    if (category && category !== lastCategory) {
      out.push({ type: "category", key: `cat-${counter}-${category}`, label: category });
    }
    lastCategory = category;
    counter += 1;
    out.push({ type: "row", key: `${row.item_code}-${counter}`, slNo: counter, row });
  }
  return out;
}

export default function BomCheckResult() {
  const { bomId } = useParams();
  const runCheck = useRunBomCheck();
  const [result, setResult] = useState(null);

  useEffect(() => {
    runCheck.mutate(Number(bomId), { onSuccess: setResult });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bomId]);

  const summary = result?.summary;

  return (
    <Box>
      <Button component={Link} to="/bom" startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
        Back to BOM Upload
      </Button>

      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
        <Box>
          <Typography variant="h5" fontWeight={700}>
            BOM vs Stock Check {result ? `— ${result.project_name}` : ""}
          </Typography>
          {result?.generated_at && (
            <Typography variant="caption" color="text.secondary">
              Generated on {new Date(result.generated_at).toLocaleString()}
            </Typography>
          )}
        </Box>
        <Stack direction="row" spacing={1}>
          <Button
            startIcon={<RefreshIcon />}
            onClick={() => runCheck.mutate(Number(bomId), { onSuccess: setResult })}
          >
            Refresh Check
          </Button>
          <Button
            startIcon={<PictureAsPdfIcon />}
            variant="outlined"
            onClick={() => downloadReport(`/reports/bom-check/${bomId}.pdf`, `bom_check_${bomId}.pdf`)}
          >
            Generate PDF Report
          </Button>
          <Button
            startIcon={<GridOnIcon />}
            variant="outlined"
            onClick={() => downloadReport(`/reports/bom-check/${bomId}.xlsx`, `bom_check_${bomId}.xlsx`)}
          >
            Generate Excel Report
          </Button>
        </Stack>
      </Stack>

      {runCheck.isPending && !result ? (
        <Box display="flex" justifyContent="center" py={6}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <Grid container spacing={2} mb={2}>
            <Grid item xs={6} sm={4} md={2}>
              <StatCard icon={<ListAltIcon />} label="Items in BOM" value={summary?.total_items ?? 0} color={brand.navy} />
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <StatCard icon={<CheckCircleIcon />} label="Available" value={summary?.available_items ?? 0} color={brand.green} />
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <StatCard icon={<WarningAmberIcon />} label="Shortage" value={summary?.shortage_items ?? 0} color={brand.amber} />
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <StatCard icon={<ErrorOutlineIcon />} label="Out of Stock" value={summary?.out_of_stock_items ?? 0} color={brand.red} />
            </Grid>
            <Grid item xs={6} sm={6} md={2}>
              <StatCard
                icon={<Inventory2Icon />}
                label="Stock Value in Factory"
                value={formatCurrency(summary?.total_stock_value)}
                color={brand.blue}
              />
            </Grid>
            <Grid item xs={6} sm={6} md={2}>
              <StatCard
                icon={<ShoppingCartIcon />}
                label="Amount to Purchase"
                value={formatCurrency(summary?.total_purchase_value)}
                color={brand.orange}
              />
            </Grid>
          </Grid>

          {summary?.shortage_items > 0 && (
            <Alert
              severity="warning"
              sx={{ mb: 2 }}
              action={
                <Button
                  component={Link}
                  to="/purchase"
                  size="small"
                  endIcon={<ArrowForwardIcon />}
                  color="warning"
                >
                  View Purchase Recommendations
                </Button>
              }
            >
              {summary.shortage_items} item(s) need to be purchased from outside — total amount{" "}
              {formatCurrency(summary.total_purchase_value)}.
            </Alert>
          )}

          <Paper sx={{ p: 2, overflow: "hidden" }}>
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
                    <TableCell sx={{ width: 56 }}>Sl. No.</TableCell>
                    <TableCell>Item Code</TableCell>
                    <TableCell>Item Description</TableCell>
                    <TableCell align="right">Required Qty</TableCell>
                    <TableCell align="right">Available Qty</TableCell>
                    <TableCell align="right">Rate</TableCell>
                    <TableCell align="right">Stock Value</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Shortage Qty</TableCell>
                    <TableCell align="right">Amount to Buy</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {groupRowsByCategory(result?.rows).map((entry) =>
                    entry.type === "category" ? (
                      <TableRow key={entry.key}>
                        <TableCell
                          colSpan={10}
                          sx={{
                            bgcolor: "rgba(13,27,76,0.07)",
                            color: brand.navy,
                            fontWeight: 700,
                            fontSize: 13,
                            textTransform: "uppercase",
                            letterSpacing: 0.4,
                            borderColor: "rgba(13,27,76,0.08)",
                          }}
                        >
                          {entry.label}
                        </TableCell>
                      </TableRow>
                    ) : (
                      <TableRow
                        key={entry.key}
                        hover
                        sx={{
                          bgcolor:
                            entry.row.shortage_qty > 0
                              ? "rgba(229,57,53,0.04)"
                              : entry.slNo % 2 === 0
                              ? "rgba(13,27,76,0.025)"
                              : "transparent",
                          "& td": { borderColor: "rgba(13,27,76,0.06)" },
                        }}
                      >
                        <TableCell>{entry.slNo}</TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700} sx={{ color: brand.blue }}>
                            {entry.row.item_code}
                          </Typography>
                        </TableCell>
                        <TableCell>{entry.row.description}</TableCell>
                        <TableCell align="right">{entry.row.required_qty}</TableCell>
                        <TableCell align="right">{entry.row.available_qty}</TableCell>
                        <TableCell align="right">{formatCurrency(entry.row.rate)}</TableCell>
                        <TableCell align="right">{formatCurrency(entry.row.available_value)}</TableCell>
                        <TableCell>
                          <StatusChip status={entry.row.status} />
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{ color: entry.row.shortage_qty > 0 ? brand.red : "inherit", fontWeight: 700 }}
                        >
                          {entry.row.shortage_qty}
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{ color: entry.row.shortage_value > 0 ? brand.red : "inherit", fontWeight: 700 }}
                        >
                          {entry.row.shortage_value > 0 ? formatCurrency(entry.row.shortage_value) : "-"}
                        </TableCell>
                      </TableRow>
                    )
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>

          <Typography variant="caption" color="text.secondary" display="block" mt={2}>
            Shortages on this BOM have automatically been added to the Auto Purchase Recommendation list.
          </Typography>
        </>
      )}
    </Box>
  );
}
