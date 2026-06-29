import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import InputAdornment from "@mui/material/InputAdornment";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import SwapVertIcon from "@mui/icons-material/SwapVert";
import HistoryIcon from "@mui/icons-material/History";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import SearchIcon from "@mui/icons-material/Search";

import StatusChip from "../../components/common/StatusChip";
import { useAuth } from "../../context/AuthContext";
import { brand } from "../../theme";
import {
  useCreateItem,
  useCreateTransaction,
  useDeleteItem,
  useItems,
  useLocations,
  useUpdateItem,
} from "../../api/inventory";

const WRITE_ROLES = ["SUPER_ADMIN", "ADMIN", "STORE_MANAGER"];

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "Available", label: "Available" },
  { value: "Shortage", label: "Shortage" },
  { value: "Out of Stock", label: "Out of Stock" },
];

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const emptyItem = {
  item_code: "",
  description: "",
  uom: "Nos",
  rate: 0,
  reorder_level: 0,
  barcode: "",
  brand: "",
};

export default function InventoryList() {
  const { user } = useAuth();
  const canWrite = WRITE_ROLES.includes(user?.role);

  const { data: items, isLoading } = useItems();
  const { data: locations } = useLocations();
  const createItem = useCreateItem();
  const updateItem = useUpdateItem();
  const deleteItem = useDeleteItem();
  const createTransaction = useCreateTransaction();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [uomFilter, setUomFilter] = useState("ALL");
  const [itemDialog, setItemDialog] = useState(null);
  const [stockDialog, setStockDialog] = useState(null);
  const [stockForm, setStockForm] = useState({ location_id: "", type: "IN", qty: "" });

  const uomOptions = useMemo(() => {
    if (!items) return [];
    return Array.from(new Set(items.map((i) => i.uom).filter(Boolean))).sort();
  }, [items]);

  const filtered = useMemo(() => {
    if (!items) return [];
    const term = search.trim().toLowerCase();
    return items.filter((i) => {
      const matchesTerm =
        !term || i.item_code.toLowerCase().includes(term) || i.description.toLowerCase().includes(term);
      const matchesStatus = statusFilter === "ALL" || i.status === statusFilter;
      const matchesUom = uomFilter === "ALL" || i.uom === uomFilter;
      return matchesTerm && matchesStatus && matchesUom;
    });
  }, [items, search, statusFilter, uomFilter]);

  function openCreate() {
    setItemDialog({ mode: "create", form: emptyItem });
  }

  function openEdit(item) {
    setItemDialog({ mode: "edit", form: { ...item } });
  }

  async function saveItem() {
    const { form, mode } = itemDialog;
    if (mode === "create") {
      await createItem.mutateAsync(form);
    } else {
      await updateItem.mutateAsync({
        id: form.id,
        payload: {
          description: form.description,
          uom: form.uom,
          rate: Number(form.rate),
          reorder_level: Number(form.reorder_level),
          barcode: form.barcode,
          brand: form.brand,
        },
      });
    }
    setItemDialog(null);
  }

  function openStock(item) {
    setStockDialog(item);
    setStockForm({ location_id: locations?.[0]?.id || "", type: "IN", qty: "" });
  }

  async function saveStock() {
    await createTransaction.mutateAsync({
      item_id: stockDialog.id,
      location_id: Number(stockForm.location_id),
      type: stockForm.type,
      qty: Number(stockForm.qty),
    });
    setStockDialog(null);
  }

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" fontWeight={700}>
          Inventory Master
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button component={Link} to="/inventory/transactions" startIcon={<HistoryIcon />} variant="outlined">
            Stock Ledger
          </Button>
          {canWrite && (
            <Button
              component={Link}
              to="/inventory/upload-invoice"
              startIcon={<UploadFileIcon />}
              variant="outlined"
            >
              Upload Inventory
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
        <Stack direction="row" spacing={2} flexWrap="wrap" mb={2}>
          <TextField
            placeholder="Search by part number or description..."
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: 280, flexGrow: 1, maxWidth: 420 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" sx={{ color: "text.secondary" }} />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            label="Status"
            size="small"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            sx={{ minWidth: 180 }}
          >
            {STATUS_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="UOM"
            size="small"
            value={uomFilter}
            onChange={(e) => setUomFilter(e.target.value)}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="ALL">All UOM</MenuItem>
            {uomOptions.map((uom) => (
              <MenuItem key={uom} value={uom}>
                {uom}
              </MenuItem>
            ))}
          </TextField>
        </Stack>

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
                <TableCell>Part Number</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Brand</TableCell>
                <TableCell>UOM</TableCell>
                <TableCell align="right">Rate</TableCell>
                <TableCell align="right">Reorder Level</TableCell>
                <TableCell align="right">Available Qty</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Total Amount</TableCell>
                {canWrite && <TableCell align="center">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {!isLoading && filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={10} align="center" sx={{ py: 5, color: "text.secondary" }}>
                    No items found.
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((item, idx) => (
                <TableRow
                  key={item.id}
                  hover
                  sx={{
                    bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                    "& td": { borderColor: "rgba(13,27,76,0.06)" },
                  }}
                >
                  <TableCell>
                    <Typography variant="body2" fontWeight={700} sx={{ color: brand.blue }}>
                      {item.item_code}
                    </Typography>
                  </TableCell>
                  <TableCell>{item.description}</TableCell>
                  <TableCell>{item.brand || "-"}</TableCell>
                  <TableCell>{item.uom}</TableCell>
                  <TableCell align="right">{formatCurrency(item.rate)}</TableCell>
                  <TableCell align="right">{item.reorder_level}</TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight={700}>
                      {item.available_qty}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <StatusChip status={item.status} />
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight={700} sx={{ color: brand.green }}>
                      {formatCurrency(item.rate * item.available_qty)}
                    </Typography>
                  </TableCell>
                  {canWrite && (
                    <TableCell align="center">
                      <Stack direction="row" spacing={0.5} justifyContent="center">
                        <Tooltip title="Stock In/Out">
                          <IconButton
                            size="small"
                            onClick={() => openStock(item)}
                            sx={{
                              bgcolor: "rgba(47,111,237,0.08)",
                              color: brand.blue,
                              "&:hover": { bgcolor: brand.blue, color: "#fff" },
                            }}
                          >
                            <SwapVertIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit">
                          <IconButton
                            size="small"
                            onClick={() => openEdit(item)}
                            sx={{
                              bgcolor: "rgba(60,184,120,0.1)",
                              color: brand.green,
                              "&:hover": { bgcolor: brand.green, color: "#fff" },
                            }}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            size="small"
                            onClick={() => deleteItem.mutate(item.id)}
                            sx={{
                              bgcolor: "rgba(229,57,53,0.08)",
                              color: brand.red,
                              "&:hover": { bgcolor: brand.red, color: "#fff" },
                            }}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={Boolean(itemDialog)} onClose={() => setItemDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>{itemDialog?.mode === "create" ? "Add Item" : "Edit Item"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Part Number"
              value={itemDialog?.form.item_code || ""}
              disabled={itemDialog?.mode === "edit"}
              onChange={(e) => setItemDialog((d) => ({ ...d, form: { ...d.form, item_code: e.target.value } }))}
            />
            <TextField
              label="Description"
              value={itemDialog?.form.description || ""}
              onChange={(e) => setItemDialog((d) => ({ ...d, form: { ...d.form, description: e.target.value } }))}
            />
            <TextField
              label="Brand (optional)"
              value={itemDialog?.form.brand || ""}
              onChange={(e) => setItemDialog((d) => ({ ...d, form: { ...d.form, brand: e.target.value } }))}
            />
            <TextField
              label="UOM"
              value={itemDialog?.form.uom || "Nos"}
              onChange={(e) => setItemDialog((d) => ({ ...d, form: { ...d.form, uom: e.target.value } }))}
            />
            <TextField
              label="Rate"
              type="number"
              value={itemDialog?.form.rate ?? 0}
              onChange={(e) => setItemDialog((d) => ({ ...d, form: { ...d.form, rate: e.target.value } }))}
            />
            <TextField
              label="Reorder Level"
              type="number"
              value={itemDialog?.form.reorder_level ?? 0}
              onChange={(e) => setItemDialog((d) => ({ ...d, form: { ...d.form, reorder_level: e.target.value } }))}
            />
            <TextField
              label="Barcode (optional)"
              value={itemDialog?.form.barcode || ""}
              onChange={(e) => setItemDialog((d) => ({ ...d, form: { ...d.form, barcode: e.target.value } }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setItemDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveItem}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(stockDialog)} onClose={() => setStockDialog(null)} fullWidth maxWidth="xs">
        <DialogTitle>Stock In / Out — {stockDialog?.item_code}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              select
              label="Location"
              value={stockForm.location_id}
              onChange={(e) => setStockForm((f) => ({ ...f, location_id: e.target.value }))}
            >
              {locations?.map((loc) => (
                <MenuItem key={loc.id} value={loc.id}>
                  {loc.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Type"
              value={stockForm.type}
              onChange={(e) => setStockForm((f) => ({ ...f, type: e.target.value }))}
            >
              <MenuItem value="IN">Stock In (Receipt)</MenuItem>
              <MenuItem value="OUT">Stock Out (Issue)</MenuItem>
              <MenuItem value="ADJUST">Adjust (Set Exact Qty)</MenuItem>
            </TextField>
            <TextField
              label="Quantity"
              type="number"
              value={stockForm.qty}
              onChange={(e) => setStockForm((f) => ({ ...f, qty: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStockDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveStock}>
            Submit
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
