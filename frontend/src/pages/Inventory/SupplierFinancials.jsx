import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import IconButton from "@mui/material/IconButton";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import MenuItem from "@mui/material/MenuItem";
import Alert from "@mui/material/Alert";
import Tooltip from "@mui/material/Tooltip";
import SearchIcon from "@mui/icons-material/Search";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import PaidIcon from "@mui/icons-material/Paid";
import StorefrontIcon from "@mui/icons-material/Storefront";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";

import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import EditNoteIcon from "@mui/icons-material/EditNote";

import {
  useSupplierFinancials,
  useVendorInvoices,
  useCreateManualInvoice,
  useConfirmFinancialInvoice,
  useUpdateInvoicePayment,
  useParseInvoice,
} from "../../api/inventory";
import FileDropzone from "../../components/common/FileDropzone";
import StatCard from "../../components/common/StatCard";
import { brand } from "../../theme";

const PDF_ACCEPT = { "application/pdf": [".pdf"] };

function formatINR(value) {
  return `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

const PAYMENT_STATUSES = ["PENDING", "PARTIAL", "PAID"];

function statusColor(status) {
  if (status === "PAID") return "success";
  if (status === "PARTIAL") return "warning";
  return "default";
}

function blankInvoiceForm() {
  return { vendor: "", invoiceNo: "", invoiceDate: todayISO(), totalAmount: "" };
}

function AddInvoiceDialog({ open, onClose }) {
  const [tab, setTab] = useState("pdf");

  const parseInvoice = useParseInvoice();
  const confirmFinancialInvoice = useConfirmFinancialInvoice();
  const createInvoice = useCreateManualInvoice();

  const [file, setFile] = useState(null);
  const [form, setForm] = useState(blankInvoiceForm());
  const [extracted, setExtracted] = useState(false);
  const [error, setError] = useState("");

  function handleClose() {
    setTab("pdf");
    setFile(null);
    setForm(blankInvoiceForm());
    setExtracted(false);
    setError("");
    onClose();
  }

  async function handleExtract() {
    setError("");
    if (!file) {
      setError("Please choose a PDF invoice first.");
      return;
    }
    try {
      const data = await parseInvoice.mutateAsync(file);
      setForm({
        vendor: data.vendor || "",
        invoiceNo: data.invoice_no || "",
        invoiceDate: data.invoice_date || todayISO(),
        totalAmount: data.total_amount ?? "",
      });
      setExtracted(true);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not read this invoice. Try a clearer PDF, or use Manual Entry instead.");
    }
  }

  async function handleSavePdfInvoice() {
    setError("");
    if (!form.vendor.trim() || !form.totalAmount || Number(form.totalAmount) <= 0) {
      setError("Please enter a vendor name and a total amount greater than zero.");
      return;
    }
    try {
      await confirmFinancialInvoice.mutateAsync({
        file,
        payload: {
          vendor: form.vendor.trim(),
          invoice_no: form.invoiceNo || null,
          invoice_date: form.invoiceDate,
          total_amount: Number(form.totalAmount),
        },
      });
      handleClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to save this invoice.");
    }
  }

  async function handleSaveManualInvoice() {
    setError("");
    if (!form.vendor.trim() || !form.totalAmount || Number(form.totalAmount) <= 0) {
      setError("Please enter a vendor name and a total amount greater than zero.");
      return;
    }
    try {
      await createInvoice.mutateAsync({
        vendor: form.vendor.trim(),
        invoice_date: form.invoiceDate,
        total_amount: Number(form.totalAmount),
      });
      handleClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to add this invoice.");
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
      <DialogTitle>Add Invoice</DialogTitle>
      <Tabs value={tab} onChange={(_, v) => { setTab(v); setError(""); }} sx={{ px: 3 }}>
        <Tab value="pdf" label="Upload PDF" icon={<PictureAsPdfIcon />} iconPosition="start" />
        <Tab value="manual" label="Manual Entry" icon={<EditNoteIcon />} iconPosition="start" />
      </Tabs>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {tab === "pdf" ? (
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              Upload the invoice PDF — vendor, invoice number, date and total amount are read
              straight off it. Review and correct before saving.
            </Typography>
            <FileDropzone
              file={file}
              onFileSelected={(f) => {
                setFile(f);
                setExtracted(false);
              }}
              accept={PDF_ACCEPT}
              label="Drag & drop the invoice PDF here, or click to browse"
              hint="Supported: vendor tax invoices (PDF)"
            />
            {!extracted ? (
              <Button
                variant="contained"
                startIcon={<PictureAsPdfIcon />}
                onClick={handleExtract}
                disabled={parseInvoice.isPending}
              >
                {parseInvoice.isPending ? "Reading invoice..." : "Extract Details"}
              </Button>
            ) : (
              <>
                <TextField
                  label="Vendor Name"
                  value={form.vendor}
                  onChange={(e) => setForm((f) => ({ ...f, vendor: e.target.value }))}
                  fullWidth
                />
                <TextField
                  label="Invoice No."
                  value={form.invoiceNo}
                  onChange={(e) => setForm((f) => ({ ...f, invoiceNo: e.target.value }))}
                  fullWidth
                />
                <TextField
                  label="Total Amount"
                  type="number"
                  value={form.totalAmount}
                  onChange={(e) => setForm((f) => ({ ...f, totalAmount: e.target.value }))}
                  fullWidth
                />
                <TextField
                  label="Invoice Date"
                  type="date"
                  value={form.invoiceDate}
                  onChange={(e) => setForm((f) => ({ ...f, invoiceDate: e.target.value }))}
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                />
              </>
            )}
          </Stack>
        ) : (
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              Just the essentials — vendor, total amount and date. It starts as fully outstanding;
              record payments against it afterwards from the vendor's invoice list.
            </Typography>
            <TextField
              label="Vendor Name"
              value={form.vendor}
              onChange={(e) => setForm((f) => ({ ...f, vendor: e.target.value }))}
              autoFocus
              fullWidth
            />
            <TextField
              label="Total Amount"
              type="number"
              value={form.totalAmount}
              onChange={(e) => setForm((f) => ({ ...f, totalAmount: e.target.value }))}
              fullWidth
            />
            <TextField
              label="Invoice Date"
              type="date"
              value={form.invoiceDate}
              onChange={(e) => setForm((f) => ({ ...f, invoiceDate: e.target.value }))}
              InputLabelProps={{ shrink: true }}
              fullWidth
            />
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose}>Cancel</Button>
        {tab === "pdf" ? (
          extracted && (
            <Button variant="contained" onClick={handleSavePdfInvoice} disabled={confirmFinancialInvoice.isPending}>
              {confirmFinancialInvoice.isPending ? "Saving..." : "Save Invoice"}
            </Button>
          )
        ) : (
          <Button variant="contained" onClick={handleSaveManualInvoice} disabled={createInvoice.isPending}>
            {createInvoice.isPending ? "Adding..." : "Add Invoice"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function EditPaymentDialog({ invoice, onClose }) {
  const updatePayment = useUpdateInvoicePayment();
  const [paymentStatus, setPaymentStatus] = useState(invoice?.payment_status || "PENDING");
  const [paidAmount, setPaidAmount] = useState(invoice?.paid_amount ?? 0);
  const [creditDays, setCreditDays] = useState(invoice?.credit_period_days ?? 0);
  const [error, setError] = useState("");

  const totalAmount = (invoice?.paid_amount || 0) + (invoice?.outstanding_amount || 0);

  async function handleSubmit() {
    setError("");
    try {
      await updatePayment.mutateAsync({
        id: invoice.id,
        payload: {
          payment_status: paymentStatus,
          paid_amount: Number(paidAmount) || 0,
          credit_period_days: Number(creditDays) || 0,
        },
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to update this invoice.");
    }
  }

  if (!invoice) return null;

  return (
    <Dialog open={Boolean(invoice)} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Update Payment</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" mb={2}>
          {invoice.file_name === "Manual Entry" ? "Manual entry" : invoice.file_name} · Total {formatINR(totalAmount)}
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2}>
          <TextField select label="Payment Status" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} fullWidth>
            {PAYMENT_STATUSES.map((s) => (
              <MenuItem key={s} value={s}>
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Paid Amount"
            type="number"
            value={paidAmount}
            onChange={(e) => setPaidAmount(e.target.value)}
            helperText={`Outstanding will be ${formatINR(Math.max(totalAmount - (Number(paidAmount) || 0), 0))}`}
            fullWidth
          />
          <TextField
            label="Credit Period (days)"
            type="number"
            value={creditDays}
            onChange={(e) => setCreditDays(e.target.value)}
            helperText="Days from invoice date before it's considered overdue"
            fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={handleSubmit} disabled={updatePayment.isPending}>
          {updatePayment.isPending ? "Saving..." : "Save"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function VendorInvoicesDialog({ vendor, onClose }) {
  const { data, isLoading } = useVendorInvoices(vendor);
  const [editing, setEditing] = useState(null);
  const today = todayISO();

  return (
    <>
      <Dialog open={Boolean(vendor)} onClose={onClose} maxWidth="md" fullWidth>
        <DialogTitle>{vendor} — Invoices</DialogTitle>
        <DialogContent>
          {isLoading ? (
            <Box display="flex" justifyContent="center" py={4}>
              <CircularProgress size={28} />
            </Box>
          ) : (
            <TableContainer sx={{ border: "1px solid rgba(13,27,76,0.08)", borderRadius: 2 }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ "& th": { bgcolor: brand.navy, color: "#fff", fontWeight: 700, fontSize: 11.5 } }}>
                    <TableCell>Source / Invoice No.</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Credit Days</TableCell>
                    <TableCell>Due Date</TableCell>
                    <TableCell align="right">Paid</TableCell>
                    <TableCell align="right">Outstanding</TableCell>
                    <TableCell align="right">Edit</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(!data || data.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 4, color: "text.secondary" }}>
                        No invoices for this vendor yet.
                      </TableCell>
                    </TableRow>
                  )}
                  {data?.map((inv) => {
                    const overdue = inv.payment_due_date && inv.payment_due_date < today && inv.payment_status !== "PAID";
                    return (
                      <TableRow key={inv.id} hover>
                        <TableCell>{inv.invoice_no || inv.file_name}</TableCell>
                        <TableCell>{inv.invoice_date ? new Date(inv.invoice_date).toLocaleDateString("en-IN") : "-"}</TableCell>
                        <TableCell>
                          <Chip size="small" label={inv.payment_status} color={statusColor(inv.payment_status)} sx={{ fontWeight: 700 }} />
                          {overdue && (
                            <Chip size="small" label="Overdue" color="error" sx={{ fontWeight: 700, ml: 0.5 }} />
                          )}
                        </TableCell>
                        <TableCell align="right">{inv.credit_period_days || 0}</TableCell>
                        <TableCell>{inv.payment_due_date ? new Date(inv.payment_due_date).toLocaleDateString("en-IN") : "-"}</TableCell>
                        <TableCell align="right">{formatINR(inv.paid_amount)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>{formatINR(inv.outstanding_amount)}</TableCell>
                        <TableCell align="right">
                          <Tooltip title="Update payment">
                            <IconButton size="small" onClick={() => setEditing(inv)}>
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>
      <EditPaymentDialog invoice={editing} onClose={() => setEditing(null)} />
    </>
  );
}

export default function SupplierFinancials() {
  const { data, isLoading } = useSupplierFinancials();
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [activeVendor, setActiveVendor] = useState(null);

  const rows = useMemo(() => {
    const list = data || [];
    if (!search.trim()) return list;
    const q = search.trim().toLowerCase();
    return list.filter((r) => r.vendor?.toLowerCase().includes(q));
  }, [data, search]);

  const totals = useMemo(() => {
    const list = data || [];
    return list.reduce(
      (acc, r) => ({
        outstanding: acc.outstanding + Number(r.outstanding_amount || 0),
        overdue: acc.overdue + Number(r.overdue_invoices || 0),
        paid: acc.paid + Number(r.paid_amount || 0),
      }),
      { outstanding: 0, overdue: 0, paid: 0 }
    );
  }, [data]);

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2} mb={2}>
        <Typography variant="h5" fontWeight={700}>
          Supplier Financial Dashboard
        </Typography>
        <Button variant="contained" startIcon={<AddCircleOutlineIcon />} onClick={() => setAddOpen(true)}>
          Add Invoice
        </Button>
      </Stack>

      <Grid container spacing={2} mb={2}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<StorefrontIcon />} label="Vendors" value={(data || []).length} color={brand.blue} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<AccountBalanceWalletIcon />} label="Total Outstanding" value={formatINR(totals.outstanding)} color={brand.orange} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<ReportProblemIcon />} label="Overdue Invoices" value={totals.overdue} color={brand.red} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<PaidIcon />} label="Total Paid" value={formatINR(totals.paid)} color={brand.green} />
        </Grid>
      </Grid>

      <Paper sx={{ p: 2, mb: 2 }}>
        <TextField
          size="small"
          placeholder="Search vendor..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ minWidth: 280 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
      </Paper>

      <Paper sx={{ p: 2, overflow: "hidden" }}>
        {isLoading ? (
          <Box display="flex" justifyContent="center" py={5}>
            <CircularProgress />
          </Box>
        ) : (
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
                    },
                  }}
                >
                  <TableCell>Vendor</TableCell>
                  <TableCell align="right">Total Purchase</TableCell>
                  <TableCell align="right">Paid</TableCell>
                  <TableCell align="right">Outstanding</TableCell>
                  <TableCell align="right">Pending Invoices</TableCell>
                  <TableCell align="right">Overdue Invoices</TableCell>
                  <TableCell>Last Purchase</TableCell>
                  <TableCell align="right">Invoices</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 5, color: "text.secondary" }}>
                      No supplier invoices found.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((r, idx) => (
                  <TableRow
                    key={r.vendor}
                    hover
                    sx={{
                      bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                      "& td": { borderColor: "rgba(13,27,76,0.06)" },
                    }}
                  >
                    <TableCell
                      sx={{ fontWeight: 700, color: brand.blue, cursor: "pointer" }}
                      onClick={() => setActiveVendor(r.vendor)}
                    >
                      {r.vendor}
                    </TableCell>
                    <TableCell align="right">{formatINR(r.total_purchase_amount)}</TableCell>
                    <TableCell align="right">{formatINR(r.paid_amount)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>{formatINR(r.outstanding_amount)}</TableCell>
                    <TableCell align="right">{r.pending_invoices}</TableCell>
                    <TableCell align="right">
                      <Chip
                        size="small"
                        label={r.overdue_invoices}
                        color={r.overdue_invoices ? "error" : "default"}
                        sx={{ fontWeight: 700 }}
                      />
                    </TableCell>
                    <TableCell>{r.last_purchase_at ? new Date(r.last_purchase_at).toLocaleDateString("en-IN") : "-"}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="View invoices">
                        <IconButton size="small" onClick={() => setActiveVendor(r.vendor)}>
                          <VisibilityIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <AddInvoiceDialog open={addOpen} onClose={() => setAddOpen(false)} />
      <VendorInvoicesDialog vendor={activeVendor} onClose={() => setActiveVendor(null)} />
    </Box>
  );
}
