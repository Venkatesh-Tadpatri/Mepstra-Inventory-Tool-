import { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Alert from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import ToggleButton from "@mui/material/ToggleButton";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import DeleteIcon from "@mui/icons-material/Delete";
import LocalPrintshopIcon from "@mui/icons-material/LocalPrintshop";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useQueryClient } from "@tanstack/react-query";

import BarcodeScannerDialog from "../../components/common/BarcodeScannerDialog";
import FileDropzone from "../../components/common/FileDropzone";
import { useLocations, useParseInvoice, useConfirmInvoiceUpload } from "../../api/inventory";
import { openReportWithBody } from "../../api/reports";
import { brand } from "../../theme";

const PDF_ACCEPT = { "application/pdf": [".pdf"] };

export default function InvoiceUploadPanel() {
  const queryClient = useQueryClient();
  const { data: locations } = useLocations();
  const parseInvoice = useParseInvoice();
  const confirmUpload = useConfirmInvoiceUpload();

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [locationId, setLocationId] = useState("");
  const [error, setError] = useState("");
  const [snackbar, setSnackbar] = useState(null);
  const [scanRowIdx, setScanRowIdx] = useState(null);
  const [labelKind, setLabelKind] = useState("barcode");
  const [printingLabels, setPrintingLabels] = useState(false);
  const [labelReview, setLabelReview] = useState(null);

  function handleRefresh() {
    setFile(null);
    setPreview(null);
    setLocationId("");
    setError("");
    queryClient.invalidateQueries({ queryKey: ["items"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    queryClient.invalidateQueries({ queryKey: ["upload-history"] });
  }

  async function handleParse() {
    setError("");
    if (!file) {
      setError("Please choose an invoice PDF first.");
      return;
    }
    try {
      const data = await parseInvoice.mutateAsync(file);
      const invoiceDate = data.invoice_date || new Date().toISOString().slice(0, 10);
      setPreview({
        vendor: data.vendor || "",
        vendor_location: data.vendor_location || "",
        invoice_no: data.invoice_no || "",
        invoice_date: invoiceDate,
        po_number: "",
        payment_status: "PENDING",
        credit_period_days: 0,
        paid_amount: 0,
        total_amount: data.total_amount ?? "",
        items: data.items.map((it) => ({
          part_number: it.part_number,
          description: it.description,
          qty: it.qty,
          rate: it.rate,
          brand: it.brand || "",
          commodity: "",
          batch: "",
          manufacturing_date: invoiceDate,
          serial_numbers: it.serial_numbers || [],
        })),
      });
      setLocationId(locations?.[0]?.id || "");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to parse this invoice.");
    }
  }

  function updateRow(idx, field, value) {
    setPreview((p) => ({
      ...p,
      items: p.items.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    }));
  }

  function removeRow(idx) {
    setPreview((p) => ({ ...p, items: p.items.filter((_, i) => i !== idx) }));
  }

  function handleScanForRow(code) {
    if (scanRowIdx !== null) updateRow(scanRowIdx, "part_number", code);
    setScanRowIdx(null);
  }

  function handleOpenLabelReview() {
    if (!preview?.items?.length) return;
    const rows = preview.items
      .filter((it) => it.part_number?.trim())
      .map((it) => ({
        item_code: it.part_number.trim(),
        description: it.description || "",
        rate: Number(it.rate) || 0,
        qty: Math.max(1, Number(it.qty) || 1),
        date: it.manufacturing_date || "",
      }));
    if (!rows.length) {
      setSnackbar({ severity: "error", message: "No items with a part number to print labels for." });
      return;
    }
    setLabelReview(rows);
  }

  function updateLabelReviewQty(idx, value) {
    setLabelReview((rows) => rows.map((row, i) => (i === idx ? { ...row, qty: value } : row)));
  }

  function updateLabelReviewDate(idx, value) {
    setLabelReview((rows) => rows.map((row, i) => (i === idx ? { ...row, date: value } : row)));
  }

  async function handleConfirmPrintLabels() {
    setPrintingLabels(true);
    try {
      // Opens the label sheet in a new tab so it can be reviewed before printing, rather
      // than silently saving a file.
      await openReportWithBody("/reports/labels/preview.pdf", {
        items: labelReview.map((row) => ({ ...row, qty: Math.max(1, Number(row.qty) || 1) })),
        kind: labelKind,
      });
      setLabelReview(null);
    } catch (err) {
      setSnackbar({ severity: "error", message: "Could not generate labels for these items." });
    } finally {
      setPrintingLabels(false);
    }
  }

  async function handleUpload() {
    setError("");
    if (!locationId) {
      setError("Please select a location to receive this stock.");
      return;
    }
    if (!preview?.items?.length) {
      setError("No items to upload.");
      return;
    }
    try {
      const data = await confirmUpload.mutateAsync({
        file,
        payload: {
          location_id: Number(locationId),
          vendor: preview.vendor,
          vendor_location: preview.vendor_location || null,
          invoice_no: preview.invoice_no,
          invoice_date: preview.invoice_date || null,
          po_number: preview.po_number || null,
          payment_status: preview.payment_status,
          credit_period_days: Number(preview.credit_period_days) || 0,
          paid_amount: Number(preview.paid_amount) || 0,
          total_amount: preview.total_amount === "" ? null : Number(preview.total_amount),
          items: preview.items.map((it) => ({
            part_number: it.part_number,
            description: it.description,
            qty: Number(it.qty) || 0,
            rate: Number(it.rate) || 0,
            brand: it.brand || null,
            commodity: it.commodity || null,
            batch: it.batch || null,
            manufacturing_date: it.manufacturing_date || null,
          })),
        },
      });
      setSnackbar({
        severity: "success",
        message: `${data.created} item(s) created, ${data.updated} updated, stock received for ${data.total_rows} line(s).`,
      });
      setPreview(null);
      setFile(null);
    } catch (err) {
      const message = err.response?.data?.detail || "Failed to upload these items to inventory.";
      setError(message);
      setSnackbar({ severity: "error", message });
    }
  }

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2} mb={3}>
        <Typography variant="body2" color="text.secondary">
          Upload a purchase invoice (PDF) to auto-fetch part number, description, quantity, rate and
          brand (if mentioned) — review the fetched items below, then upload them into Inventory
          Master and add the quantities as stock received.
        </Typography>
        <Button
          variant="outlined"
          size="small"
          startIcon={<RefreshIcon />}
          onClick={handleRefresh}
          sx={{ flexShrink: 0 }}
        >
          Refresh
        </Button>
      </Stack>

      <Paper sx={{ p: 3, mb: 3 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Grid container spacing={2}>
          <Grid item xs={12} md={7}>
            <FileDropzone
              file={file}
              onFileSelected={setFile}
              accept={PDF_ACCEPT}
              label="Drag & drop your invoice PDF here, or click to browse"
              hint="Supported: vendor tax invoices (PDF) with an itemized table"
            />
          </Grid>
          <Grid item xs={12} md={5}>
            <Stack spacing={2} justifyContent="center" height="100%">
              <Button
                variant="contained"
                startIcon={<ReceiptLongIcon />}
                onClick={handleParse}
                disabled={parseInvoice.isPending}
              >
                {parseInvoice.isPending ? "Fetching items..." : "Fetch Items from Invoice"}
              </Button>
            </Stack>
          </Grid>
        </Grid>
      </Paper>

      {preview && (
        <Paper sx={{ p: 3 }}>
          <Grid container spacing={2} mb={2}>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                label="Purchased From (Vendor)"
                size="small"
                fullWidth
                value={preview.vendor}
                onChange={(e) => setPreview((p) => ({ ...p, vendor: e.target.value }))}
                InputProps={{ sx: { fontWeight: 600 } }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                label="Vendor Location"
                placeholder="Not on the invoice? Type it in"
                size="small"
                fullWidth
                value={preview.vendor_location}
                onChange={(e) => setPreview((p) => ({ ...p, vendor_location: e.target.value }))}
              />
            </Grid>
            <Grid item xs={6} sm={3} md={2}>
              <TextField
                label="Invoice No."
                size="small"
                fullWidth
                value={preview.invoice_no}
                onChange={(e) => setPreview((p) => ({ ...p, invoice_no: e.target.value }))}
              />
            </Grid>
            <Grid item xs={6} sm={3} md={2}>
              <TextField
                label="Invoice Date"
                type="date"
                size="small"
                fullWidth
                value={preview.invoice_date}
                onChange={(e) => setPreview((p) => ({ ...p, invoice_date: e.target.value }))}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={6} sm={3} md={2}>
              <TextField
                label="Total Amount"
                type="number"
                size="small"
                fullWidth
                value={preview.total_amount}
                onChange={(e) => setPreview((p) => ({ ...p, total_amount: e.target.value }))}
                InputProps={{ sx: { fontWeight: 700 } }}
                helperText="From the invoice's printed total"
              />
            </Grid>
            <Grid item xs={6} sm={3} md={2}>
              <TextField
                label="PO Number"
                size="small"
                fullWidth
                value={preview.po_number}
                onChange={(e) => setPreview((p) => ({ ...p, po_number: e.target.value }))}
              />
            </Grid>
            <Grid item xs={6} sm={3} md={1.5}>
              <TextField
                select
                label="Payment Status"
                size="small"
                fullWidth
                value={preview.payment_status}
                onChange={(e) => setPreview((p) => ({ ...p, payment_status: e.target.value }))}
              >
                <MenuItem value="PENDING">Pending</MenuItem>
                <MenuItem value="PARTIAL">Partial</MenuItem>
                <MenuItem value="PAID">Paid</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={6} sm={3} md={1.5}>
              <TextField
                label="Credit Days"
                type="number"
                size="small"
                fullWidth
                value={preview.credit_period_days}
                onChange={(e) => setPreview((p) => ({ ...p, credit_period_days: e.target.value }))}
              />
            </Grid>
            <Grid item xs={6} sm={3} md={2}>
              <TextField
                label="Paid Amount"
                type="number"
                size="small"
                fullWidth
                value={preview.paid_amount}
                onChange={(e) => setPreview((p) => ({ ...p, paid_amount: e.target.value }))}
              />
            </Grid>
            <Grid item xs={6} sm={3} md={2}>
              <TextField
                select
                label="Receive Stock At"
                size="small"
                fullWidth
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
              >
                {locations?.map((loc) => (
                  <MenuItem key={loc.id} value={loc.id}>
                    {loc.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          </Grid>

          <Typography variant="subtitle2" color="text.secondary" mb={1}>
            Fetched materials — review and correct before uploading
          </Typography>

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
                  <TableCell sx={{ minWidth: 160 }}>Part Number</TableCell>
                  <TableCell sx={{ minWidth: 220 }}>Description</TableCell>
                  <TableCell align="right">Qty</TableCell>
                  <TableCell align="right">Rate</TableCell>
                  <TableCell>Brand</TableCell>
                  <TableCell>Commodity</TableCell>
                  <TableCell>Batch</TableCell>
                  <TableCell>Mfg Date</TableCell>
                  <TableCell sx={{ minWidth: 180 }}>Serial Nos.</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {preview.items.map((row, idx) => (
                  <TableRow
                    key={idx}
                    hover
                    sx={{
                      bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                      "& td": { verticalAlign: "top", py: 1.75, borderColor: "rgba(13,27,76,0.08)" },
                    }}
                  >
                    <TableCell sx={{ pt: 2.25 }}>{idx + 1}</TableCell>
                    <TableCell>
                      <Stack direction="row" alignItems="center" spacing={0.5}>
                        <TextField
                          size="small"
                          variant="standard"
                          fullWidth
                          multiline
                          value={row.part_number}
                          onChange={(e) => updateRow(idx, "part_number", e.target.value)}
                          InputProps={{ disableUnderline: true }}
                          sx={{ "& .MuiInputBase-input": { color: brand.blue, fontWeight: 700 } }}
                        />
                        <IconButton size="small" onClick={() => setScanRowIdx(idx)}>
                          <QrCodeScannerIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                      {row.serial_numbers?.length > 0 && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ whiteSpace: "pre-wrap", maxWidth: 180, display: "block", lineHeight: 1.8, mt: 0.5 }}
                        >
                          {row.serial_numbers.join(", ")}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <TextField
                        size="small"
                        variant="standard"
                        fullWidth
                        multiline
                        value={row.description}
                        onChange={(e) => updateRow(idx, "description", e.target.value)}
                        InputProps={{ disableUnderline: true }}
                        sx={{ "& .MuiInputBase-root": { lineHeight: 1.6 } }}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <TextField
                        size="small"
                        variant="standard"
                        type="number"
                        value={row.qty}
                        onChange={(e) => updateRow(idx, "qty", e.target.value)}
                        sx={{ width: 80 }}
                        InputProps={{ disableUnderline: true }}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <TextField
                        size="small"
                        variant="standard"
                        type="number"
                        value={row.rate}
                        onChange={(e) => updateRow(idx, "rate", e.target.value)}
                        sx={{ width: 90 }}
                        InputProps={{ disableUnderline: true }}
                      />
                    </TableCell>
                    <TableCell sx={{ minWidth: 130 }}>
                      <TextField
                        size="small"
                        variant="standard"
                        fullWidth
                        multiline
                        placeholder="-"
                        value={row.brand}
                        onChange={(e) => updateRow(idx, "brand", e.target.value)}
                        InputProps={{ disableUnderline: true }}
                      />
                    </TableCell>
                    <TableCell sx={{ minWidth: 130 }}>
                      <TextField
                        size="small"
                        variant="standard"
                        fullWidth
                        placeholder="Electrical"
                        value={row.commodity}
                        onChange={(e) => updateRow(idx, "commodity", e.target.value)}
                        InputProps={{ disableUnderline: true }}
                      />
                    </TableCell>
                    <TableCell sx={{ minWidth: 110 }}>
                      <TextField
                        size="small"
                        variant="standard"
                        fullWidth
                        value={row.batch}
                        onChange={(e) => updateRow(idx, "batch", e.target.value)}
                        InputProps={{ disableUnderline: true }}
                      />
                    </TableCell>
                    <TableCell sx={{ minWidth: 140 }}>
                      <TextField
                        size="small"
                        variant="standard"
                        fullWidth
                        type="date"
                        value={row.manufacturing_date}
                        onChange={(e) => updateRow(idx, "manufacturing_date", e.target.value)}
                        InputProps={{ disableUnderline: true }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ whiteSpace: "pre-wrap", maxWidth: 180, display: "block", lineHeight: 1.8 }}
                      >
                        {row.serial_numbers?.length ? row.serial_numbers.join(", ") : "—"}
                      </Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ pt: 1.5 }}>
                      <IconButton size="small" onClick={() => removeRow(idx)} title="Remove">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" mt={2}>
            <Button
              variant="contained"
              color="success"
              onClick={handleUpload}
              disabled={confirmUpload.isPending}
            >
              {confirmUpload.isPending ? "Uploading..." : "Upload to Inventory"}
            </Button>

            <Button
              variant="outlined"
              startIcon={<LocalPrintshopIcon />}
              onClick={handleOpenLabelReview}
            >
              Print Labels
            </Button>

            <Typography variant="caption" color="text.secondary">
              Review quantities and Mfg Date, then opens a preview in a new tab — using each item's existing barcode/QR.
            </Typography>
          </Stack>
        </Paper>
      )}

      <Dialog open={Boolean(labelReview)} onClose={() => setLabelReview(null)} maxWidth="md" fullWidth>
        <DialogTitle>Confirm Labels to Print</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Cross-check the quantity and date for each item before printing — one label per unit by default.
          </Typography>
          <TableContainer sx={{ border: "1px solid rgba(13,27,76,0.08)", borderRadius: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ "& th": { bgcolor: brand.navy, color: "#fff", fontWeight: 700, fontSize: 11.5 } }}>
                  <TableCell>Part Number</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell sx={{ width: 150 }}>Mfg Date</TableCell>
                  <TableCell align="right" sx={{ width: 110 }}>Labels</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {labelReview?.map((row, idx) => (
                  <TableRow key={`${row.item_code}-${idx}`} hover>
                    <TableCell sx={{ fontWeight: 700, color: brand.blue }}>{row.item_code}</TableCell>
                    <TableCell sx={{ maxWidth: 220 }}>
                      <Typography variant="body2" noWrap>
                        {row.description || "-"}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <TextField
                        size="small"
                        type="date"
                        value={row.date || ""}
                        onChange={(e) => updateLabelReviewDate(idx, e.target.value)}
                        InputLabelProps={{ shrink: true }}
                        fullWidth
                      />
                    </TableCell>
                    <TableCell align="right">
                      <TextField
                        size="small"
                        type="number"
                        value={row.qty}
                        onChange={(e) => updateLabelReviewQty(idx, e.target.value)}
                        inputProps={{ min: 1, style: { textAlign: "right" } }}
                        sx={{ width: 80 }}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Stack direction="row" justifyContent="space-between" alignItems="center" mt={2}>
            <ToggleButtonGroup size="small" exclusive value={labelKind} onChange={(_, v) => v && setLabelKind(v)}>
              <ToggleButton value="barcode">Barcode</ToggleButton>
              <ToggleButton value="qr">QR Code</ToggleButton>
            </ToggleButtonGroup>
            <Typography variant="body2" fontWeight={700}>
              Total labels: {labelReview?.reduce((sum, row) => sum + (Math.max(1, Number(row.qty) || 1)), 0) || 0}
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setLabelReview(null)}>Cancel</Button>
          <Button variant="contained" startIcon={<LocalPrintshopIcon />} onClick={handleConfirmPrintLabels} disabled={printingLabels}>
            {printingLabels ? "Generating..." : "Print"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snackbar)}
        autoHideDuration={6000}
        onClose={() => setSnackbar(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        {snackbar && (
          <Alert severity={snackbar.severity} onClose={() => setSnackbar(null)} sx={{ width: "100%" }}>
            {snackbar.message}
          </Alert>
        )}
      </Snackbar>

      <BarcodeScannerDialog
        open={scanRowIdx !== null}
        onClose={() => setScanRowIdx(null)}
        onDetected={handleScanForRow}
        title="Scan Part Number"
      />
    </Box>
  );
}
