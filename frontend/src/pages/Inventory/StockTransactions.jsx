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
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Link } from "react-router-dom";

import { useItems, useTransactions } from "../../api/inventory";

const TYPE_COLOR = { IN: "success", OUT: "error", ADJUST: "warning" };

export default function StockTransactions() {
  const { data: transactions, isLoading } = useTransactions();
  const { data: items } = useItems();

  const itemMap = Object.fromEntries((items || []).map((i) => [i.id, i]));

  return (
    <Box>
      <Button component={Link} to="/inventory" startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
        Back to Inventory
      </Button>
      <Typography variant="h5" fontWeight={700} mb={2}>
        Stock Transaction Ledger
      </Typography>

      <Paper sx={{ p: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Part Number</TableCell>
              <TableCell>Description</TableCell>
              <TableCell>Type</TableCell>
              <TableCell align="right">Qty</TableCell>
              <TableCell>Reference</TableCell>
              <TableCell>Supplier</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!isLoading && (!transactions || transactions.length === 0) && (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  No stock transactions yet.
                </TableCell>
              </TableRow>
            )}
            {transactions?.map((t) => (
              <TableRow key={t.id} hover>
                <TableCell>{new Date(t.created_at).toLocaleString()}</TableCell>
                <TableCell>{itemMap[t.item_id]?.item_code || t.item_id}</TableCell>
                <TableCell>{itemMap[t.item_id]?.description || "-"}</TableCell>
                <TableCell>
                  <Chip size="small" label={t.type} color={TYPE_COLOR[t.type]} />
                </TableCell>
                <TableCell align="right">{t.qty}</TableCell>
                <TableCell>{t.reference || "-"}</TableCell>
                <TableCell>{t.supplier || "-"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
