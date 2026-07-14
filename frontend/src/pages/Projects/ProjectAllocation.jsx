import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Alert from "@mui/material/Alert";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Snackbar from "@mui/material/Snackbar";
import HistoryIcon from "@mui/icons-material/History";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import RestartAltIcon from "@mui/icons-material/RestartAlt";

import BarcodeScannerDialog from "../../components/common/BarcodeScannerDialog";
import { useItems, useLookupItemByCode } from "../../api/inventory";
import { useProjectBomItems } from "../../api/bom";
import { useCreateProject, useProjectSummary, useProjects, useUpdateAllocation } from "../../api/projects";

const emptyLine = () => ({ item_id: "", qty_allocated: "", fromSummary: false });

export default function ProjectAllocation() {
  const { data: projects } = useProjects();
  const { data: items } = useItems();
  const createProject = useCreateProject();
  const updateAllocation = useUpdateAllocation();
  const lookupItemByCode = useLookupItemByCode();

  const [newProjectName, setNewProjectName] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanError, setScanError] = useState("");
  const [projectId, setProjectId] = useState("");
  const [allocationDate, setAllocationDate] = useState(new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState([emptyLine()]);
  const [message, setMessage] = useState(null);
  const [prefilledFromBom, setPrefilledFromBom] = useState(false);

  const { data: summary, isLoading: summaryLoading } = useProjectSummary(projectId);
  const selectedProject = projects?.find((p) => p.id === projectId);
  const hasAllocations = Boolean(summary && summary.length > 0);
  const shouldLoadBom = Boolean(projectId) && !summaryLoading && !hasAllocations;
  const { data: bomCheck, isLoading: bomLoading } = useProjectBomItems(
    shouldLoadBom ? selectedProject?.name : ""
  );
  const lastLoadedProjectId = useRef(null);

  useEffect(() => {
    if (!projectId) {
      lastLoadedProjectId.current = null;
      setLines([emptyLine()]);
      setPrefilledFromBom(false);
      return;
    }
    if (lastLoadedProjectId.current === projectId || summaryLoading) return;

    if (hasAllocations) {
      lastLoadedProjectId.current = projectId;
      setLines(
        summary.map((s) => ({
          item_id: s.item_id,
          qty_allocated: String(s.qty_allocated),
          fromSummary: true,
        }))
      );
      setPrefilledFromBom(false);
      setMessage(null);
      return;
    }

    // No stock allocated yet — wait for the project's BOM lookup before deciding what to show.
    if (bomLoading) return;
    lastLoadedProjectId.current = projectId;

    const bomLines = (bomCheck?.rows || [])
      .map((row) => {
        const item = items?.find((i) => i.item_code === row.item_code);
        if (!item) return null;
        const qty = Math.min(row.required_qty, row.available_qty);
        return { item_id: item.id, qty_allocated: qty > 0 ? String(qty) : "", fromSummary: false };
      })
      .filter(Boolean);

    if (bomLines.length > 0) {
      setLines(bomLines);
      setPrefilledFromBom(true);
    } else {
      setLines([emptyLine()]);
      setPrefilledFromBom(false);
    }
    setMessage(null);
  }, [projectId, summary, summaryLoading, hasAllocations, bomCheck, bomLoading, items]);

  function addLine() {
    setLines((l) => [...l, emptyLine()]);
  }

  function updateLine(idx, field, value) {
    setLines((l) => {
      const next = [...l];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  }

  function removeLine(idx) {
    setLines((l) => {
      const line = l[idx];
      if (line.fromSummary) {
        const next = [...l];
        next[idx] = { ...next[idx], qty_allocated: "0" };
        return next;
      }
      return l.filter((_, i) => i !== idx);
    });
  }

  async function handleCreateProject() {
    if (!newProjectName) return;
    const project = await createProject.mutateAsync({ name: newProjectName });
    setProjectId(project.id);
    setNewProjectName("");
  }

  async function handleAllocate() {
    setMessage(null);
    try {
      const payloadItems = lines
        .filter((l) => l.item_id && l.qty_allocated !== "" && l.qty_allocated !== null)
        .map((l) => ({ item_id: Number(l.item_id), qty_allocated: Number(l.qty_allocated) }));

      await updateAllocation.mutateAsync({
        projectId: Number(projectId),
        project_id: Number(projectId),
        allocation_date: allocationDate,
        items: payloadItems,
      });

      setMessage({ type: "success", text: "Project allocation updated and stock adjusted successfully." });

      const keptLines = payloadItems
        .filter((l) => l.qty_allocated > 0)
        .map((l) => ({ item_id: l.item_id, qty_allocated: String(l.qty_allocated), fromSummary: true }));
      setLines(keptLines.length > 0 ? keptLines : [emptyLine()]);
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.detail || "Allocation update failed." });
    }
  }

  async function handleScanDetected(code) {
    setScannerOpen(false);
    try {
      const item = await lookupItemByCode.mutateAsync(code);
      setLines((l) => {
        const lastIdx = l.length - 1;
        const last = l[lastIdx];
        if (last && !last.item_id && !last.fromSummary) {
          const next = [...l];
          next[lastIdx] = { ...next[lastIdx], item_id: item.id };
          return next;
        }
        return [...l, { item_id: item.id, qty_allocated: "", fromSummary: false }];
      });
    } catch (e) {
      setScanError(`No item found for scanned code "${code}".`);
    }
  }

  const totalAllocatedQty = lines
    .filter((l) => l.item_id && l.qty_allocated !== "" && l.qty_allocated !== null)
    .reduce((sum, l) => sum + Number(l.qty_allocated || 0), 0);

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" fontWeight={700}>
          Allocate Stock to Project
        </Typography>
        <Button component={Link} to="/projects/history" startIcon={<HistoryIcon />} variant="outlined">
          Allocation History
        </Button>
      </Stack>

      {message && (
        <Alert severity={message.type} sx={{ mb: 2 }}>
          {message.text}
        </Alert>
      )}

      <Paper sx={{ p: 3 }}>
        <Grid container spacing={2} mb={2}>
          <Grid item xs={12} md={5}>
            <Select
              fullWidth
              size="small"
              value={projectId}
              displayEmpty
              onChange={(e) => setProjectId(e.target.value)}
            >
              <MenuItem value="">Select project</MenuItem>
              {projects?.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.name}
                </MenuItem>
              ))}
            </Select>
          </Grid>
          <Grid item xs={12} md={4}>
            <Stack direction="row" spacing={1}>
              <TextField
                size="small"
                fullWidth
                placeholder="New project name"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
              />
              <Button variant="outlined" onClick={handleCreateProject}>
                Add
              </Button>
            </Stack>
          </Grid>
          <Grid item xs={12} md={3}>
            <TextField
              size="small"
              fullWidth
              type="date"
              label="Allocation Date"
              InputLabelProps={{ shrink: true }}
              value={allocationDate}
              onChange={(e) => setAllocationDate(e.target.value)}
            />
          </Grid>
        </Grid>

        {projectId && (
          <Stack direction="row" spacing={1.5} alignItems="center" mb={2}>
            <Chip
              label={`Editing: ${selectedProject?.name || "..."}`}
              color="primary"
              sx={{ fontWeight: 700 }}
            />
            {summaryLoading || bomLoading ? (
              <CircularProgress size={18} />
            ) : (
              <Typography variant="body2" color="text.secondary">
                {summary?.length
                  ? `${summary.length} item${summary.length === 1 ? "" : "s"} currently allocated — edit quantities below, or set an item to 0 to fully return it to stock.`
                  : prefilledFromBom
                  ? "No stock allocated yet — pre-filled from this project's BOM. Review the quantities below before allocating."
                  : "No stock allocated to this project yet — add items below."}
              </Typography>
            )}
          </Stack>
        )}

        <Typography variant="subtitle2" fontWeight={700} mb={1}>
          Items to Allocate
        </Typography>
        <Stack spacing={1.5}>
          {lines.map((line, idx) => (
            <Stack direction="row" spacing={1} key={idx} alignItems="center">
              <Select
                size="small"
                fullWidth
                value={line.item_id}
                displayEmpty
                disabled={line.fromSummary}
                onChange={(e) => updateLine(idx, "item_id", e.target.value)}
              >
                <MenuItem value="">Select item</MenuItem>
                {items?.map((i) => (
                  <MenuItem key={i.id} value={i.id}>
                    {i.item_code} - {i.description} (avail: {i.available_qty})
                  </MenuItem>
                ))}
              </Select>
              <TextField
                size="small"
                label="Qty"
                type="number"
                sx={{ width: 130 }}
                value={line.qty_allocated}
                onChange={(e) => updateLine(idx, "qty_allocated", e.target.value)}
              />
              <Tooltip title={line.fromSummary ? "Set to 0 / remove allocation for this item" : "Remove line"}>
                <IconButton onClick={() => removeLine(idx)} disabled={!line.fromSummary && lines.length === 1}>
                  {line.fromSummary ? <RestartAltIcon fontSize="small" /> : <DeleteIcon fontSize="small" />}
                </IconButton>
              </Tooltip>
            </Stack>
          ))}
        </Stack>
        <Stack direction="row" spacing={1} mt={1}>
          <Button startIcon={<AddIcon />} onClick={addLine}>
            Add Line
          </Button>
          <Button startIcon={<QrCodeScannerIcon />} variant="outlined" onClick={() => setScannerOpen(true)}>
            Scan to Add Item
          </Button>
        </Stack>

        <Stack direction="row" justifyContent="space-between" alignItems="center" mt={3}>
          <Typography variant="body2" color="text.secondary">
            Total allocated qty across {lines.filter((l) => l.item_id).length} item(s): <b>{totalAllocatedQty}</b>
          </Typography>
          <Button
            variant="contained"
            size="large"
            onClick={handleAllocate}
            disabled={!projectId || updateAllocation.isPending}
          >
            {updateAllocation.isPending ? "Saving..." : "Allocate & Reduce Stock"}
          </Button>
        </Stack>
      </Paper>

      <BarcodeScannerDialog
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleScanDetected}
        title="Scan Item to Add"
      />

      <Snackbar open={Boolean(scanError)} autoHideDuration={4000} onClose={() => setScanError("")}>
        <Alert severity="warning" onClose={() => setScanError("")}>
          {scanError}
        </Alert>
      </Snackbar>
    </Box>
  );
}
