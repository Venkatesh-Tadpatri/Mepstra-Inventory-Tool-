import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import { brand } from "../../theme";

const DEFAULT_ACCEPT = {
  "text/csv": [".csv"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "application/vnd.ms-excel": [".xls"],
};

export default function FileDropzone({
  onFileSelected,
  file,
  hint = "Expected columns: Item Code, Item Description, Required Qty",
  label = "Drag & drop your file here, or click to browse",
  accept = DEFAULT_ACCEPT,
}) {
  const onDrop = useCallback(
    (accepted) => {
      if (accepted?.[0]) onFileSelected(accepted[0]);
    },
    [onFileSelected]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept,
  });

  return (
    <Box
      {...getRootProps()}
      sx={{
        border: `2px dashed ${isDragActive ? brand.blue : "#cfd8dc"}`,
        borderRadius: 2,
        p: 4,
        textAlign: "center",
        cursor: "pointer",
        bgcolor: isDragActive ? "rgba(47,111,237,0.05)" : "transparent",
      }}
    >
      <input {...getInputProps()} />
      <UploadFileIcon sx={{ fontSize: 40, color: brand.blue, mb: 1 }} />
      <Typography
        variant="body1"
        fontWeight={600}
        sx={{ wordBreak: "break-word", overflowWrap: "break-word", px: 1 }}
      >
        {file ? file.name : label}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {hint}
      </Typography>
    </Box>
  );
}
