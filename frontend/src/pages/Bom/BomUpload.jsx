import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon from "@mui/icons-material/Delete";

import FileDropzone from "../../components/common/FileDropzone";
import { downloadBomTemplate, useBomList, useDeleteBom, useUploadBom } from "../../api/bom";

const BOM_ACCEPT = {
  "text/csv": [".csv"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "application/vnd.ms-excel": [".xls"],
  "application/pdf": [".pdf"],
};

export default function BomUpload() {
  const navigate = useNavigate();
  const { data: boms, isLoading } = useBomList();
  const uploadBom = useUploadBom();
  const deleteBom = useDeleteBom();

  const [projectName, setProjectName] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  async function handleConfirmDelete() {
    await deleteBom.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  }

  async function handleUpload() {
    setError("");
    if (!projectName || !file) {
      setError("Please enter a project name and choose a BOM file.");
      return;
    }
    try {
      const bom = await uploadBom.mutateAsync({ projectName, file });
      setProjectName("");
      setFile(null);
      navigate(`/bom/${bom.id}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to upload BOM file.");
    }
  }

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={2}>
        BOM Upload & BOM vs Stock Check
      </Typography>

      <Grid container spacing={2}>
        <Grid item xs={12} md={5}>
          <Paper sx={{ p: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6" fontWeight={700}>
                Upload New BOM
              </Typography>
              <Button size="small" startIcon={<DownloadIcon />} onClick={() => downloadBomTemplate()}>
                Template
              </Button>
            </Stack>
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}
            <Stack spacing={2}>
              <TextField
                label="Project / Panel Name"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
              <FileDropzone
                file={file}
                onFileSelected={setFile}
                accept={BOM_ACCEPT}
                hint="Excel, CSV or PDF — expected columns: Item Code, Item Description, Required Qty"
              />
              <Button variant="contained" onClick={handleUpload} disabled={uploadBom.isPending}>
                {uploadBom.isPending ? "Uploading..." : "Upload & Run Check"}
              </Button>
            </Stack>
          </Paper>
        </Grid>

        <Grid item xs={12} md={7}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" fontWeight={700} mb={2}>
              Uploaded BOMs
            </Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Project Name</TableCell>
                  <TableCell>File</TableCell>
                  <TableCell>Uploaded At</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {!isLoading && (!boms || boms.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      No BOMs uploaded yet.
                    </TableCell>
                  </TableRow>
                )}
                {boms?.map((bom) => (
                  <TableRow key={bom.id} hover>
                    <TableCell>{bom.project_name}</TableCell>
                    <TableCell>{bom.file_name}</TableCell>
                    <TableCell>{new Date(bom.uploaded_at).toLocaleString()}</TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Button size="small" onClick={() => navigate(`/bom/${bom.id}`)}>
                          View Check
                        </Button>
                        <Tooltip title="Delete">
                          <IconButton size="small" onClick={() => setDeleteTarget(bom)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </Grid>
      </Grid>

      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Delete BOM?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            This will permanently delete the BOM for <b>{deleteTarget?.project_name}</b> ({deleteTarget?.file_name})
            and its uploaded items. This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button color="error" variant="contained" disabled={deleteBom.isPending} onClick={handleConfirmDelete}>
            {deleteBom.isPending ? "Deleting..." : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
