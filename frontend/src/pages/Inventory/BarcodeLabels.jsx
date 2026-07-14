import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import ToggleButton from "@mui/material/ToggleButton";
import Button from "@mui/material/Button";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Checkbox from "@mui/material/Checkbox";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import SearchIcon from "@mui/icons-material/Search";
import LocalPrintshopIcon from "@mui/icons-material/LocalPrintshop";
import QrCode2Icon from "@mui/icons-material/QrCode2";

import { useItems } from "../../api/inventory";
import { openReportWithBody } from "../../api/reports";
import SymbolImage from "../../components/common/SymbolImage";
import { brand } from "../../theme";

export default function BarcodeLabels() {
  const { data: items, isLoading } = useItems();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("barcode");
  const [selected, setSelected] = useState({});
  const [printing, setPrinting] = useState(false);
  const [error, setError] = useState("");

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items || [];
    if (!q) return list;
    return list.filter((i) => `${i.item_code} ${i.description}`.toLowerCase().includes(q));
  }, [items, search]);

  const selectedIds = Object.keys(selected).filter((id) => selected[id]?.checked);
  const previewId = selectedIds[0] ? Number(selectedIds[0]) : null;
  const previewItem = previewId ? (items || []).find((i) => i.id === previewId) : null;
  const previewCode = previewItem ? (kind === "qr" ? previewItem.qr_code : previewItem.barcode) : null;

  function toggleRow(item) {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[item.id]?.checked) {
        delete next[item.id];
      } else {
        next[item.id] = { checked: true, qty: next[item.id]?.qty || 1 };
      }
      return next;
    });
  }

  function setQty(itemId, qty) {
    setSelected((prev) => ({
      ...prev,
      [itemId]: { checked: true, qty: Math.max(1, Number(qty) || 1) },
    }));
  }

  async function handlePrint() {
    setError("");
    const payloadItems = selectedIds.map((id) => ({
      item_id: Number(id),
      qty: selected[id]?.qty || 1,
    }));
    if (payloadItems.length === 0) {
      setError("Select at least one item to print.");
      return;
    }
    setPrinting(true);
    try {
      await openReportWithBody("/reports/labels.pdf", {
        items: payloadItems,
        kind,
      });
    } catch (e) {
      setError("Could not generate the label sheet. Please try again.");
    } finally {
      setPrinting(false);
    }
  }

  const totalLabels = selectedIds.reduce((sum, id) => sum + (selected[id]?.qty || 1), 0);

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} mb={2}>
        <LocalPrintshopIcon sx={{ color: brand.blue }} />
        <Typography variant="h5" fontWeight={700}>
          Barcode / QR Label Printing
        </Typography>
      </Stack>

      <Grid container spacing={2}>
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 2, mb: 2 }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}>
              <TextField
                size="small"
                placeholder="Search item code / description..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ minWidth: 260 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
              <ToggleButtonGroup
                size="small"
                exclusive
                value={kind}
                onChange={(_, v) => v && setKind(v)}
              >
                <ToggleButton value="barcode">Barcode</ToggleButton>
                <ToggleButton value="qr">QR Code</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          </Paper>

          <Paper sx={{ p: 2, overflow: "hidden" }}>
            {isLoading ? (
              <Box display="flex" justifyContent="center" py={5}>
                <CircularProgress />
              </Box>
            ) : (
              <TableContainer sx={{ borderRadius: 2, border: "1px solid rgba(13,27,76,0.08)", maxHeight: 560 }}>
                <Table stickyHeader size="small">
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
                      <TableCell padding="checkbox" sx={{ bgcolor: brand.navy }} />
                      <TableCell>Item Code</TableCell>
                      <TableCell>Description</TableCell>
                      <TableCell align="right">Qty to Print</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} align="center" sx={{ py: 5, color: "text.secondary" }}>
                          No items found.
                        </TableCell>
                      </TableRow>
                    )}
                    {rows.map((item, idx) => {
                      const checked = Boolean(selected[item.id]?.checked);
                      return (
                        <TableRow
                          key={item.id}
                          hover
                          selected={checked}
                          sx={{ bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)" }}
                        >
                          <TableCell padding="checkbox">
                            <Checkbox size="small" checked={checked} onChange={() => toggleRow(item)} />
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700, color: brand.blue }}>{item.item_code}</TableCell>
                          <TableCell>{item.description}</TableCell>
                          <TableCell align="right">
                            <TextField
                              size="small"
                              type="number"
                              disabled={!checked}
                              value={selected[item.id]?.qty || 1}
                              onChange={(e) => setQty(item.id, e.target.value)}
                              inputProps={{ min: 1, style: { textAlign: "right" } }}
                              sx={{ width: 90 }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2.5, position: "sticky", top: 16 }}>
            <Stack direction="row" alignItems="center" spacing={1} mb={1.5}>
              <QrCode2Icon sx={{ color: brand.green }} />
              <Typography variant="h6" fontWeight={700}>
                Preview
              </Typography>
            </Stack>
            {previewId ? (
              <Box textAlign="center" sx={{ border: "1px dashed rgba(13,27,76,0.2)", borderRadius: 2, p: 2, mb: 2 }}>
                <SymbolImage itemId={previewId} kind={kind} height={90} />
                {previewCode && kind === "qr" && (
                  <Typography
                    variant="body2"
                    fontFamily="monospace"
                    fontWeight={700}
                    sx={{ mt: 1, color: brand.navy, wordBreak: "break-all" }}
                  >
                    {previewCode}
                  </Typography>
                )}
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                  {kind === "qr"
                    ? "Printed on the label — type this in manually if a scan doesn't read."
                    : "The number under the bars is printed on the label — type it in manually if a scan doesn't read."}
                </Typography>
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary" mb={2}>
                Select an item to preview its label.
              </Typography>
            )}

            <Typography variant="body2" color="text.secondary">
              {selectedIds.length} item(s) selected &middot; {totalLabels} label(s) total
            </Typography>

            {error && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {error}
              </Alert>
            )}

            <Button
              fullWidth
              variant="contained"
              startIcon={<LocalPrintshopIcon />}
              sx={{ mt: 2 }}
              disabled={printing || selectedIds.length === 0}
              onClick={handlePrint}
            >
              {printing ? "Generating..." : "Print Labels"}
            </Button>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
