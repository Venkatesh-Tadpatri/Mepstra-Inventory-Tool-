import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import CircularProgress from "@mui/material/CircularProgress";
import SearchIcon from "@mui/icons-material/Search";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";

import { useStockAvailability } from "../../api/inventory";
import StatCard from "../../components/common/StatCard";
import StatusChip from "../../components/common/StatusChip";
import { brand } from "../../theme";

export default function AvailabilityReport() {
  const { data, isLoading } = useStockAvailability();
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [commodity, setCommodity] = useState("");
  const [status, setStatus] = useState("");

  const all = data || [];
  const locations = useMemo(() => [...new Set(all.map((r) => r.location).filter(Boolean))].sort(), [all]);
  const commodities = useMemo(() => [...new Set(all.map((r) => r.commodity).filter(Boolean))].sort(), [all]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((r) => {
      if (q && !`${r.item_code} ${r.description}`.toLowerCase().includes(q)) return false;
      if (location && r.location !== location) return false;
      if (commodity && r.commodity !== commodity) return false;
      if (status && r.status !== status) return false;
      return true;
    });
  }, [all, search, location, commodity, status]);

  const counts = useMemo(
    () => ({
      total: all.length,
      available: all.filter((r) => r.status === "Available").length,
      shortage: all.filter((r) => r.status === "Shortage").length,
      outOfStock: all.filter((r) => r.status === "Out of Stock").length,
    }),
    [all]
  );

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={2}>
        Advanced Stock Availability Report
      </Typography>

      <Grid container spacing={2} mb={2}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<Inventory2Icon />} label="Total Records" value={counts.total} color={brand.blue} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<CheckCircleIcon />} label="Available" value={counts.available} color={brand.green} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<WarningAmberIcon />} label="Shortage" value={counts.shortage} color={brand.amber} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<ErrorOutlineIcon />} label="Out of Stock" value={counts.outOfStock} color={brand.red} />
        </Grid>
      </Grid>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} flexWrap="wrap" useFlexGap>
          <TextField
            size="small"
            placeholder="Search item code / description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: 260 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>Location</InputLabel>
            <Select value={location} label="Location" onChange={(e) => setLocation(e.target.value)}>
              <MenuItem value="">All Locations</MenuItem>
              {locations.map((l) => (
                <MenuItem key={l} value={l}>
                  {l}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>Commodity</InputLabel>
            <Select value={commodity} label="Commodity" onChange={(e) => setCommodity(e.target.value)}>
              <MenuItem value="">All Commodities</MenuItem>
              {commodities.map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>Status</InputLabel>
            <Select value={status} label="Status" onChange={(e) => setStatus(e.target.value)}>
              <MenuItem value="">All Statuses</MenuItem>
              <MenuItem value="Available">Available</MenuItem>
              <MenuItem value="Shortage">Shortage</MenuItem>
              <MenuItem value="Out of Stock">Out of Stock</MenuItem>
            </Select>
          </FormControl>
        </Stack>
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
                  <TableCell>Item Code</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell>Commodity</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell align="right">Available</TableCell>
                  <TableCell align="right">Reserved</TableCell>
                  <TableCell align="right">Allocated</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 5, color: "text.secondary" }}>
                      No matching records.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((r, idx) => (
                  <TableRow
                    key={`${r.item_id}-${r.location}`}
                    hover
                    sx={{
                      bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                      "& td": { borderColor: "rgba(13,27,76,0.06)" },
                    }}
                  >
                    <TableCell sx={{ fontWeight: 700, color: brand.blue }}>{r.item_code}</TableCell>
                    <TableCell>{r.description}</TableCell>
                    <TableCell>{r.commodity || "-"}</TableCell>
                    <TableCell>{r.location}</TableCell>
                    <TableCell align="right">{r.available_qty}</TableCell>
                    <TableCell align="right">{r.reserved_qty}</TableCell>
                    <TableCell align="right">{r.allocated_qty}</TableCell>
                    <TableCell>
                      <StatusChip status={r.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </Box>
  );
}
