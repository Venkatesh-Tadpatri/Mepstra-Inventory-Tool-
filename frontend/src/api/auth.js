import { useQuery } from "@tanstack/react-query";
import apiClient from "./client";

export async function login(email, password) {
  const { data } = await apiClient.post("/auth/login", { email, password });
  return data;
}

export async function fetchMe() {
  const { data } = await apiClient.get("/auth/me");
  return data;
}

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: fetchMe });
}

export async function changePassword(currentPassword, newPassword) {
  await apiClient.put("/auth/me/password", {
    current_password: currentPassword,
    new_password: newPassword,
  });
}

export async function forgotPassword(email) {
  const { data } = await apiClient.post("/auth/forgot-password", { email });
  return data;
}

export async function resetPassword({ email, otp, newPassword, confirmPassword }) {
  await apiClient.post("/auth/reset-password", {
    email,
    otp,
    new_password: newPassword,
    confirm_password: confirmPassword,
  });
}
