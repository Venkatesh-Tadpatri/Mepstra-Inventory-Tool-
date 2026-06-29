import Chip from "@mui/material/Chip";

const COLORS = {
  Available: { bg: "#e6f6ec", color: "#1f9d55" },
  Shortage: { bg: "#fff4e0", color: "#c77700" },
  "Out of Stock": { bg: "#fde8e8", color: "#c62828" },
};

export default function StatusChip({ status }) {
  const style = COLORS[status] || COLORS.Available;
  return (
    <Chip
      label={status}
      size="small"
      sx={{ bgcolor: style.bg, color: style.color, fontWeight: 700 }}
    />
  );
}
