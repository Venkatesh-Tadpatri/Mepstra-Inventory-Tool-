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
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import AddPhotoAlternateIcon from "@mui/icons-material/AddPhotoAlternate";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useQueryClient } from "@tanstack/react-query";

import FileDropzone from "../../components/common/FileDropzone";
import { useLocations } from "../../api/inventory";
import { useExtractBillPhoto, useConfirmLocalPurchase } from "../../api/localPurchase";
import { brand } from "../../theme";

const COMMODITY_OPTIONS = ["Electrical", "Mechanical", "Automation"];

const IMAGE_ACCEPT = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

const BLANK_ROW = { material_name: "", description: "", qty: "", rate: "", brand: "", commodity: "" };

function blankPreview() {
  return {
    vendor: "",
    vendor_location: "",
    purchase_date: new Date().toISOString().slice(0, 10),
    payment_status: "PAID",
    paid_amount: 0,
    items: [],
  };
}

export default function LocalPurchaseUpload() {
  const queryClient = useQueryClient();
  const { data: locations } = useLocations();
  const extractBill = useExtractBillPhoto();
  const confirmPurchase = useConfirmLocalPurchase();

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(blankPreview());
  const [locationId, setLocationId] = useState("");
  const [error, setError] = useState("");
  const [snackbar, setSnackbar] = useState(null);

  function handleRefresh() {
    setFile(null);
    setPreview(blankPreview());
    setLocationId("");
    setError("");
    queryClient.invalidateQueries({ queryKey: ["items"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    queryClient.invalidateQueries({ queryKey: ["upload-history"] });
  }

  async function handleExtract() {
    setError("");
    if (!file) {
      setError("Please choose a photo of the bill first.");
      return;
    }
    try {
      const data = await extractBill.mutateAsync(file);
      setPreview((p) => ({
        ...p,
        vendor: data.vendor || p.vendor,
        vendor_location: data.vendor_location || p.vendor_location,
        purchase_date: data.purchase_date || p.purchase_date,
        items: [
          ...p.items,
          ...data.items.map((it) => ({
            material_name: it.material_name,
            description: "",
            qty: it.qty,
            rate: it.rate,
            brand: "",
            commodity: "",
          })),
        ],
      }));
      if (!locationId) setLocationId(locations?.[0]?.id || "");
    } catch (err) {
      setError(err.response?.data?.detail || "Could not read this bill. Try a clearer photo, or enter items manually below.");
    }
  }

  function addRow() {
    setPreview((p) => ({ ...p, items: [...p.items, { ...BLANK_ROW }] }));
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

  const grandTotal = preview.items.reduce((sum, row) => sum + (Number(row.qty) || 0) * (Number(row.rate) || 0), 0);

  function formatINR(value) {
    return `Rs. ${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  async function handleSave() {
    setError("");
    if (!locationId) {
      setError("Please select a location to receive this stock.");
      return;
    }
    if (!preview.items.length) {
      setError("No items to save. Extract from a photo or add rows manually.");
      return;
    }
    try {
      const data = await confirmPurchase.mutateAsync({
        file,
        payload: {
          location_id: Number(locationId),
          vendor: preview.vendor || null,
          vendor_location: preview.vendor_location || null,
          purchase_date: preview.purchase_date || null,
          payment_status: preview.payment_status,
          paid_amount: Number(preview.paid_amount) || 0,
          items: preview.items.map((it) => ({
            material_name: it.material_name,
            description: it.description,
            qty: Number(it.qty) || 0,
            rate: Number(it.rate) || 0,
            brand: it.brand || null,
            commodity: it.commodity || null,
          })),
        },
      });
      setSnackbar({
        severity: "success",
        message: `${data.created} item(s) created, ${data.updated} updated, stock received for ${data.total_rows} line(s).`,
      });
      setPreview(blankPreview());
      setFile(null);
    } catch (err) {
      const message = err.response?.data?.detail || "Failed to save these items to inventory.";
      setError(message);
      setSnackbar({ severity: "error", message });
    }
  }

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2} mb={3}>
        <Typography variant="body2" color="text.secondary">
          Bought materials from the local market with a handwritten bill? Photograph it and let AI
          read out the material name, quantity and price — or just type them in manually below.
          Review and correct before saving into Inventory Master as stock received.
        </Typography>
        <Button variant="outlined" size="small" startIcon={<RefreshIcon />} onClick={handleRefresh} sx={{ flexShrink: 0 }}>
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
              accept={IMAGE_ACCEPT}
              label="Drag & drop a photo of the handwritten bill here, or click to browse"
              hint="Supported: JPEG, PNG, WEBP photos of the bill"
            />
          </Grid>
          <Grid item xs={12} md={5}>
            <Stack spacing={2} justifyContent="center" height="100%">
              <Button
                variant="contained"
                startIcon={<AddPhotoAlternateIcon />}
                onClick={handleExtract}
                disabled={extractBill.isPending}
              >
                {extractBill.isPending ? "Reading bill..." : "Extract Items from Photo"}
              </Button>
              <Button variant="outlined" startIcon={<AddCircleOutlineIcon />} onClick={addRow}>
                Add Row Manually
              </Button>
            </Stack>
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Grid container spacing={2} mb={2}>
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              label="Purchased From (Local Shop / Market)"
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
              placeholder="Not on the bill? Type it in"
              size="small"
              fullWidth
              value={preview.vendor_location}
              onChange={(e) => setPreview((p) => ({ ...p, vendor_location: e.target.value }))}
            />
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <TextField
              label="Purchase Date"
              type="date"
              size="small"
              fullWidth
              value={preview.purchase_date}
              onChange={(e) => setPreview((p) => ({ ...p, purchase_date: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <TextField
              select
              label="Payment Status"
              size="small"
              fullWidth
              value={preview.payment_status}
              onChange={(e) => setPreview((p) => ({ ...p, payment_status: e.target.value }))}
            >
              <MenuItem value="PAID">Paid</MenuItem>
              <MenuItem value="PARTIAL">Partial</MenuItem>
              <MenuItem value="PENDING">Pending</MenuItem>
            </TextField>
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
          Materials — review and correct before saving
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
                <TableCell sx={{ minWidth: 190 }}>Material Name</TableCell>
                <TableCell sx={{ minWidth: 170 }}>Description</TableCell>
                <TableCell align="right" sx={{ width: 90 }}>Qty</TableCell>
                <TableCell align="right" sx={{ width: 110 }}>Price</TableCell>
                <TableCell align="right" sx={{ width: 130 }}>Total</TableCell>
                <TableCell sx={{ minWidth: 120 }}>Brand</TableCell>
                <TableCell sx={{ minWidth: 140 }}>Commodity</TableCell>
                <TableCell align="right" sx={{ width: 70 }}>Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {preview.items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9}>
                    <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                      No items yet — extract from a photo, or add a row manually.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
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
                      value={row.material_name}
                      onChange={(e) => updateRow(idx, "material_name", e.target.value)}
                      InputProps={{ disableUnderline: true }}
                      sx={{ "& .MuiInputBase-input": { color: brand.blue, fontWeight: 700 } }}
                    />
                  </TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      variant="standard"
                      fullWidth
                      multiline
                      placeholder="-"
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
                      fullWidth
                      inputProps={{ style: { textAlign: "right" } }}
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
                      fullWidth
                      inputProps={{ style: { textAlign: "right" } }}
                      InputProps={{ disableUnderline: true }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight={700} sx={{ color: brand.green }}>
                      {formatINR((Number(row.qty) || 0) * (Number(row.rate) || 0))}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ minWidth: 120 }}>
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
                      select
                      size="small"
                      variant="standard"
                      fullWidth
                      value={row.commodity}
                      onChange={(e) => updateRow(idx, "commodity", e.target.value)}
                      InputProps={{ disableUnderline: true }}
                      SelectProps={{ displayEmpty: true }}
                    >
                      <MenuItem value="">
                        <em>-</em>
                      </MenuItem>
                      {COMMODITY_OPTIONS.map((option) => (
                        <MenuItem key={option} value={option}>
                          {option}
                        </MenuItem>
                      ))}
                    </TextField>
                  </TableCell>
                  <TableCell align="right" sx={{ pt: 1.5 }}>
                    <IconButton size="small" onClick={() => removeRow(idx)} title="Remove">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
              {preview.items.length > 0 && (
                <TableRow sx={{ "& td": { borderTop: "2px solid rgba(13,27,76,0.12)", borderBottom: "none" } }}>
                  <TableCell colSpan={4} />
                  <TableCell align="right">
                    <Typography variant="subtitle2" fontWeight={700}>
                      Grand Total
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="subtitle2" fontWeight={800} sx={{ color: brand.navy }}>
                      {formatINR(grandTotal)}
                    </Typography>
                  </TableCell>
                  <TableCell colSpan={3} />
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" mt={2}>
          <Button variant="outlined" startIcon={<AddCircleOutlineIcon />} onClick={addRow}>
            Add Row
          </Button>
          <Button variant="contained" color="success" onClick={handleSave} disabled={confirmPurchase.isPending}>
            {confirmPurchase.isPending ? "Saving..." : "Save to Inventory"}
          </Button>
          {preview.items.length > 0 && (
            <Typography variant="body2" color="text.secondary">
              {preview.items.length} item{preview.items.length === 1 ? "" : "s"} · Total {formatINR(grandTotal)}
            </Typography>
          )}
        </Stack>
      </Paper>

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
