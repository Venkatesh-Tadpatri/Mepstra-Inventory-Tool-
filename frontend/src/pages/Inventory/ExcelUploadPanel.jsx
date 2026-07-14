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
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Alert from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import IconButton from "@mui/material/IconButton";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import UploadFileIcon from "@mui/icons-material/UploadFile";

import BarcodeScannerDialog from "../../components/common/BarcodeScannerDialog";
import FileDropzone from "../../components/common/FileDropzone";
import {
  downloadItemTemplate,
  useParseExcelInventory,
  useConfirmExcelUpload,
} from "../../api/inventory";

export default function ExcelUploadPanel() {
  const parseExcel = useParseExcelInventory();
  const confirmUpload = useConfirmExcelUpload();

  const [file, setFile] = useState(null);
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [snackbar, setSnackbar] = useState(null);
  const [scanRowIdx, setScanRowIdx] = useState(null);

  async function handleParse() {
    setError("");
    if (!file) {
      setError("Please choose an Excel/CSV file first.");
      return;
    }
    try {
      const data = await parseExcel.mutateAsync(file);
      setItems(
        data.items.map((it) => ({
          item_code: it.item_code,
          description: it.description,
          uom: it.uom,
          rate: it.rate,
          reorder_level: it.reorder_level,
          barcode: it.barcode || "",
          brand: it.brand || "",
        }))
      );
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to read this file.");
    }
  }

  function updateRow(idx, field, value) {
    setItems((rows) => rows.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  }

  function removeRow(idx) {
    setItems((rows) => rows.filter((_, i) => i !== idx));
  }

  function handleScanForRow(code) {
    if (scanRowIdx !== null) updateRow(scanRowIdx, "barcode", code);
    setScanRowIdx(null);
  }

  async function handleUpload() {
    setError("");
    if (!items?.length) {
      setError("No items to upload.");
      return;
    }
    try {
      const data = await confirmUpload.mutateAsync({
        file,
        items: items.map((it) => ({
          item_code: it.item_code,
          description: it.description,
          uom: it.uom || "Nos",
          rate: Number(it.rate) || 0,
          reorder_level: Number(it.reorder_level) || 0,
          barcode: it.barcode || null,
          brand: it.brand || null,
        })),
      });
      setSnackbar({
        severity: "success",
        message: `${data.created} item(s) created, ${data.updated} updated out of ${data.total_rows} row(s).`,
      });
      setItems(null);
      setFile(null);
    } catch (err) {
      const message = err.response?.data?.detail || "Failed to upload these items to inventory.";
      setError(message);
      setSnackbar({ severity: "error", message });
    }
  }

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" mb={3}>
        Upload an Inventory Excel/CSV file to bulk fetch part number, description, UOM, rate,
        reorder level, barcode and brand — review the fetched items below, then upload them into
        Inventory Master.
      </Typography>

      <Paper sx={{ p: 3, mb: 3 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Button
          startIcon={<DownloadIcon />}
          variant="text"
          size="small"
          onClick={() => downloadItemTemplate()}
          sx={{ mb: 2 }}
        >
          Download Excel Template
        </Button>

        <Grid container spacing={2}>
          <Grid item xs={12} md={7}>
            <FileDropzone
              file={file}
              onFileSelected={setFile}
              label="Drag & drop your inventory Excel/CSV here, or click to browse"
              hint="Expected columns: Part Number, Item Description, UOM, Rate, Reorder Level, Barcode, Brand"
            />
          </Grid>
          <Grid item xs={12} md={5}>
            <Stack spacing={2} justifyContent="center" height="100%">
              <Button
                variant="contained"
                startIcon={<UploadFileIcon />}
                onClick={handleParse}
                disabled={parseExcel.isPending}
              >
                {parseExcel.isPending ? "Fetching items..." : "Fetch Items from Excel"}
              </Button>
            </Stack>
          </Grid>
        </Grid>
      </Paper>

      {items && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="subtitle2" color="text.secondary" mb={1}>
            Fetched materials — review and correct before uploading
          </Typography>

          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Part Number</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>UOM</TableCell>
                <TableCell align="right">Rate</TableCell>
                <TableCell align="right">Reorder Level</TableCell>
                <TableCell>Barcode</TableCell>
                <TableCell>Brand</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((row, idx) => (
                <TableRow key={idx} hover>
                  <TableCell>
                    <TextField
                      size="small"
                      variant="standard"
                      value={row.item_code}
                      onChange={(e) => updateRow(idx, "item_code", e.target.value)}
                    />
                  </TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      variant="standard"
                      fullWidth
                      value={row.description}
                      onChange={(e) => updateRow(idx, "description", e.target.value)}
                    />
                  </TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      variant="standard"
                      value={row.uom}
                      onChange={(e) => updateRow(idx, "uom", e.target.value)}
                      sx={{ width: 70 }}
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
                    />
                  </TableCell>
                  <TableCell align="right">
                    <TextField
                      size="small"
                      variant="standard"
                      type="number"
                      value={row.reorder_level}
                      onChange={(e) => updateRow(idx, "reorder_level", e.target.value)}
                      sx={{ width: 90 }}
                    />
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <TextField
                        size="small"
                        variant="standard"
                        placeholder="-"
                        value={row.barcode}
                        onChange={(e) => updateRow(idx, "barcode", e.target.value)}
                        sx={{ width: 110 }}
                      />
                      <IconButton size="small" onClick={() => setScanRowIdx(idx)}>
                        <QrCodeScannerIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      variant="standard"
                      placeholder="-"
                      value={row.brand}
                      onChange={(e) => updateRow(idx, "brand", e.target.value)}
                      sx={{ width: 100 }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <IconButton size="small" onClick={() => removeRow(idx)} title="Remove">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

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

      <BarcodeScannerDialog
        open={scanRowIdx !== null}
        onClose={() => setScanRowIdx(null)}
        onDetected={handleScanForRow}
        title="Scan Barcode"
      />
    </Box>
  );
}
