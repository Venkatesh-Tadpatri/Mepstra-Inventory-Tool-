import { useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "./client";

export function useExtractBillPhoto() {
  return useMutation({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post("/local-purchase/extract", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
  });
}

export function useConfirmLocalPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, payload }) => {
      const formData = new FormData();
      if (file) formData.append("file", file);
      formData.append("payload", JSON.stringify(payload));
      const { data } = await apiClient.post("/local-purchase/confirm", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      queryClient.invalidateQueries({ queryKey: ["upload-history"] });
    },
  });
}
