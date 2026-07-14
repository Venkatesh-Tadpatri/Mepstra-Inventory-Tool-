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
import CircularProgress from "@mui/material/CircularProgress";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Chip from "@mui/material/Chip";
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Autocomplete from "@mui/material/Autocomplete";
import Alert from "@mui/material/Alert";
import SearchIcon from "@mui/icons-material/Search";
import StorefrontIcon from "@mui/icons-material/Storefront";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ScheduleIcon from "@mui/icons-material/Schedule";
import StarIcon from "@mui/icons-material/Star";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import DeleteIcon from "@mui/icons-material/Delete";
import VisibilityIcon from "@mui/icons-material/Visibility";
import PlaceIcon from "@mui/icons-material/Place";

import {
  useAllVendors,
  useRegisteredVendors,
  useRegisterVendor,
  useDeleteRegisteredVendor,
  useMaterialLookup,
} from "../../api/purchase";
import { useItems } from "../../api/inventory";
import StatCard from "../../components/common/StatCard";
import LeadTimeChip from "../../components/common/LeadTimeChip";
import { brand } from "../../theme";

function formatINR(value) {
  return `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString("en-IN") : "-";
}

function AddVendorDialog({ open, onClose }) {
  const { data: items } = useItems();
  const registerVendor = useRegisterVendor();
  const materialLookup = useMaterialLookup();

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [materialInput, setMaterialInput] = useState("");
  const [materials, setMaterials] = useState([]);
  const [error, setError] = useState("");

  const itemOptions = (items || []).map((it) => it.item_code);

  function handleClose() {
    setName("");
    setLocation("");
    setMaterialInput("");
    setMaterials([]);
    setError("");
    onClose();
  }

  async function addMaterial(value) {
    const trimmed = (value || "").trim();
    if (!trimmed) return;
    setMaterialInput("");

    let alreadyAdded = false;
    setMaterials((list) => {
      if (list.some((m) => m.name.toLowerCase() === trimmed.toLowerCase())) {
        alreadyAdded = true;
        return list;
      }
      return [...list, { name: trimmed, loading: true }];
    });
    if (alreadyAdded) return;

    try {
      const lookup = await materialLookup.mutateAsync(trimmed);
      setMaterials((list) =>
        list.map((m) => (m.name === trimmed ? { name: trimmed, loading: false, ...lookup } : m))
      );
    } catch {
      setMaterials((list) => list.map((m) => (m.name === trimmed ? { name: trimmed, loading: false, found: false } : m)));
    }
  }

  function removeMaterial(name) {
    setMaterials((list) => list.filter((m) => m.name !== name));
  }

  async function handleSubmit() {
    setError("");
    if (!name.trim()) {
      setError("Please enter a vendor name.");
      return;
    }
    try {
      await registerVendor.mutateAsync({
        name: name.trim(),
        location: location.trim() || null,
        materials: materials.map((m) => m.name),
      });
      handleClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to add this vendor.");
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add Vendor</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2}>
          <TextField label="Vendor Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus fullWidth />
          <TextField
            label="Location"
            placeholder="City / area"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            fullWidth
          />

          <Autocomplete
            freeSolo
            options={itemOptions}
            inputValue={materialInput}
            onInputChange={(_, value) => setMaterialInput(value)}
            onChange={(_, value) => value && addMaterial(value)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Materials Supplied"
                placeholder="Type a material name and press Enter"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addMaterial(materialInput);
                  }
                }}
              />
            )}
          />

          {materials.length > 0 && (
            <TableContainer sx={{ border: "1px solid rgba(13,27,76,0.08)", borderRadius: 2 }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ "& th": { bgcolor: brand.navy, color: "#fff", fontWeight: 700, fontSize: 11 } }}>
                    <TableCell>Material</TableCell>
                    <TableCell align="right">Last Price</TableCell>
                    <TableCell>Last Purchased</TableCell>
                    <TableCell align="right">Qty</TableCell>
                    <TableCell align="right"></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {materials.map((m) => (
                    <TableRow key={m.name}>
                      <TableCell sx={{ fontWeight: 700, color: brand.blue }}>{m.name}</TableCell>
                      <TableCell align="right">
                        {m.loading ? "…" : m.found ? formatINR(m.last_price) : <Typography variant="caption" color="text.secondary">No history</Typography>}
                      </TableCell>
                      <TableCell>{m.loading ? "…" : formatDate(m.last_purchase_date)}</TableCell>
                      <TableCell align="right">{m.loading ? "…" : (m.last_qty ?? "-")}</TableCell>
                      <TableCell align="right">
                        <IconButton size="small" onClick={() => removeMaterial(m.name)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
          <Typography variant="caption" color="text.secondary">
            Last price / date / quantity are shown for reference from existing purchase history, where available.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose}>Cancel</Button>
        <Button variant="contained" onClick={handleSubmit} disabled={registerVendor.isPending}>
          {registerVendor.isPending ? "Adding..." : "Add Vendor"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function VendorMaterialsDialog({ vendor, onClose }) {
  return (
    <Dialog open={Boolean(vendor)} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{vendor?.vendor} — Materials Supplied</DialogTitle>
      <DialogContent>
        {vendor?.location && (
          <Stack direction="row" spacing={0.75} alignItems="center" color="text.secondary" mb={2}>
            <PlaceIcon fontSize="small" />
            <Typography variant="body2">{vendor.location}</Typography>
          </Stack>
        )}
        <TableContainer sx={{ border: "1px solid rgba(13,27,76,0.08)", borderRadius: 2 }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ "& th": { bgcolor: brand.navy, color: "#fff", fontWeight: 700, fontSize: 11.5 } }}>
                <TableCell>Material</TableCell>
                <TableCell align="right">Last Price</TableCell>
                <TableCell>Last Purchased</TableCell>
                <TableCell align="right">Qty</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(!vendor?.materials || vendor.materials.length === 0) && (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 3, color: "text.secondary" }}>
                    No materials registered for this vendor.
                  </TableCell>
                </TableRow>
              )}
              {vendor?.materials?.map((m) => (
                <TableRow key={m.material_name}>
                  <TableCell sx={{ fontWeight: 700, color: brand.blue }}>{m.material_name}</TableCell>
                  <TableCell align="right">{m.last_price ? formatINR(m.last_price) : "-"}</TableCell>
                  <TableCell>{formatDate(m.last_purchase_date)}</TableCell>
                  <TableCell align="right">{m.last_qty ?? "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function VendorList() {
  const { data: vendors, isLoading } = useAllVendors();
  const { data: registeredVendors } = useRegisteredVendors();
  const deleteVendor = useDeleteRegisteredVendor();
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [activeVendor, setActiveVendor] = useState(null);

  const registeredMap = useMemo(() => {
    const map = new Map();
    (registeredVendors || []).forEach((v) => map.set(v.name.toLowerCase(), v));
    return map;
  }, [registeredVendors]);

  const mergedRows = useMemo(() => {
    const historyRows = vendors || [];
    const historyNames = new Set(historyRows.map((v) => v.vendor.toLowerCase()));
    const registeredOnly = (registeredVendors || [])
      .filter((v) => !historyNames.has(v.name.toLowerCase()))
      .map((v) => ({
        vendor: v.name,
        previous_purchase_price: 0,
        last_purchase_date: null,
        purchase_frequency: 0,
        vendor_rating: 4.0,
        lead_time_label: "Not enough data",
      }));
    return [...historyRows, ...registeredOnly].map((row) => {
      const reg = registeredMap.get(row.vendor.toLowerCase());
      return {
        ...row,
        location: reg?.location || null,
        materials: reg?.materials || [],
        registeredId: reg?.id || null,
      };
    });
  }, [vendors, registeredVendors, registeredMap]);

  const rows = useMemo(() => {
    if (!search.trim()) return mergedRows;
    const q = search.trim().toLowerCase();
    return mergedRows.filter((v) => v.vendor?.toLowerCase().includes(q));
  }, [mergedRows, search]);

  const readyCount = mergedRows.filter((v) => v.lead_time_label === "Ready Stock").length;
  const avgRating = mergedRows.length
    ? (mergedRows.reduce((sum, v) => sum + (v.vendor_rating || 0), 0) / mergedRows.length).toFixed(1)
    : "-";

  async function handleDeleteVendor(row, e) {
    e.stopPropagation();
    if (!row.registeredId) return;
    await deleteVendor.mutateAsync(row.registeredId);
  }

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2} mb={2}>
        <Typography variant="h5" fontWeight={700}>
          Vendor List
        </Typography>
        <Button variant="contained" startIcon={<AddCircleOutlineIcon />} onClick={() => setAddOpen(true)}>
          Add Vendor
        </Button>
      </Stack>

      <Grid container spacing={2} mb={2}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<StorefrontIcon />} label="Vendors" value={mergedRows.length} color={brand.blue} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<CheckCircleIcon />} label="Ready Stock Vendors" value={readyCount} color={brand.green} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<StarIcon />} label="Avg Rating" value={avgRating} color={brand.orange} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<ScheduleIcon />} label="Lead Time Source" value="Purchase History" color={brand.navy} />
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
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
          Lead time is computed from purchase orders that have actually been marked Received — vendors with no
          completed PO cycle yet will show "Not enough data" until one goes through.
        </Typography>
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
                  <TableCell>Location</TableCell>
                  <TableCell>Materials</TableCell>
                  <TableCell align="right">Previous Price</TableCell>
                  <TableCell>Last Purchase</TableCell>
                  <TableCell align="right">Frequency</TableCell>
                  <TableCell align="right">Rating</TableCell>
                  <TableCell>Lead Time</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} align="center" sx={{ py: 5, color: "text.secondary" }}>
                      No vendors found.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((v, idx) => (
                  <TableRow
                    key={v.vendor}
                    hover
                    sx={{
                      bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                      "& td": { borderColor: "rgba(13,27,76,0.06)" },
                    }}
                  >
                    <TableCell sx={{ fontWeight: 700, color: brand.blue }}>{v.vendor}</TableCell>
                    <TableCell>
                      {v.location ? (
                        <Stack direction="row" spacing={0.5} alignItems="center" color="text.secondary">
                          <PlaceIcon fontSize="inherit" />
                          <Typography variant="body2">{v.location}</Typography>
                        </Stack>
                      ) : (
                        <Typography variant="body2" color="text.secondary">-</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {v.materials?.length ? (
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Chip
                            size="small"
                            label={`${v.materials.length} material${v.materials.length === 1 ? "" : "s"}`}
                            sx={{ fontWeight: 700, color: brand.navy, bgcolor: "rgba(13,27,76,0.06)" }}
                          />
                          <Tooltip title="View materials & price history">
                            <IconButton size="small" onClick={() => setActiveVendor(v)}>
                              <VisibilityIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      ) : (
                        <Typography variant="body2" color="text.secondary">-</Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {v.purchase_frequency ? formatINR(v.previous_purchase_price) : "-"}
                    </TableCell>
                    <TableCell>{v.last_purchase_date ? formatDate(v.last_purchase_date) : "-"}</TableCell>
                    <TableCell align="right">{v.purchase_frequency || "-"}</TableCell>
                    <TableCell align="right">{v.vendor_rating.toFixed(1)}</TableCell>
                    <TableCell>
                      <LeadTimeChip label={v.lead_time_label} />
                    </TableCell>
                    <TableCell align="right">
                      {v.registeredId && (
                        <Tooltip title="Remove registered vendor">
                          <IconButton size="small" onClick={(e) => handleDeleteVendor(v, e)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <AddVendorDialog open={addOpen} onClose={() => setAddOpen(false)} />
      <VendorMaterialsDialog vendor={activeVendor} onClose={() => setActiveVendor(null)} />
    </Box>
  );
}
