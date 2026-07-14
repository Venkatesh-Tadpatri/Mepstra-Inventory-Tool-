import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";

const SCANNER_REGION_ID = "barcode-scanner-camera-region";

export default function BarcodeScannerDialog({ open, onClose, onDetected, title = "Scan Barcode" }) {
  const [mode, setMode] = useState("keyboard");
  const [manualCode, setManualCode] = useState("");
  const [cameraError, setCameraError] = useState(false);
  const inputRef = useRef(null);
  const html5QrRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setManualCode("");
    setCameraError(false);
    if (mode === "keyboard") {
      const t = setTimeout(() => inputRef.current?.focus(), 100);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open, mode]);

  useEffect(() => {
    if (!open || mode !== "camera") return undefined;
    const html5Qr = new Html5Qrcode(SCANNER_REGION_ID);
    html5QrRef.current = html5Qr;
    html5Qr
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: 230 },
        (decodedText) => onDetected(decodedText),
        () => {}
      )
      .catch(() => setCameraError(true));

    return () => {
      const inst = html5QrRef.current;
      html5QrRef.current = null;
      if (inst) {
        inst
          .stop()
          .then(() => inst.clear())
          .catch(() => {});
      }
    };
  }, [open, mode, onDetected]);

  function handleClose() {
    setMode("keyboard");
    onClose();
  }

  function submitManual() {
    if (manualCode.trim()) {
      onDetected(manualCode.trim());
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Tabs value={mode} onChange={(_, v) => setMode(v)} sx={{ mb: 2 }}>
          <Tab value="keyboard" label="Scanner / Keyboard" />
          <Tab value="camera" label="Camera" />
        </Tabs>

        {mode === "keyboard" && (
          <Box>
            <Typography variant="body2" color="text.secondary" mb={1.5}>
              Scan with a handheld/USB scanner (it types automatically), or type the code and press Enter.
            </Typography>
            <TextField
              inputRef={inputRef}
              autoFocus
              fullWidth
              label="Barcode / QR value"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submitManual();
                }
              }}
            />
          </Box>
        )}

        {mode === "camera" && (
          <Box>
            {cameraError && (
              <Alert severity="warning" sx={{ mb: 1.5 }}>
                Couldn't access the camera. Check permissions, or use the Scanner/Keyboard tab instead.
              </Alert>
            )}
            <Box id={SCANNER_REGION_ID} sx={{ width: "100%", minHeight: 260 }} />
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
        {mode === "keyboard" && (
          <Button variant="contained" onClick={submitManual} disabled={!manualCode.trim()}>
            Submit
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
