import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "./client";

export function useItems() {
  return useQuery({
    queryKey: ["items"],
    queryFn: async () => (await apiClient.get("/inventory/items")).data,
  });
}

export function useLookupItemByCode() {
  return useMutation({
    mutationFn: async (code) =>
      (await apiClient.get("/inventory/items/lookup", { params: { code } })).data,
  });
}

export async function fetchItemSymbolUrl(itemId, kind = "barcode") {
  const response = await apiClient.get(`/inventory/items/${itemId}/symbol.png`, {
    params: { kind },
    responseType: "blob",
  });
  return window.URL.createObjectURL(new Blob([response.data], { type: "image/png" }));
}

export function useItemInvoiceHistory(itemId) {
  return useQuery({
    queryKey: ["item-invoice-history", itemId],
    enabled: Boolean(itemId),
    queryFn: async () => (await apiClient.get(`/inventory/items/${itemId}/invoice-history`)).data,
  });
}

export function useStockAvailability() {
  return useQuery({
    queryKey: ["stock-availability"],
    queryFn: async () => (await apiClient.get("/inventory/availability")).data,
  });
}

export function useBatchRecommendations(itemId, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["batch-recommendations", itemId || "all"],
    enabled,
    queryFn: async () =>
      (
        await apiClient.get("/inventory/batch-recommendations", {
          params: itemId ? { item_id: itemId } : {},
        })
      ).data,
  });
}

export function usePriceTrends(params = {}) {
  return useQuery({
    queryKey: ["price-trends", params],
    queryFn: async () => (await apiClient.get("/inventory/price-trends", { params })).data,
  });
}

export function useSupplierFinancials() {
  return useQuery({
    queryKey: ["supplier-financials"],
    queryFn: async () => (await apiClient.get("/inventory/suppliers/financials")).data,
  });
}

export function useVendorInvoices(vendor) {
  return useQuery({
    queryKey: ["vendor-invoices", vendor],
    enabled: Boolean(vendor),
    queryFn: async () =>
      (await apiClient.get("/inventory/items/upload-history", { params: { vendor, period: "all" } })).data,
  });
}

export function useCreateManualInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await apiClient.post("/inventory/items/manual-invoice", payload)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["supplier-financials"] });
      queryClient.invalidateQueries({ queryKey: ["upload-history"] });
      queryClient.invalidateQueries({ queryKey: ["vendor-invoices"] });
    },
  });
}

export function useConfirmFinancialInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, payload }) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("payload", JSON.stringify(payload));
      const { data } = await apiClient.post("/inventory/items/confirm-financial-invoice", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["supplier-financials"] });
      queryClient.invalidateQueries({ queryKey: ["upload-history"] });
      queryClient.invalidateQueries({ queryKey: ["vendor-invoices"] });
    },
  });
}

export function useUpdateInvoicePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }) =>
      (await apiClient.put(`/inventory/items/upload-history/${id}/payment`, payload)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["supplier-financials"] });
      queryClient.invalidateQueries({ queryKey: ["upload-history"] });
      queryClient.invalidateQueries({ queryKey: ["vendor-invoices"] });
    },
  });
}

export function useLocations() {
  return useQuery({
    queryKey: ["locations"],
    queryFn: async () => (await apiClient.get("/inventory/locations")).data,
  });
}

export function useTransactions(itemId) {
  return useQuery({
    queryKey: ["transactions", itemId],
    queryFn: async () =>
      (
        await apiClient.get("/inventory/transactions", {
          params: itemId ? { item_id: itemId } : {},
        })
      ).data,
  });
}

export function useCreateItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await apiClient.post("/inventory/items", payload)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["items"] }),
  });
}

export function useUpdateItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }) =>
      (await apiClient.put(`/inventory/items/${id}`, payload)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["items"] }),
  });
}

export function useDeleteItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id) => apiClient.delete(`/inventory/items/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["items"] }),
  });
}

export function useUploadItems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post("/inventory/items/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      queryClient.invalidateQueries({ queryKey: ["stock-availability"] });
    },
  });
}

export async function downloadItemTemplate() {
  const response = await apiClient.get("/inventory/items/template", { responseType: "blob" });
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", "inventory_upload_template.xlsx");
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export function useParseInvoice() {
  return useMutation({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post("/inventory/items/parse-invoice", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
  });
}

export function useConfirmInvoiceUpload() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, payload }) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("payload", JSON.stringify(payload));
      const { data } = await apiClient.post("/inventory/items/confirm-invoice-upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      queryClient.invalidateQueries({ queryKey: ["upload-history"] });
      queryClient.invalidateQueries({ queryKey: ["supplier-financials"] });
      queryClient.invalidateQueries({ queryKey: ["price-trends"] });
    },
  });
}

export function useParseExcelInventory() {
  return useMutation({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post("/inventory/items/parse-excel", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
  });
}

export function useConfirmExcelUpload() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, items }) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("payload", JSON.stringify({ items }));
      const { data } = await apiClient.post("/inventory/items/confirm-excel-upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      queryClient.invalidateQueries({ queryKey: ["stock-availability"] });
      queryClient.invalidateQueries({ queryKey: ["upload-history"] });
    },
  });
}

export function useUploadHistory({ period = "all", startDate = "", endDate = "" } = {}) {
  return useQuery({
    queryKey: ["upload-history", period, startDate, endDate],
    queryFn: async () =>
      (
        await apiClient.get("/inventory/items/upload-history", {
          params: {
            period,
            ...(startDate ? { start_date: startDate } : {}),
            ...(endDate ? { end_date: endDate } : {}),
          },
        })
      ).data,
  });
}

export function usePurchaseSummary({ startDate = "", endDate = "" } = {}) {
  return useQuery({
    queryKey: ["purchase-summary", startDate, endDate],
    queryFn: async () =>
      (
        await apiClient.get("/inventory/purchases/summary", {
          params: {
            ...(startDate ? { start_date: startDate } : {}),
            ...(endDate ? { end_date: endDate } : {}),
          },
        })
      ).data,
  });
}

export async function viewUploadHistoryFile(id, fileName) {
  const response = await apiClient.get(`/inventory/items/upload-history/${id}/file`, {
    responseType: "blob",
  });
  const contentType = response.headers["content-type"] || response.data.type || "application/octet-stream";
  const blob = new Blob([response.data], { type: contentType });
  const url = window.URL.createObjectURL(blob);
  const ext = (fileName || "").split(".").pop()?.toLowerCase();
  if (ext === "pdf") {
    window.open(url, "_blank");
  } else {
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", fileName || "download");
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  setTimeout(() => window.URL.revokeObjectURL(url), 10000);
}

export function useCreateLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await apiClient.post("/inventory/locations", payload)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["locations"] }),
  });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await apiClient.post("/inventory/transactions", payload)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}
