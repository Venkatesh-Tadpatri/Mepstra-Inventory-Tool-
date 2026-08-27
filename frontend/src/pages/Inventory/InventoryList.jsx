import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import CategoryIcon from "@mui/icons-material/Category";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import EventRepeatIcon from "@mui/icons-material/EventRepeat";
import HistoryIcon from "@mui/icons-material/History";
import LocalPrintshopIcon from "@mui/icons-material/LocalPrintshop";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import SearchIcon from "@mui/icons-material/Search";
import SwapVertIcon from "@mui/icons-material/SwapVert";
import UploadFileIcon from "@mui/icons-material/UploadFile";

import BarcodeScannerDialog from "../../components/common/BarcodeScannerDialog";
import StatusChip from "../../components/common/StatusChip";
import { useAuth } from "../../context/AuthContext";
import { brand } from "../../theme";
import { openReportWithBody } from "../../api/reports";
import {
  useBatchRecommendations,
  useCreateItem,
  useCreateTransaction,
  useDeleteItem,
  useItemInvoiceHistory,
  useItems,
  useLocations,
  useLookupItemByCode,
  useUpdateItem,
} from "../../api/inventory";

const WRITE_ROLES = ["SUPER_ADMIN", "ADMIN", "STORE_MANAGER"];
const STATUS_OPTIONS = ["ALL", "Available", "Shortage", "Out of Stock"];

function BatchHoverCell({ item }) {
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useBatchRecommendations(item.id, { enabled: open });
  const batches = data || [];
  const totalQty = batches.reduce((sum, b) => sum + (b.available_qty || 0), 0);
  const distinctDates = new Set(batches.map((b) => b.purchase_date || "no-date")).size;

  const tooltipContent = !open ? "" : isLoading ? (
    "Loading batches…"
  ) : batches.length === 0 ? (
    "No batch/date history for this item yet."
  ) : (
    <Box sx={{ py: 0.25 }}>
      <Typography variant="caption" sx={{ display: "block", fontWeight: 700, color: "#fff", mb: 0.75 }}>
        {distinctDates <= 1
          ? `All ${totalQty} units received on the same date`
          : `${totalQty} units, split across ${distinctDates} different dates`}
      </Typography>
      <Stack spacing={0.75}>
        {batches.map((b, i) => (
          <Box key={`${b.batch || "no-batch"}-${i}`}>
            <Typography variant="caption" sx={{ display: "block", fontWeight: 700, color: "#fff" }}>
              {b.purchase_date ? new Date(b.purchase_date).toLocaleDateString("en-IN") : "No date"} — Qty {b.available_qty}
              {batches.length > 1 && i === 0 ? " (oldest — issue first)" : ""}
            </Typography>
            <Typography variant="caption" sx={{ display: "block", opacity: 0.85 }}>
              Batch {b.batch || "—"}
              {b.supplier ? ` · ${b.supplier}` : ""}
            </Typography>
          </Box>
        ))}
      </Stack>
    </Box>
  );

  return (
    <Tooltip title={tooltipContent} onOpen={() => setOpen(true)} arrow placement="left">
      <Typography
        variant="body2"
        fontWeight={800}
        sx={{ cursor: "help", textDecoration: "underline dotted", textUnderlineOffset: 3 }}
      >
        {item.available_qty}
      </Typography>
    </Tooltip>
  );
}

const emptyItem = {
  item_code: "",
  description: "",
  uom: "Nos",
  rate: 0,
  reorder_level: 0,
  barcode: "",
  qr_code: "",
  brand: "",
  commodity: "",
  item_type: "STANDARD",
  is_fabricated: false,
  parent_item_id: "",
};

function formatCurrency(value) {
  return `Rs. ${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function InventoryList() {
  const { user } = useAuth();
  const canWrite = WRITE_ROLES.includes(user?.role);
  const { data: items, isLoading } = useItems();
  const { data: locations } = useLocations();
  const createItem = useCreateItem();
  const updateItem = useUpdateItem();
  const deleteItem = useDeleteItem();
  const createTransaction = useCreateTransaction();
  const lookupItemByCode = useLookupItemByCode();

  const [search, setSearch] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanError, setScanError] = useState("");
  const [printingId, setPrintingId] = useState(null);
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [uomFilter, setUomFilter] = useState("ALL");
  const [commodityFilter, setCommodityFilter] = useState("ALL");
  const [itemDialog, setItemDialog] = useState(null);
  const [stockDialog, setStockDialog] = useState(null);
  const [historyItem, setHistoryItem] = useState(null);
  const { data: invoiceHistory } = useItemInvoiceHistory(historyItem?.id);
  const [stockForm, setStockForm] = useState({
    location_id: "",
    type: "IN",
    qty: "",
    reference: "",
    batch: "",
    supplier: "",
    unit_rate: "",
    authorized_person: "",
    requested_by: "",
    approved_by: "",
    issued_by: "",
    received_by: "",
  });

  const uomOptions = useMemo(
    () => Array.from(new Set((items || []).map((i) => i.uom).filter(Boolean))).sort(),
    [items],
  );
  const commodityOptions = useMemo(
    () => Array.from(new Set((items || []).map((i) => i.commodity).filter(Boolean))).sort(),
    [items],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const invoiceTerm = invoiceSearch.trim().toLowerCase();
    return (items || []).filter((item) => {
      const matchesTerm =
        !term ||
        item.item_code.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term) ||
        (item.barcode || "").toLowerCase().includes(term);
      const matchesInvoice =
        !invoiceTerm ||
        (item.last_invoice_no || "").toLowerCase().includes(invoiceTerm) ||
        (item.invoice_no || "").toLowerCase().includes(invoiceTerm);
      const matchesStatus = statusFilter === "ALL" || item.status === statusFilter;
      const matchesUom = uomFilter === "ALL" || item.uom === uomFilter;
      const matchesCommodity = commodityFilter === "ALL" || item.commodity === commodityFilter;
      return matchesTerm && matchesInvoice && matchesStatus && matchesUom && matchesCommodity;
    });
  }, [items, search, invoiceSearch, statusFilter, uomFilter, commodityFilter]);

  const summary = useMemo(
    () => ({
      items: filtered.length,
      value: filtered.reduce((sum, item) => sum + item.rate * item.available_qty, 0),
      low: filtered.filter((item) => item.status !== "Available").length,
      fabricated: filtered.filter((item) => item.is_fabricated).length,
    }),
    [filtered],
  );

  function openCreate() {
    setItemDialog({ mode: "create", form: emptyItem });
  }

  function openEdit(item) {
    setItemDialog({ mode: "edit", form: { ...item, parent_item_id: item.parent_item_id || "" } });
  }

  async function saveItem() {
    const { form, mode } = itemDialog;
    const payload = {
      ...form,
      rate: Number(form.rate || 0),
      reorder_level: Number(form.reorder_level || 0),
      parent_item_id: form.parent_item_id ? Number(form.parent_item_id) : null,
      is_fabricated: Boolean(form.is_fabricated),
    };
    if (mode === "create") await createItem.mutateAsync(payload);
    else await updateItem.mutateAsync({ id: form.id, payload });
    setItemDialog(null);
  }

  function openStock(item) {
    setStockDialog(item);
    setStockForm({
      location_id: locations?.[0]?.id || "",
      type: "IN",
      qty: "",
      reference: "",
      batch: "",
      supplier: "",
      unit_rate: item.rate || "",
      authorized_person: user?.name || "",
      requested_by: "",
      approved_by: "",
      issued_by: "",
      received_by: user?.name || "",
    });
  }

  async function saveStock() {
    await createTransaction.mutateAsync({
      item_id: stockDialog.id,
      location_id: Number(stockForm.location_id),
      type: stockForm.type,
      qty: Number(stockForm.qty),
      reference: stockForm.reference,
      batch: stockForm.batch,
      supplier: stockForm.supplier,
      unit_rate: Number(stockForm.unit_rate || 0),
      authorized_person: stockForm.authorized_person,
      requested_by: stockForm.requested_by,
      approved_by: stockForm.approved_by,
      issued_by: stockForm.issued_by,
      received_by: stockForm.received_by,
    });
    setStockDialog(null);
  }

  async function handleScanDetected(code) {
    setScannerOpen(false);
    try {
      const item = await lookupItemByCode.mutateAsync(code);
      openStock(item);
    } catch (e) {
      setScanError(`No item found for scanned code "${code}".`);
    }
  }

  async function printLabel(item) {
    setPrintingId(item.id);
    try {
      await openReportWithBody("/reports/labels.pdf", {
        items: [{ item_id: item.id, qty: 1 }],
        kind: "barcode",
      });
    } finally {
      setPrintingId(null);
    }
  }

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2} gap={1} flexWrap="wrap">
        <Typography variant="h5" fontWeight={700}>
          Inventory Master
        </Typography>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button component={Link} to="/inventory/transactions" startIcon={<HistoryIcon />} variant="outlined">
            Stock Ledger
          </Button>
          <Button component={Link} to="/inventory/labels" startIcon={<LocalPrintshopIcon />} variant="outlined">
            Print Labels
          </Button>
          {canWrite && (
            <Button component={Link} to="/inventory/upload-invoice" startIcon={<UploadFileIcon />} variant="outlined">
              Upload Inventory
            </Button>
          )}
          {canWrite && (
            <Button startIcon={<QrCodeScannerIcon />} variant="outlined" onClick={() => setScannerOpen(true)}>
              Scan to Stock In/Out
            </Button>
          )}
          {canWrite && (
            <Button startIcon={<AddIcon />} variant="contained" onClick={openCreate}>
              Add Item
            </Button>
          )}
        </Stack>
      </Stack>

      <Paper sx={{ p: 2, overflow: "hidden" }}>
        <Grid container spacing={1.5} mb={2}>
          {[
            { label: "Visible Items", value: summary.items, icon: <CategoryIcon />, color: brand.blue },
            { label: "Stock Value", value: formatCurrency(summary.value), icon: <ReceiptLongIcon />, color: brand.green },
            { label: "Low / Out", value: summary.low, icon: <HistoryIcon />, color: brand.red },
            { label: "Fabricated", value: summary.fabricated, icon: <AccountTreeIcon />, color: brand.orange },
          ].map((card) => (
            <Grid item xs={12} sm={6} md={3} key={card.label}>
              <Card variant="outlined" sx={{ borderRadius: 2 }}>
                <CardContent sx={{ py: 1.5, "&:last-child": { pb: 1.5 } }}>
                  <Stack direction="row" alignItems="center" spacing={1.25}>
                    <Box sx={{ color: card.color, display: "flex" }}>{card.icon}</Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        {card.label}
                      </Typography>
                      <Typography variant="subtitle1" fontWeight={800}>
                        {card.value}
                      </Typography>
                    </Box>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Stack direction="row" spacing={1.5} flexWrap="wrap" mb={2}>
          <TextField
            placeholder="Search part, description, barcode..."
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: 280, flexGrow: 1, maxWidth: 430 }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
          />
          <TextField
            placeholder="Invoice number..."
            size="small"
            value={invoiceSearch}
            onChange={(e) => setInvoiceSearch(e.target.value)}
            sx={{ minWidth: 190 }}
            InputProps={{ startAdornment: <InputAdornment position="start"><ReceiptLongIcon fontSize="small" /></InputAdornment> }}
          />
          <TextField select label="Status" size="small" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} sx={{ minWidth: 160 }}>
            {STATUS_OPTIONS.map((opt) => <MenuItem key={opt} value={opt}>{opt === "ALL" ? "All Statuses" : opt}</MenuItem>)}
          </TextField>
          <TextField select label="Commodity" size="small" value={commodityFilter} onChange={(e) => setCommodityFilter(e.target.value)} sx={{ minWidth: 170 }}>
            <MenuItem value="ALL">All Commodities</MenuItem>
            {commodityOptions.map((commodity) => <MenuItem key={commodity} value={commodity}>{commodity}</MenuItem>)}
          </TextField>
          <TextField select label="UOM" size="small" value={uomFilter} onChange={(e) => setUomFilter(e.target.value)} sx={{ minWidth: 130 }}>
            <MenuItem value="ALL">All UOM</MenuItem>
            {uomOptions.map((uom) => <MenuItem key={uom} value={uom}>{uom}</MenuItem>)}
          </TextField>
        </Stack>

        <TableContainer sx={{ borderRadius: 2, border: "1px solid rgba(13,27,76,0.08)" }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ "& th": { bgcolor: brand.navy, color: "#fff", fontWeight: 700, fontSize: 12, whiteSpace: "nowrap" } }}>
                <TableCell>Part Number</TableCell>
                <TableCell>Commodity</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Brand</TableCell>
                <TableCell>UOM</TableCell>
                <TableCell align="right">Rate</TableCell>
                <TableCell align="right">Available</TableCell>
                <TableCell align="right">Allocated</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Barcode / QR</TableCell>
                <TableCell align="right">Value</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!isLoading && filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={12} align="center" sx={{ py: 5, color: "text.secondary" }}>
                    No items found.
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((item, idx) => (
                <TableRow key={item.id} hover sx={{ bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)" }}>
                  <TableCell><Typography variant="body2" fontWeight={800} sx={{ color: brand.blue }}>{item.item_code}</Typography></TableCell>
                  <TableCell>{item.commodity || "-"}</TableCell>
                  <TableCell>{item.description}</TableCell>
                  <TableCell>{item.brand || "-"}</TableCell>
                  <TableCell>{item.uom}</TableCell>
                  <TableCell align="right">{formatCurrency(item.rate)}</TableCell>
                  <TableCell align="right"><BatchHoverCell item={item} /></TableCell>
                  <TableCell align="right">{item.allocated_qty || 0}</TableCell>
                  <TableCell><StatusChip status={item.status} /></TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <QrCode2Icon fontSize="small" sx={{ color: "text.secondary" }} />
                      <Typography variant="caption">{item.barcode || item.qr_code || "-"}</Typography>
                    </Stack>
                  </TableCell>
                  <TableCell align="right"><Typography variant="body2" fontWeight={800} sx={{ color: brand.green }}>{formatCurrency(item.rate * item.available_qty)}</Typography></TableCell>
                  <TableCell align="center">
                    <Stack direction="row" spacing={0.5} justifyContent="center">
                      <Tooltip title="Batches / FIFO (which batch, which date, first to issue)">
                        <IconButton
                          size="small"
                          component={Link}
                          to={`/inventory/batch-recommendations?item_id=${item.id}`}
                        >
                          <EventRepeatIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Invoice history"><IconButton size="small" onClick={() => setHistoryItem(item)}><ReceiptLongIcon fontSize="small" /></IconButton></Tooltip>
                      {canWrite && (
                        <>
                          <Tooltip title="Stock In/Out"><IconButton size="small" onClick={() => openStock(item)}><SwapVertIcon fontSize="small" /></IconButton></Tooltip>
                          <Tooltip title="Print Label"><IconButton size="small" disabled={printingId === item.id} onClick={() => printLabel(item)}><LocalPrintshopIcon fontSize="small" /></IconButton></Tooltip>
                          <Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(item)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                          <Tooltip title="Delete"><IconButton size="small" onClick={() => deleteItem.mutate(item.id)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                        </>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={Boolean(itemDialog)} onClose={() => setItemDialog(null)} fullWidth maxWidth="md">
        <DialogTitle>{itemDialog?.mode === "create" ? "Add Item" : "Edit Item"}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} mt={0.5}>
            {[
              ["Part Number", "item_code", false],
              ["Description", "description", false],
              ["Brand", "brand", false],
              ["Commodity", "commodity", false],
              ["UOM", "uom", false],
              ["Rate", "rate", true],
              ["Reorder Level", "reorder_level", true],
              ["Barcode", "barcode", false],
              ["QR Code", "qr_code", false],
            ].map(([label, field, numeric]) => (
              <Grid item xs={12} md={field === "description" ? 12 : 6} key={field}>
                <TextField
                  fullWidth
                  label={label}
                  type={numeric ? "number" : "text"}
                  value={itemDialog?.form[field] ?? ""}
                  disabled={field === "item_code" && itemDialog?.mode === "edit"}
                  onChange={(e) => setItemDialog((d) => ({ ...d, form: { ...d.form, [field]: e.target.value } }))}
                />
              </Grid>
            ))}
            <Grid item xs={12} md={6}>
              <TextField select fullWidth label="Item Type" value={itemDialog?.form.item_type || "STANDARD"} onChange={(e) => setItemDialog((d) => ({ ...d, form: { ...d.form, item_type: e.target.value, is_fabricated: e.target.value === "FABRICATED" } }))}>
                <MenuItem value="STANDARD">Standard</MenuItem>
                <MenuItem value="RAW_MATERIAL">Raw Material</MenuItem>
                <MenuItem value="FABRICATED">Fabricated / Built</MenuItem>
                <MenuItem value="CONSUMABLE">Consumable</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField select fullWidth label="Parent Item" value={itemDialog?.form.parent_item_id || ""} onChange={(e) => setItemDialog((d) => ({ ...d, form: { ...d.form, parent_item_id: e.target.value } }))}>
                <MenuItem value="">No parent</MenuItem>
                {(items || []).filter((item) => item.id !== itemDialog?.form.id).map((item) => <MenuItem key={item.id} value={item.id}>{item.item_code} - {item.description}</MenuItem>)}
              </TextField>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setItemDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveItem}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(stockDialog)} onClose={() => setStockDialog(null)} fullWidth maxWidth="md">
        <DialogTitle>Stock In / Out - {stockDialog?.item_code}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} mt={0.5}>
            <Grid item xs={12} md={4}>
              <TextField select fullWidth label="Location" value={stockForm.location_id} onChange={(e) => setStockForm((f) => ({ ...f, location_id: e.target.value }))}>
                {locations?.map((loc) => <MenuItem key={loc.id} value={loc.id}>{loc.name}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField select fullWidth label="Type" value={stockForm.type} onChange={(e) => setStockForm((f) => ({ ...f, type: e.target.value }))}>
                <MenuItem value="IN">Stock In</MenuItem>
                <MenuItem value="OUT">Stock Out</MenuItem>
                <MenuItem value="ADJUST">Adjust Exact Qty</MenuItem>
              </TextField>
            </Grid>
            {["qty", "unit_rate", "reference", "batch", "supplier", "authorized_person", "requested_by", "approved_by", "issued_by", "received_by"].map((field) => (
              <Grid item xs={12} md={4} key={field}>
                <TextField
                  fullWidth
                  label={field.split("_").map((p) => p[0].toUpperCase() + p.slice(1)).join(" ")}
                  type={["qty", "unit_rate"].includes(field) ? "number" : "text"}
                  value={stockForm[field]}
                  onChange={(e) => setStockForm((f) => ({ ...f, [field]: e.target.value }))}
                />
              </Grid>
            ))}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStockDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveStock}>Submit</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(historyItem)} onClose={() => setHistoryItem(null)} fullWidth maxWidth="md">
        <DialogTitle>Invoice History - {historyItem?.item_code}</DialogTitle>
        <DialogContent>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Invoice</TableCell>
                <TableCell>Vendor</TableCell>
                <TableCell>PO</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell align="right">Rate</TableCell>
                <TableCell>Payment</TableCell>
                <TableCell>Batch</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoiceHistory?.length ? invoiceHistory.map((row) => (
                <TableRow key={row.transaction_id}>
                  <TableCell>{row.invoice_no || "-"}</TableCell>
                  <TableCell>{row.vendor || "-"}</TableCell>
                  <TableCell>{row.po_number || "-"}</TableCell>
                  <TableCell align="right">{row.qty}</TableCell>
                  <TableCell align="right">{formatCurrency(row.unit_rate)}</TableCell>
                  <TableCell>{row.payment_status}</TableCell>
                  <TableCell>{row.batch || "-"}</TableCell>
                </TableRow>
              )) : (
                <TableRow><TableCell colSpan={7} align="center" sx={{ py: 4 }}>No invoice history yet.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </DialogContent>
        <DialogActions><Button onClick={() => setHistoryItem(null)}>Close</Button></DialogActions>
      </Dialog>

      <BarcodeScannerDialog
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleScanDetected}
        title="Scan Item to Stock In/Out"
      />

      <Snackbar open={Boolean(scanError)} autoHideDuration={4000} onClose={() => setScanError("")}>
        <Alert severity="warning" onClose={() => setScanError("")}>
          {scanError}
        </Alert>
      </Snackbar>
    </Box>
  );
}
