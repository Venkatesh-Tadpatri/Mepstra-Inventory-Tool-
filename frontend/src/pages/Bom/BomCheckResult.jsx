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

          <Paper sx={{ p: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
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
                {result?.rows.map((row) => (
                  <TableRow
                    key={row.item_code}
                    hover
                    sx={row.shortage_qty > 0 ? { bgcolor: "rgba(229,57,53,0.04)" } : undefined}
                  >
                    <TableCell>{row.item_code}</TableCell>
                    <TableCell>{row.description}</TableCell>
                    <TableCell align="right">{row.required_qty}</TableCell>
                    <TableCell align="right">{row.available_qty}</TableCell>
                    <TableCell align="right">{formatCurrency(row.rate)}</TableCell>
                    <TableCell align="right">{formatCurrency(row.available_value)}</TableCell>
                    <TableCell>
                      <StatusChip status={row.status} />
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ color: row.shortage_qty > 0 ? brand.red : "inherit", fontWeight: 700 }}
                    >
                      {row.shortage_qty}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ color: row.shortage_value > 0 ? brand.red : "inherit", fontWeight: 700 }}
                    >
                      {row.shortage_value > 0 ? formatCurrency(row.shortage_value) : "-"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>

          <Typography variant="caption" color="text.secondary" display="block" mt={2}>
            Shortages on this BOM have automatically been added to the Auto Purchase Recommendation list.
          </Typography>
        </>
      )}
    </Box>
  );
}
