import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "./client";

export function useProjects() {
  return useQuery({
    queryKey: ["projects"],
    queryFn: async () => (await apiClient.get("/projects")).data,
  });
}

export function useAllocations() {
  return useQuery({
    queryKey: ["allocations"],
    queryFn: async () => (await apiClient.get("/projects/allocations")).data,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await apiClient.post("/projects", payload)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useCreateAllocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await apiClient.post("/projects/allocations", payload)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["allocations"] });
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}

export function useProjectSummary(projectId) {
  return useQuery({
    queryKey: ["project-summary", projectId],
    queryFn: async () => (await apiClient.get(`/projects/${projectId}/summary`)).data,
    enabled: !!projectId,
  });
}

export function useUpdateAllocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, ...payload }) =>
      (await apiClient.put(`/projects/${projectId}/allocations`, payload)).data,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["allocations"] });
      queryClient.invalidateQueries({ queryKey: ["project-summary", variables.projectId] });
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}
