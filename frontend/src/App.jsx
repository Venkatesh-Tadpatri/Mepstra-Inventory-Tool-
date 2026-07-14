import { Route, Routes } from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./components/Layout/AppLayout";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import InventoryList from "./pages/Inventory/InventoryList";
import StockTransactions from "./pages/Inventory/StockTransactions";
import UploadInvoice from "./pages/Inventory/UploadInvoice";
import LocalPurchaseUpload from "./pages/Inventory/LocalPurchaseUpload";
import PurchaseSummary from "./pages/Inventory/PurchaseSummary";
import PriceTrends from "./pages/Inventory/PriceTrends";
import SupplierFinancials from "./pages/Inventory/SupplierFinancials";
import BatchRecommendations from "./pages/Inventory/BatchRecommendations";
import AvailabilityReport from "./pages/Inventory/AvailabilityReport";
import BarcodeLabels from "./pages/Inventory/BarcodeLabels";
import BomUpload from "./pages/Bom/BomUpload";
import BomCheckResult from "./pages/Bom/BomCheckResult";
import PurchaseRecommendations from "./pages/Purchase/PurchaseRecommendations";
import PurchaseOrders from "./pages/Purchase/PurchaseOrders";
import VendorList from "./pages/Purchase/VendorList";
import ProjectAllocation from "./pages/Projects/ProjectAllocation";
import AllocationHistory from "./pages/Projects/AllocationHistory";
import UserManagement from "./pages/Users/UserManagement";
import Reports from "./pages/Reports";
import Templates from "./pages/Templates";
import Profile from "./pages/Profile";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <Routes>
      <Route path="/home" element={<Home />} />
      <Route path="/login" element={<Login />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="inventory" element={<InventoryList />} />
        <Route path="inventory/transactions" element={<StockTransactions />} />
        <Route path="inventory/upload-invoice" element={<UploadInvoice />} />
        <Route path="local-purchase" element={<LocalPurchaseUpload />} />
        <Route path="inventory/purchase-summary" element={<PurchaseSummary />} />
        <Route path="inventory/price-trends" element={<PriceTrends />} />
        <Route path="inventory/suppliers" element={<SupplierFinancials />} />
        <Route path="inventory/batch-recommendations" element={<BatchRecommendations />} />
        <Route path="inventory/availability" element={<AvailabilityReport />} />
        <Route path="inventory/labels" element={<BarcodeLabels />} />
        <Route path="bom" element={<BomUpload />} />
        <Route path="bom/:bomId" element={<BomCheckResult />} />
        <Route path="purchase" element={<PurchaseRecommendations />} />
        <Route path="purchase/orders" element={<PurchaseOrders />} />
        <Route path="purchase/vendors" element={<VendorList />} />
        <Route path="projects" element={<ProjectAllocation />} />
        <Route path="projects/history" element={<AllocationHistory />} />
        <Route path="reports" element={<Reports />} />
        <Route path="templates" element={<Templates />} />
        <Route path="profile" element={<Profile />} />
        <Route
          path="users"
          element={
            <ProtectedRoute roles={["SUPER_ADMIN"]}>
              <UserManagement />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
