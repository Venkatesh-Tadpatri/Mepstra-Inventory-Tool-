import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Avatar from "@mui/material/Avatar";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import NotificationsIcon from "@mui/icons-material/Notifications";
import LogoutIcon from "@mui/icons-material/Logout";
import PersonIcon from "@mui/icons-material/Person";
import Badge from "@mui/material/Badge";

import Logo from "../../assets/Logo";
import { useAuth } from "../../context/AuthContext";
import { useAlerts } from "../../api/dashboard";

const ROLE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  STORE_MANAGER: "Store Manager",
  PURCHASE: "Purchase",
  PRODUCTION: "Production",
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { data: alerts } = useAlerts();
  const [anchorEl, setAnchorEl] = useState(null);
  const [alertAnchor, setAlertAnchor] = useState(null);

  const initials = (user?.name || "?")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }} elevation={2}>
      <Toolbar sx={{ display: "flex", justifyContent: "space-between" }}>
        <Logo size="medium" tagline backdrop={false} />

        <Box display="flex" alignItems="center" gap={1.5}>
          <Chip
            label={ROLE_LABELS[user?.role] || user?.role}
            size="small"
            sx={{ bgcolor: "rgba(255,255,255,0.15)", color: "#fff", fontWeight: 600 }}
          />

          <IconButton color="inherit" onClick={(e) => setAlertAnchor(e.currentTarget)}>
            <Badge badgeContent={alerts?.length || 0} color="error">
              <NotificationsIcon />
            </Badge>
          </IconButton>
          <Menu anchorEl={alertAnchor} open={Boolean(alertAnchor)} onClose={() => setAlertAnchor(null)}>
            {!alerts?.length && <MenuItem disabled>No active alerts</MenuItem>}
            {alerts?.slice(0, 8).map((a) => (
              <MenuItem key={a.id} onClick={() => setAlertAnchor(null)} sx={{ maxWidth: 320 }}>
                <Typography variant="body2" noWrap>
                  {a.message}
                </Typography>
              </MenuItem>
            ))}
          </Menu>

          <IconButton onClick={(e) => setAnchorEl(e.currentTarget)} size="small">
            <Avatar sx={{ width: 34, height: 34, bgcolor: "secondary.main", fontSize: 14 }}>
              {initials}
            </Avatar>
          </IconButton>
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
            <MenuItem disabled>
              <Typography variant="body2">{user?.name}</Typography>
            </MenuItem>
            <MenuItem
              onClick={() => {
                setAnchorEl(null);
                navigate("/profile");
              }}
            >
              <PersonIcon fontSize="small" sx={{ mr: 1 }} /> My Profile
            </MenuItem>
            <MenuItem onClick={logout}>
              <LogoutIcon fontSize="small" sx={{ mr: 1 }} /> Logout
            </MenuItem>
          </Menu>
        </Box>
      </Toolbar>
    </AppBar>
  );
}
