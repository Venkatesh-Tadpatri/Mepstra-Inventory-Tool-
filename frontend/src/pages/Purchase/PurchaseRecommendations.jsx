import { useState } from "react";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import GridOnIcon from "@mui/icons-material/GridOn";
import ListAltIcon from "@mui/icons-material/ListAlt";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";

import { useRecommendations } from "../../api/purchase";
import { downloadReportWithBody } from "../../api/reports";
import { brand } from "../../theme";

export default function PurchaseRecommendations() {
  const { data: recommendations, isLoading } = useRecommendations();

  const [selected, setSelected] = useState(new Set());
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewRows, setReviewRows] = useState([]);
  const [downloading, setDownloading] = useState(false);

  const totalToPurchase = (recommendations || []).reduce((sum, r) => sum + r.to_purchase_qty, 0);
  const allSelected = recommendations?.length > 0 && selected.size === recommendations.length;
  const someSelected = selected.size > 0 && !allSelected;

  function toggleOne(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set((recommendations || []).map((r) => r.id)));
  }

  function openReview() {
    const source =
      selected.size > 0 ? (recommendations || []).filter((r) => selected.has(r.id)) : recommendations || [];
    setReviewRows(
      source.map((r) => ({
        item_code: r.item_code,
        description: r.description,
        required_qty: r.required_qty,
        available_qty: r.available_qty,
        to_purchase_qty: r.to_purchase_qty,
      }))
    );
    setReviewOpen(true);
  }

  function updateReviewQty(idx, value) {
    setReviewRows((rows) => rows.map((row, i) => (i === idx ? { ...row, to_purchase_qty: value } : row)));
  }

  async function handleDownload(format) {
    setDownloading(true);
    try {
      const payload = {
        rows: reviewRows.map((r) => ({ ...r, to_purchase_qty: Number(r.to_purchase_qty) || 0 })),
      };
      if (format === "pdf") {
        await downloadReportWithBody(
          "/reports/purchase-recommendations/custom.pdf",
          "purchase_recommendations.pdf",
          payload
        );
      } else {
        await downloadReportWithBody(
          "/reports/purchase-recommendations/custom.xlsx",
          "purchase_recommendations.xlsx",
          payload
        );
      }
      setReviewOpen(false);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" fontWeight={700}>
          Auto Purchase Recommendation
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button component={Link} to="/purchase/orders" startIcon={<ListAltIcon />} variant="outlined">
            Purchase Orders
          </Button>
          <Button startIcon={<PictureAsPdfIcon />} variant="outlined" onClick={openReview}>
            PDF{selected.size > 0 ? ` (${selected.size})` : ""}
          </Button>
          <Button startIcon={<GridOnIcon />} variant="outlined" onClick={openReview}>
            Excel{selected.size > 0 ? ` (${selected.size})` : ""}
          </Button>
        </Stack>
      </Stack>

      <Paper sx={{ p: 2, overflow: "hidden" }}>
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
                    },
                  }}
                >
                  <TableCell padding="checkbox" sx={{ bgcolor: brand.navy }}>
                    <Checkbox
                      size="small"
                      sx={{ color: "#fff" }}
                      checked={allSelected}
                      indeterminate={someSelected}
                      onChange={toggleAll}
                      disabled={!recommendations?.length}
                    />
                  </TableCell>
                  <TableCell>Part Number</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell align="right">Required</TableCell>
                  <TableCell align="right">Available</TableCell>
                  <TableCell align="right">To Purchase</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(!recommendations || recommendations.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 5, color: "text.secondary" }}>
                      No open purchase recommendations. Run a BOM check to generate some.
                    </TableCell>
                  </TableRow>
                )}
                {recommendations?.map((r, idx) => (
                  <TableRow
                    key={r.id}
                    hover
                    selected={selected.has(r.id)}
                    sx={{
                      bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                      "& td": { borderColor: "rgba(13,27,76,0.06)" },
                    }}
                  >
                    <TableCell padding="checkbox">
                      <Checkbox size="small" checked={selected.has(r.id)} onChange={() => toggleOne(r.id)} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700} sx={{ color: brand.blue }}>
                        {r.item_code}
                      </Typography>
                    </TableCell>
                    <TableCell>{r.description}</TableCell>
                    <TableCell align="right">{r.required_qty}</TableCell>
                    <TableCell align="right">{r.available_qty}</TableCell>
                    <TableCell align="right">
                      <Chip
                        icon={<ShoppingCartIcon sx={{ fontSize: 16 }} />}
                        label={r.to_purchase_qty}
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
              {recommendations?.length > 0 && (
                <TableBody>
                  <TableRow sx={{ "& td": { borderTop: `2px solid ${brand.navy}`, borderBottom: "none" } }}>
                    <TableCell colSpan={3} />
                    <TableCell colSpan={2} align="right" sx={{ fontWeight: 700 }}>
                      Total Items: {recommendations.length} &nbsp;&nbsp; Total Qty to Purchase:
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={800} sx={{ color: brand.navy }}>
                        {totalToPurchase}
                      </Typography>
                    </TableCell>
                  </TableRow>
                </TableBody>
              )}
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Dialog open={reviewOpen} onClose={() => setReviewOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Review Before Download</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Adjust the "To Purchase" quantity for any item before saving the report.
          </Typography>
          <Stack spacing={1.5}>
            {reviewRows.map((row, idx) => (
              <Stack direction="row" spacing={1.5} key={row.item_code + idx} alignItems="center">
                <Box flex={1}>
                  <Typography variant="body2" fontWeight={700} sx={{ color: brand.blue }}>
                    {row.item_code}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {row.description}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ width: 90, textAlign: "right" }}>
                  Req: {row.required_qty}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ width: 90, textAlign: "right" }}>
                  Avail: {row.available_qty}
                </Typography>
                <TextField
                  size="small"
                  label="To Purchase"
                  type="number"
                  sx={{ width: 130 }}
                  value={row.to_purchase_qty}
                  onChange={(e) => updateReviewQty(idx, e.target.value)}
                />
              </Stack>
            ))}
            {reviewRows.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                No items to include.
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReviewOpen(false)}>Cancel</Button>
          <Button
            startIcon={<PictureAsPdfIcon />}
            variant="outlined"
            disabled={reviewRows.length === 0 || downloading}
            onClick={() => handleDownload("pdf")}
          >
            Save as PDF
          </Button>
          <Button
            startIcon={<GridOnIcon />}
            variant="contained"
            disabled={reviewRows.length === 0 || downloading}
            onClick={() => handleDownload("excel")}
          >
            Save as Excel
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
