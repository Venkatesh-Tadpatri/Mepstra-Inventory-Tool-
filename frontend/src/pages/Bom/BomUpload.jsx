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
import DownloadIcon from "@mui/icons-material/Download";

import FileDropzone from "../../components/common/FileDropzone";
import { downloadBomTemplate, useBomList, useUploadBom } from "../../api/bom";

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

  const [projectName, setProjectName] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");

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
                      <Button size="small" onClick={() => navigate(`/bom/${bom.id}`)}>
                        View Check
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
