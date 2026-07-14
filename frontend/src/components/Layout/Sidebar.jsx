import { NavLink } from "react-router-dom";
import Drawer from "@mui/material/Drawer";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Toolbar from "@mui/material/Toolbar";
import DashboardIcon from "@mui/icons-material/Dashboard";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import GroupIcon from "@mui/icons-material/Group";
import AssessmentIcon from "@mui/icons-material/Assessment";
import DownloadIcon from "@mui/icons-material/Download";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import AddPhotoAlternateIcon from "@mui/icons-material/AddPhotoAlternate";
import StorefrontIcon from "@mui/icons-material/Storefront";
import TimelineIcon from "@mui/icons-material/Timeline";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import EventRepeatIcon from "@mui/icons-material/EventRepeat";
import WarehouseIcon from "@mui/icons-material/Warehouse";
import LocalPrintshopIcon from "@mui/icons-material/LocalPrintshop";
import ContactsIcon from "@mui/icons-material/Contacts";

import { useAuth } from "../../context/AuthContext";

const drawerWidth = 230;

const NAV_ITEMS = [
  { label: "Dashboard", icon: <DashboardIcon />, to: "/", roles: null },
  { label: "Inventory", icon: <Inventory2Icon />, to: "/inventory", roles: null },
  { label: "Upload Inventory", icon: <ReceiptLongIcon />, to: "/inventory/upload-invoice", roles: null },
  { label: "Local Purchase", icon: <AddPhotoAlternateIcon />, to: "/local-purchase", roles: null },
  { label: "Purchase Summary", icon: <StorefrontIcon />, to: "/inventory/purchase-summary", roles: null },
  { label: "Price Trends", icon: <TimelineIcon />, to: "/inventory/price-trends", roles: null },
  { label: "Supplier Financials", icon: <AccountBalanceIcon />, to: "/inventory/suppliers", roles: null },
  { label: "Batch / FIFO", icon: <EventRepeatIcon />, to: "/inventory/batch-recommendations", roles: null },
  { label: "Stock Availability", icon: <WarehouseIcon />, to: "/inventory/availability", roles: null },
  { label: "Barcode Labels", icon: <LocalPrintshopIcon />, to: "/inventory/labels", roles: null },
  { label: "BOM Check", icon: <FactCheckIcon />, to: "/bom", roles: null },
  { label: "Purchase", icon: <ShoppingCartIcon />, to: "/purchase", roles: null },
  { label: "Vendors", icon: <ContactsIcon />, to: "/purchase/vendors", roles: null },
  { label: "Allocate Stock", icon: <AccountTreeIcon />, to: "/projects", roles: null },
  { label: "Reports", icon: <AssessmentIcon />, to: "/reports", roles: null },
  { label: "Template", icon: <DownloadIcon />, to: "/templates", roles: null },
  { label: "Users", icon: <GroupIcon />, to: "/users", roles: ["SUPER_ADMIN"] },
];

export default function Sidebar() {
  const { user } = useAuth();

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        [`& .MuiDrawer-paper`]: { width: drawerWidth, boxSizing: "border-box" },
      }}
    >
      <Toolbar />
      <List sx={{ mt: 1 }}>
        {NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(user?.role)).map((item) => (
          <ListItemButton
            key={item.to}
            component={NavLink}
            to={item.to}
            end
            sx={{
              mx: 1,
              mb: 0.5,
              borderRadius: 2,
              "&.active": {
                bgcolor: "primary.main",
                color: "#fff",
                "& .MuiListItemIcon-root": { color: "#fff" },
              },
            }}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        ))}
      </List>
    </Drawer>
  );
}
