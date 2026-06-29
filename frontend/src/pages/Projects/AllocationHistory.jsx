import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Button from "@mui/material/Button";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import GridOnIcon from "@mui/icons-material/GridOn";
import Stack from "@mui/material/Stack";

import { useAllocations } from "../../api/projects";
import { downloadReport } from "../../api/reports";

export default function AllocationHistory() {
  const { data: allocations, isLoading } = useAllocations();

  return (
    <Box>
      <Button component={Link} to="/projects" startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
        Back to Allocation
      </Button>
      <Typography variant="h5" fontWeight={700} mb={2}>
        Allocation History
      </Typography>

      <Paper sx={{ p: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Project</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Items Allocated</TableCell>
              <TableCell align="right">Reports</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!isLoading && (!allocations || allocations.length === 0) && (
              <TableRow>
                <TableCell colSpan={4} align="center">
                  No allocations recorded yet.
                </TableCell>
              </TableRow>
            )}
            {allocations?.map((a) => (
              <TableRow key={a.id} hover>
                <TableCell>{a.project_name}</TableCell>
                <TableCell>{a.allocation_date}</TableCell>
                <TableCell>{a.items.map((i) => `${i.item_code} (${i.qty_allocated})`).join(", ")}</TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Button
                      size="small"
                      startIcon={<PictureAsPdfIcon />}
                      onClick={() => downloadReport(`/reports/allocations/${a.id}.pdf`, `allocation_${a.id}.pdf`)}
                    >
                      PDF
                    </Button>
                    <Button
                      size="small"
                      startIcon={<GridOnIcon />}
                      onClick={() => downloadReport(`/reports/allocations/${a.id}.xlsx`, `allocation_${a.id}.xlsx`)}
                    >
                      Excel
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
