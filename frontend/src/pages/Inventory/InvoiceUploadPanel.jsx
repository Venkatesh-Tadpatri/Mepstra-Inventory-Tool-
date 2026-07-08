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
import DeleteIcon from "@mui/icons-material/Delete";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useQueryClient } from "@tanstack/react-query";

import FileDropzone from "../../components/common/FileDropzone";
import { useLocations, useParseInvoice, useConfirmInvoiceUpload } from "../../api/inventory";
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
      setPreview({
        vendor: data.vendor || "",
        invoice_no: data.invoice_no || "",
        items: data.items.map((it) => ({
          part_number: it.part_number,
          description: it.description,
          qty: it.qty,
          rate: it.rate,
          brand: it.brand || "",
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
          invoice_no: preview.invoice_no,
          items: preview.items.map((it) => ({
            part_number: it.part_number,
            description: it.description,
            qty: Number(it.qty) || 0,
            rate: Number(it.rate) || 0,
            brand: it.brand || null,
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
          <Stack direction="row" spacing={2} flexWrap="wrap" mb={2}>
            <TextField
              label="Purchased From (Vendor)"
              size="small"
              value={preview.vendor}
              onChange={(e) => setPreview((p) => ({ ...p, vendor: e.target.value }))}
              sx={{ minWidth: 260 }}
            />
            <TextField
              label="Invoice No."
              size="small"
              value={preview.invoice_no}
              onChange={(e) => setPreview((p) => ({ ...p, invoice_no: e.target.value }))}
              sx={{ minWidth: 180 }}
            />
            <TextField
              select
              label="Receive Stock At"
              size="small"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              sx={{ minWidth: 200 }}
            >
              {locations?.map((loc) => (
                <MenuItem key={loc.id} value={loc.id}>
                  {loc.name}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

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

          <Button
            variant="contained"
            color="success"
            sx={{ mt: 2 }}
            onClick={handleUpload}
            disabled={confirmUpload.isPending}
          >
            {confirmUpload.isPending ? "Uploading..." : "Upload to Inventory"}
          </Button>
        </Paper>
      )}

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
    </Box>
  );
}
