import { useQuery } from "@tanstack/react-query";
import apiClient from "./client";

export function useDashboardSummary({ enabled = true } = {}) {
  return useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: async () => (await apiClient.get("/dashboard/summary")).data,
    refetchInterval: 30000,
    enabled,
  });
}

export function useAlerts() {
  return useQuery({
    queryKey: ["alerts"],
    queryFn: async () => (await apiClient.get("/dashboard/alerts")).data,
    refetchInterval: 30000,
  });
}
