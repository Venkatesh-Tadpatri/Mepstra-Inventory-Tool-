import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import EventRepeatIcon from "@mui/icons-material/EventRepeat";

import { useBatchRecommendations, useItems } from "../../api/inventory";
import { brand } from "../../theme";

function recommendationStyle(text) {
  if (!text) return { bg: "#eef0f6", color: brand.navy };
  if (text.toLowerCase().includes("expiry")) return { bg: `${brand.red}1a`, color: brand.red };
  if (text.toLowerCase().includes("issue first")) return { bg: `${brand.blue}1a`, color: brand.blue };
  return { bg: "#eef0f6", color: "text.secondary" };
}

export default function BatchRecommendations() {
  const { data: items } = useItems();
  const [searchParams] = useSearchParams();
  const [selectedItem, setSelectedItem] = useState(null);
  const { data, isLoading } = useBatchRecommendations(selectedItem?.id);

  const linkedItemId = searchParams.get("item_id");
  useEffect(() => {
    if (!linkedItemId || !items?.length) return;
    const match = items.find((it) => String(it.id) === linkedItemId);
    if (match) setSelectedItem(match);
    // Only react to the URL param / items becoming available, not to later manual selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedItemId, items]);

  const rows = data || [];

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} mb={2}>
        <EventRepeatIcon sx={{ color: brand.green }} />
        <Typography variant="h5" fontWeight={700}>
          Batch &amp; FIFO / FEFO Recommendations
        </Typography>
      </Stack>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Autocomplete
          size="small"
          options={items || []}
          value={selectedItem}
          onChange={(_, v) => setSelectedItem(v)}
          getOptionLabel={(item) => `${item.item_code} - ${item.description}`}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          sx={{ maxWidth: 380 }}
          renderInput={(params) => <TextField {...params} label="Filter by Item" />}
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
                  <TableCell>Item Code</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell>Batch</TableCell>
                  <TableCell>Supplier</TableCell>
                  <TableCell align="right">Available Qty</TableCell>
                  <TableCell>Purchase Date</TableCell>
                  <TableCell>Expiry Date</TableCell>
                  <TableCell>Recommendation</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 5, color: "text.secondary" }}>
                      No batch history found.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((r, idx) => {
                  const style = recommendationStyle(r.recommendation);
                  return (
                    <TableRow
                      key={`${r.item_id}-${r.batch || idx}`}
                      hover
                      sx={{
                        bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                        "& td": { borderColor: "rgba(13,27,76,0.06)" },
                      }}
                    >
                      <TableCell sx={{ fontWeight: 700, color: brand.blue }}>{r.item_code}</TableCell>
                      <TableCell>{r.description}</TableCell>
                      <TableCell>{r.batch || "-"}</TableCell>
                      <TableCell>{r.supplier || "-"}</TableCell>
                      <TableCell align="right">{r.available_qty}</TableCell>
                      <TableCell>{r.purchase_date ? new Date(r.purchase_date).toLocaleDateString("en-IN") : "-"}</TableCell>
                      <TableCell>{r.expiry_date ? new Date(r.expiry_date).toLocaleDateString("en-IN") : "-"}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={r.recommendation}
                          sx={{ bgcolor: style.bg, color: style.color, fontWeight: 700 }}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </Box>
  );
}
