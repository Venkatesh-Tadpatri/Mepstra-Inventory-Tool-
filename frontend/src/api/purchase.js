import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "./client";

export function useRecommendations() {
  return useQuery({
    queryKey: ["purchase-recommendations"],
    queryFn: async () => (await apiClient.get("/purchase/recommendations")).data,
  });
}

export function usePurchaseOrders() {
  return useQuery({
    queryKey: ["purchase-orders"],
    queryFn: async () => (await apiClient.get("/purchase/orders")).data,
  });
}

export function useVendorSuggestions(itemId) {
  return useQuery({
    queryKey: ["vendor-suggestions", itemId],
    enabled: Boolean(itemId),
    queryFn: async () =>
      (
        await apiClient.get("/purchase/vendor-suggestions", {
          params: { item_id: itemId },
        })
      ).data,
  });
}

export function useAllVendors() {
  return useQuery({
    queryKey: ["vendor-suggestions", "all"],
    queryFn: async () => (await apiClient.get("/purchase/vendor-suggestions")).data,
  });
}

export function useRegisteredVendors() {
  return useQuery({
    queryKey: ["registered-vendors"],
    queryFn: async () => (await apiClient.get("/purchase/vendors/registered")).data,
  });
}

export function useMaterialLookup() {
  return useMutation({
    mutationFn: async (q) => (await apiClient.get("/purchase/material-lookup", { params: { q } })).data,
  });
}

export function useRegisterVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await apiClient.post("/purchase/vendors/register", payload)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["registered-vendors"] });
    },
  });
}

export function useDeleteRegisteredVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (vendorId) => apiClient.delete(`/purchase/vendors/registered/${vendorId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["registered-vendors"] });
    },
  });
}

export function useSetRequisitionVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, vendor }) =>
      (await apiClient.put(`/purchase/recommendations/${id}/vendor`, { vendor })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-recommendations"] });
    },
  });
}

export function useCreatePurchaseOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await apiClient.post("/purchase/orders", payload)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      queryClient.invalidateQueries({ queryKey: ["purchase-recommendations"] });
    },
  });
}

export function useUpdatePurchaseOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }) =>
      (await apiClient.put(`/purchase/orders/${id}/status`, { status })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}
