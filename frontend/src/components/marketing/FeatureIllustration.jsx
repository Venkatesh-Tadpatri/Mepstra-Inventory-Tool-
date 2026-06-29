import Box from "@mui/material/Box";

import warehouseShelf from "../../assets/images/warehouse-shelf.png";
import excelGrid from "../../assets/images/excel-grid.png";
import electricalPanel from "../../assets/images/electrical-panel.png";
import deliveryTruck from "../../assets/images/delivery-truck.png";

const IMAGES = {
  warehouse: warehouseShelf,
  excel: excelGrid,
  panel: electricalPanel,
  delivery: deliveryTruck,
};

export default function FeatureIllustration({ type, color }) {
  const src = IMAGES[type];
  if (!src) return null;

  return (
    <Box
      sx={{
        mt: 2,
        height: 110,
        borderRadius: 2,
        overflow: "hidden",
        background: `linear-gradient(135deg, ${color}1a, ${color}08)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Box
        component="img"
        src={src}
        alt=""
        sx={{ height: "100%", width: "100%", objectFit: "contain", p: 1 }}
      />
    </Box>
  );
}
