import Chip from "@mui/material/Chip";

const COLORS = {
  "Ready Stock": { bg: "#e6f6ec", color: "#1f9d55" },
  "1 Week": { bg: "#e8f0fe", color: "#2f6fed" },
  "15 Days": { bg: "#fff4e0", color: "#c77700" },
  "1 Month": { bg: "#feeee0", color: "#c2540a" },
  "Over 1 Month": { bg: "#fde8e8", color: "#c62828" },
  "Not enough data": { bg: "#eef0f6", color: "#666666" },
};

export default function LeadTimeChip({ label }) {
  const style = COLORS[label] || COLORS["Not enough data"];
  return (
    <Chip
      label={label || "Not enough data"}
      size="small"
      sx={{ bgcolor: style.bg, color: style.color, fontWeight: 700 }}
    />
  );
}
