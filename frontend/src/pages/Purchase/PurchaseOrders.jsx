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
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import IconButton from "@mui/material/IconButton";
import Select from "@mui/material/Select";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";

import { useItems } from "../../api/inventory";
import { useCreatePurchaseOrder, usePurchaseOrders, useUpdatePurchaseOrderStatus } from "../../api/purchase";
import { useAuth } from "../../context/AuthContext";

const STATUS_COLOR = { DRAFT: "default", SENT: "info", RECEIVED: "success", CLOSED: "warning" };
const STATUS_FLOW = { DRAFT: "SENT", SENT: "RECEIVED", RECEIVED: "CLOSED" };
const PURCHASE_ROLES = ["SUPER_ADMIN", "ADMIN", "PURCHASE"];

export default function PurchaseOrders() {
  const { user } = useAuth();
  const canManage = PURCHASE_ROLES.includes(user?.role);

  const { data: orders, isLoading } = usePurchaseOrders();
  const { data: items } = useItems();
  const createOrder = useCreatePurchaseOrder();
  const updateStatus = useUpdatePurchaseOrderStatus();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ po_number: "", supplier: "", items: [{ item_id: "", qty: "", rate: "" }] });

  function addLine() {
    setForm((f) => ({ ...f, items: [...f.items, { item_id: "", qty: "", rate: "" }] }));
  }

  function updateLine(idx, field, value) {
    setForm((f) => {
      const next = [...f.items];
      next[idx] = { ...next[idx], [field]: value };
      return { ...f, items: next };
    });
  }

  function removeLine(idx) {
    setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));
  }

  async function handleCreate() {
    await createOrder.mutateAsync({
      po_number: form.po_number,
      supplier: form.supplier,
      items: form.items
        .filter((l) => l.item_id && l.qty)
        .map((l) => ({ item_id: Number(l.item_id), qty: Number(l.qty), rate: Number(l.rate || 0) })),
    });
    setOpen(false);
    setForm({ po_number: "", supplier: "", items: [{ item_id: "", qty: "", rate: "" }] });
  }

  return (
    <Box>
      <Button component={Link} to="/purchase" startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
        Back to Recommendations
      </Button>

      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" fontWeight={700}>
          Purchase Orders
        </Typography>
        {canManage && (
          <Button startIcon={<AddIcon />} variant="contained" onClick={() => setOpen(true)}>
            New Purchase Order
          </Button>
        )}
      </Stack>

      <Paper sx={{ p: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>PO Number</TableCell>
              <TableCell>Supplier</TableCell>
              <TableCell>Items</TableCell>
              <TableCell>Status</TableCell>
              {canManage && <TableCell align="right">Action</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {!isLoading && (!orders || orders.length === 0) && (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  No purchase orders yet.
                </TableCell>
              </TableRow>
            )}
            {orders?.map((po) => (
              <TableRow key={po.id} hover>
                <TableCell>{po.po_number}</TableCell>
                <TableCell>{po.supplier}</TableCell>
                <TableCell>{po.items.map((i) => `${i.item_code} (${i.qty})`).join(", ")}</TableCell>
                <TableCell>
                  <Chip size="small" label={po.status} color={STATUS_COLOR[po.status]} />
                </TableCell>
                {canManage && (
                  <TableCell align="right">
                    {STATUS_FLOW[po.status] && (
                      <Button
                        size="small"
                        onClick={() => updateStatus.mutate({ id: po.id, status: STATUS_FLOW[po.status] })}
                      >
                        Mark {STATUS_FLOW[po.status]}
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>New Purchase Order</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <Stack direction="row" spacing={2}>
              <TextField
                label="PO Number"
                fullWidth
                value={form.po_number}
                onChange={(e) => setForm((f) => ({ ...f, po_number: e.target.value }))}
              />
              <TextField
                label="Supplier"
                fullWidth
                value={form.supplier}
                onChange={(e) => setForm((f) => ({ ...f, supplier: e.target.value }))}
              />
            </Stack>

            <Typography variant="subtitle2" fontWeight={700}>
              Items
            </Typography>
            {form.items.map((line, idx) => (
              <Stack direction="row" spacing={1} key={idx} alignItems="center">
                <Select
                  size="small"
                  fullWidth
                  value={line.item_id}
                  displayEmpty
                  onChange={(e) => updateLine(idx, "item_id", e.target.value)}
                >
                  <MenuItem value="">Select item</MenuItem>
                  {items?.map((i) => (
                    <MenuItem key={i.id} value={i.id}>
                      {i.item_code} - {i.description}
                    </MenuItem>
                  ))}
                </Select>
                <TextField
                  size="small"
                  label="Qty"
                  type="number"
                  sx={{ width: 110 }}
                  value={line.qty}
                  onChange={(e) => updateLine(idx, "qty", e.target.value)}
                />
                <TextField
                  size="small"
                  label="Rate"
                  type="number"
                  sx={{ width: 110 }}
                  value={line.rate}
                  onChange={(e) => updateLine(idx, "rate", e.target.value)}
                />
                <IconButton onClick={() => removeLine(idx)} disabled={form.items.length === 1}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Stack>
            ))}
            <Button startIcon={<AddIcon />} onClick={addLine} sx={{ alignSelf: "flex-start" }}>
              Add Line
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>
            Create PO
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
