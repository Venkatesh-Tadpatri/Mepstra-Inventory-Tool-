import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "./client";

export function useBomList() {
  return useQuery({
    queryKey: ["boms"],
    queryFn: async () => (await apiClient.get("/bom")).data,
  });
}

export function useUploadBom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectName, file }) => {
      const formData = new FormData();
      formData.append("project_name", projectName);
      formData.append("file", file);
      const { data } = await apiClient.post("/bom/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["boms"] }),
  });
}

export function useDeleteBom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (bomId) => {
      await apiClient.delete(`/bom/${bomId}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["boms"] }),
  });
}

export function useProjectBomItems(projectName) {
  return useQuery({
    queryKey: ["bom-latest-for-project", projectName],
    queryFn: async () =>
      (await apiClient.get("/bom/latest-for-project", { params: { project_name: projectName } })).data,
    enabled: Boolean(projectName),
    retry: false,
    throwOnError: false,
  });
}

export function useRunBomCheck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (bomId) => (await apiClient.post(`/bom/${bomId}/check`)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}

export function useBomReports(filters = {}) {
  const { month, year, projectName, startDate, endDate } = filters;
  return useQuery({
    queryKey: ["bom-reports", month, year, projectName, startDate, endDate],
    queryFn: async () =>
      (
        await apiClient.get("/bom/reports/list", {
          params: {
            month: month || undefined,
            year: year || undefined,
            project_name: projectName || undefined,
            start_date: startDate || undefined,
            end_date: endDate || undefined,
          },
        })
      ).data,
  });
}

export async function downloadBomTemplate() {
  const response = await apiClient.get("/bom/template", { responseType: "blob" });
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", "bom_upload_template.xlsx");
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
