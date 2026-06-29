import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import GridOnIcon from "@mui/icons-material/GridOn";
import ListAltIcon from "@mui/icons-material/ListAlt";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";

import { useRecommendations } from "../../api/purchase";
import { downloadReport } from "../../api/reports";
import { brand } from "../../theme";

export default function PurchaseRecommendations() {
  const { data: recommendations, isLoading } = useRecommendations();

  const totalToPurchase = (recommendations || []).reduce((sum, r) => sum + r.to_purchase_qty, 0);

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" fontWeight={700}>
          Auto Purchase Recommendation
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button component={Link} to="/purchase/orders" startIcon={<ListAltIcon />} variant="outlined">
            Purchase Orders
          </Button>
          <Button
            startIcon={<PictureAsPdfIcon />}
            variant="outlined"
            onClick={() => downloadReport("/reports/purchase-recommendations.pdf", "purchase_recommendations.pdf")}
          >
            PDF
          </Button>
          <Button
            startIcon={<GridOnIcon />}
            variant="outlined"
            onClick={() => downloadReport("/reports/purchase-recommendations.xlsx", "purchase_recommendations.xlsx")}
          >
            Excel
          </Button>
        </Stack>
      </Stack>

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
                  <TableCell>Part Number</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell align="right">Required</TableCell>
                  <TableCell align="right">Available</TableCell>
                  <TableCell align="right">To Purchase</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(!recommendations || recommendations.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 5, color: "text.secondary" }}>
                      No open purchase recommendations. Run a BOM check to generate some.
                    </TableCell>
                  </TableRow>
                )}
                {recommendations?.map((r, idx) => (
                  <TableRow
                    key={r.id}
                    hover
                    sx={{
                      bgcolor: idx % 2 === 0 ? "transparent" : "rgba(13,27,76,0.025)",
                      "& td": { borderColor: "rgba(13,27,76,0.06)" },
                    }}
                  >
                    <TableCell>
                      <Typography variant="body2" fontWeight={700} sx={{ color: brand.blue }}>
                        {r.item_code}
                      </Typography>
                    </TableCell>
                    <TableCell>{r.description}</TableCell>
                    <TableCell align="right">{r.required_qty}</TableCell>
                    <TableCell align="right">{r.available_qty}</TableCell>
                    <TableCell align="right">
                      <Chip
                        icon={<ShoppingCartIcon sx={{ fontSize: 16 }} />}
                        label={r.to_purchase_qty}
                        size="small"
                        sx={{
                          fontWeight: 700,
                          color: brand.red,
                          bgcolor: `${brand.red}1a`,
                          "& .MuiChip-icon": { color: "inherit" },
                        }}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              {recommendations?.length > 0 && (
                <TableBody>
                  <TableRow sx={{ "& td": { borderTop: `2px solid ${brand.navy}`, borderBottom: "none" } }}>
                    <TableCell colSpan={2} />
                    <TableCell colSpan={2} align="right" sx={{ fontWeight: 700 }}>
                      Total Items: {recommendations.length} &nbsp;&nbsp; Total Qty to Purchase:
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={800} sx={{ color: brand.navy }}>
                        {totalToPurchase}
                      </Typography>
                    </TableCell>
                  </TableRow>
                </TableBody>
              )}
            </Table>
          </TableContainer>
        )}
      </Paper>
    </Box>
  );
}
