import { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Avatar from "@mui/material/Avatar";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Divider from "@mui/material/Divider";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import LockResetIcon from "@mui/icons-material/LockReset";

import { useMe, changePassword } from "../api/auth";
import { brand } from "../theme";

const ROLE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  STORE_MANAGER: "Store Manager",
  PURCHASE: "Purchase",
  PRODUCTION: "Production",
};

const emptyPasswordForm = { current_password: "", new_password: "", confirm_password: "" };

export default function Profile() {
  const { data: me, isLoading } = useMe();

  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const initials = (me?.name || "?")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function handleChangePassword() {
    setError("");
    setSuccess("");
    if (!passwordForm.current_password || !passwordForm.new_password) {
      setError("Please fill in both your current and new password.");
      return;
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setError("New password and confirmation do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await changePassword(passwordForm.current_password, passwordForm.new_password);
      setSuccess("Password updated successfully.");
      setPasswordForm(emptyPasswordForm);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to update password.");
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" mt={6}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={2}>
        My Profile
      </Typography>

      <Grid container spacing={2}>
        <Grid item xs={12} md={5}>
          <Paper sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center" mb={2}>
              <Avatar sx={{ width: 64, height: 64, bgcolor: brand.blue, fontSize: 22 }}>
                {initials}
              </Avatar>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  {me?.name}
                </Typography>
                <Chip
                  label={ROLE_LABELS[me?.role] || me?.role}
                  size="small"
                  sx={{ mt: 0.5, bgcolor: brand.navy, color: "#fff", fontWeight: 600 }}
                />
              </Box>
            </Stack>

            <Divider sx={{ mb: 2 }} />

            <Stack spacing={1.5}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Email
                </Typography>
                <Typography variant="body1">{me?.email}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Role
                </Typography>
                <Typography variant="body1">{ROLE_LABELS[me?.role] || me?.role}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Account Status
                </Typography>
                <Box>
                  <Chip
                    label={me?.is_active ? "Active" : "Inactive"}
                    size="small"
                    sx={{
                      bgcolor: me?.is_active ? "#e6f6ec" : "#fde8e8",
                      color: me?.is_active ? "#1f9d55" : "#c62828",
                      fontWeight: 700,
                    }}
                  />
                </Box>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Member Since
                </Typography>
                <Typography variant="body1">
                  {me?.created_at ? new Date(me.created_at).toLocaleDateString() : "-"}
                </Typography>
              </Box>
            </Stack>
          </Paper>
        </Grid>

        <Grid item xs={12} md={7}>
          <Paper sx={{ p: 3 }}>
            <Stack direction="row" spacing={1} alignItems="center" mb={2}>
              <LockResetIcon color="primary" />
              <Typography variant="h6" fontWeight={700}>
                Change Password
              </Typography>
            </Stack>

            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}
            {success && (
              <Alert severity="success" sx={{ mb: 2 }}>
                {success}
              </Alert>
            )}

            <Stack spacing={2} maxWidth={420}>
              <TextField
                label="Current Password"
                type="password"
                value={passwordForm.current_password}
                onChange={(e) =>
                  setPasswordForm((f) => ({ ...f, current_password: e.target.value }))
                }
              />
              <TextField
                label="New Password"
                type="password"
                value={passwordForm.new_password}
                onChange={(e) => setPasswordForm((f) => ({ ...f, new_password: e.target.value }))}
                helperText="At least 6 characters"
              />
              <TextField
                label="Confirm New Password"
                type="password"
                value={passwordForm.confirm_password}
                onChange={(e) =>
                  setPasswordForm((f) => ({ ...f, confirm_password: e.target.value }))
                }
              />
              <Button
                variant="contained"
                onClick={handleChangePassword}
                disabled={submitting}
                sx={{ alignSelf: "flex-start" }}
              >
                {submitting ? "Updating..." : "Update Password"}
              </Button>
            </Stack>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
