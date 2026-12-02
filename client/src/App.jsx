import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import LandingLayout from './layouts/LandingLayout';
import PortalLayout from './layouts/PortalLayout';
import { SkeletonCard } from './components/Skeleton';

const LandingPage = lazy(() => import('./pages/landing/LandingPage'));
const EmployeeDashboard = lazy(() => import('./pages/employee/EmployeeDashboard'));
const InventoryPage = lazy(() => import('./pages/employee/InventoryPage'));
const ReceiveStockPage = lazy(() => import('./pages/employee/ReceiveStockPage'));
const HistoryPage = lazy(() => import('./pages/employee/HistoryPage'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage'));
const LowStockPage = lazy(() => import('./pages/admin/LowStockPage'));
const EnquiriesPage = lazy(() => import('./pages/admin/EnquiriesPage'));

function RouteFallback() {
  return (
    <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
      {[1, 2, 3, 4].map((item) => <SkeletonCard key={item} />)}
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<LandingLayout />}>
          <Route path="/" element={<LandingPage />} />
        </Route>

        <Route path="/employee" element={<PortalLayout variant="employee" />}>
          <Route index element={<EmployeeDashboard />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="receive" element={<ReceiveStockPage />} />
          <Route path="history" element={<HistoryPage />} />
        </Route>

        <Route path="/admin" element={<PortalLayout variant="admin" />}>
          <Route index element={<AdminDashboard />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="receive" element={<ReceiveStockPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="low-stock" element={<LowStockPage />} />
          <Route path="enquiries" element={<EnquiriesPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
