import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Stack from "@mui/material/Stack";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Link } from "react-router-dom";
import { useMemo, useState } from "react";

import { useItems, useTransactions } from "../../api/inventory";

const TYPE_COLOR = { IN: "success", OUT: "error", ADJUST: "warning" };

export default function StockTransactions() {
  const { data: transactions, isLoading } = useTransactions();
  const { data: items } = useItems();
  const [search, setSearch] = useState("");

  const itemMap = Object.fromEntries((items || []).map((i) => [i.id, i]));
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return transactions || [];
    return (transactions || []).filter((t) => {
      const item = itemMap[t.item_id];
      return (
        item?.item_code?.toLowerCase().includes(term) ||
        item?.description?.toLowerCase().includes(term) ||
        (t.reference || "").toLowerCase().includes(term) ||
        (t.invoice_no || "").toLowerCase().includes(term) ||
        (t.supplier || "").toLowerCase().includes(term) ||
        (t.batch || "").toLowerCase().includes(term)
      );
    });
  }, [transactions, search, itemMap]);

  return (
    <Box>
      <Button component={Link} to="/inventory" startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
        Back to Inventory
      </Button>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2} gap={1} flexWrap="wrap">
        <Typography variant="h5" fontWeight={700}>
          Stock Transaction Ledger
        </Typography>
        <TextField size="small" label="Search ledger" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 260 }} />
      </Stack>

      <Paper sx={{ p: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Part Number</TableCell>
              <TableCell>Description</TableCell>
              <TableCell>Type</TableCell>
              <TableCell align="right">Qty</TableCell>
              <TableCell align="right">Rate</TableCell>
              <TableCell>Invoice / PO</TableCell>
              <TableCell>Reference</TableCell>
              <TableCell>Batch</TableCell>
              <TableCell>Supplier</TableCell>
              <TableCell>Authorization</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!isLoading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} align="center">
                  No stock transactions yet.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((t) => (
              <TableRow key={t.id} hover>
                <TableCell>{new Date(t.created_at).toLocaleString()}</TableCell>
                <TableCell>{itemMap[t.item_id]?.item_code || t.item_id}</TableCell>
                <TableCell>{itemMap[t.item_id]?.description || "-"}</TableCell>
                <TableCell>
                  <Chip size="small" label={t.type} color={TYPE_COLOR[t.type]} />
                </TableCell>
                <TableCell align="right">{t.qty}</TableCell>
                <TableCell align="right">{Number(t.unit_rate || itemMap[t.item_id]?.rate || 0).toLocaleString("en-IN")}</TableCell>
                <TableCell>{[t.invoice_no, t.po_number].filter(Boolean).join(" / ") || "-"}</TableCell>
                <TableCell>{t.reference || "-"}</TableCell>
                <TableCell>{t.batch || "-"}</TableCell>
                <TableCell>{t.supplier || "-"}</TableCell>
                <TableCell>
                  {[t.requested_by, t.approved_by, t.issued_by || t.received_by].filter(Boolean).join(" -> ") || t.approval_status || "-"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
