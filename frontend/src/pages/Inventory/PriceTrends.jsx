import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Grid from "@mui/material/Grid";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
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
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import StorefrontIcon from "@mui/icons-material/Storefront";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  Tooltip as ChartTooltip,
} from "recharts";

import { useItems, usePriceTrends } from "../../api/inventory";
import StatCard from "../../components/common/StatCard";
import { brand } from "../../theme";

function formatINR(value) {
  return `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;
}

export default function PriceTrends() {
  const { data: items } = useItems();
  const [selectedItem, setSelectedItem] = useState(null);
  const [commodity, setCommodity] = useState("");

  const commodities = useMemo(
    () => [...new Set((items || []).map((i) => i.commodity).filter(Boolean))].sort(),
    [items]
  );

  const { data, isLoading } = usePriceTrends({
    ...(selectedItem ? { item_id: selectedItem.id } : {}),
    ...(commodity ? { commodity } : {}),
  });

  const trends = data?.trends || [];
  const vendors = data?.vendors || [];
  const latest = trends[trends.length - 1];
  const lowest = trends.length ? Math.min(...trends.map((t) => t.min_rate)) : 0;
  const highest = trends.length ? Math.max(...trends.map((t) => t.max_rate)) : 0;

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={2}>
        Price Trend Analytics
      </Typography>

      <Grid container spacing={2} mb={2}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            icon={<ShowChartIcon />}
            label="Current Avg Rate"
            value={latest ? formatINR(latest.average_rate) : "-"}
            color={brand.blue}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<TrendingDownIcon />} label="Lowest Rate" value={formatINR(lowest)} color={brand.green} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<TrendingUpIcon />} label="Highest Rate" value={formatINR(highest)} color={brand.red} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<StorefrontIcon />} label="Vendors" value={vendors.length} color={brand.orange} />
        </Grid>
      </Grid>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <Autocomplete
            size="small"
            options={items || []}
            value={selectedItem}
            onChange={(_, v) => setSelectedItem(v)}
            getOptionLabel={(item) => `${item.item_code} - ${item.description}`}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            sx={{ minWidth: 280 }}
            renderInput={(params) => <TextField {...params} label="Filter by Item" />}
          />
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel>Filter by Commodity</InputLabel>
            <Select value={commodity} label="Filter by Commodity" onChange={(e) => setCommodity(e.target.value)}>
              <MenuItem value="">All Commodities</MenuItem>
              {commodities.map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Paper>

      {isLoading ? (
        <Box display="flex" justifyContent="center" py={5}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <Paper sx={{ p: 2.5, mb: 2 }}>
            <Typography variant="h6" fontWeight={700} mb={1.5}>
              Rate Over Time
            </Typography>
            <Box sx={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(13,27,76,0.08)" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} width={56} />
                  <ChartTooltip />
                  <Legend />
                  <Line type="monotone" dataKey="average_rate" name="Average" stroke={brand.blue} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="min_rate" name="Min" stroke={brand.green} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="max_rate" name="Max" stroke={brand.red} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Box>
            {trends.length === 0 && (
              <Typography variant="body2" color="text.secondary" textAlign="center" py={3}>
                No purchase history for this filter yet.
              </Typography>
            )}
          </Paper>

          <Paper sx={{ p: 2, overflow: "hidden" }}>
            <Typography variant="h6" fontWeight={700} mb={1.5}>
              Vendor Comparison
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
                      },
                    }}
                  >
                    <TableCell>Vendor</TableCell>
                    <TableCell align="right">Avg Rate</TableCell>
                    <TableCell align="right">Qty Purchased</TableCell>
                    <TableCell align="right">Total Amount</TableCell>
                    <TableCell>Last Purchase</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {vendors.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ py: 5, color: "text.secondary" }}>
                        No vendor data for this filter.
                      </TableCell>
                    </TableRow>
                  )}
                  {vendors.map((v, idx) => (
                    <TableRow
                      key={v.vendor}
                      hover
                      sx={{
                        bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                        "& td": { borderColor: "rgba(13,27,76,0.06)" },
                      }}
                    >
                      <TableCell sx={{ fontWeight: 700, color: brand.blue }}>{v.vendor}</TableCell>
                      <TableCell align="right">{formatINR(v.average_rate)}</TableCell>
                      <TableCell align="right">{v.purchase_qty}</TableCell>
                      <TableCell align="right">{formatINR(v.total_amount)}</TableCell>
                      <TableCell>{v.last_purchase_at ? new Date(v.last_purchase_at).toLocaleDateString("en-IN") : "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </>
      )}
    </Box>
  );
}
