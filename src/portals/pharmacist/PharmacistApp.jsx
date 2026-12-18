import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PharmacyLayout } from './layout/PharmacyLayout';
import { ToastProvider } from './components/Toast';
import { Dashboard } from './pages/Dashboard';
import { Prescriptions } from './pages/Prescriptions';
import { Dispensing } from './pages/Dispensing';
import { Inventory } from './pages/Inventory';
import { StockAlerts } from './pages/StockAlerts';
import { ExpiryTracking } from './pages/ExpiryTracking';
import { PurchaseOrders } from './pages/PurchaseOrders';
import { Suppliers } from './pages/Suppliers';
import { GoodsReceived } from './pages/GoodsReceived';
import { Reports } from './pages/Reports';
import { Audit } from './pages/Audit';
import { Notifications } from './pages/Notifications';
import { Help } from './pages/Help';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';

// All pharmacist routing lives inside this one entry point (mounted at
// /portal/pharmacist/* in the top-level App.jsx) so the rest of the app never
// needs to know about pharmacy-specific pages. There is no standalone
// Patients route — patient context surfaces inside Prescriptions/Dispensing.
// The shared ProtectedRoute sends users without a session to /login and other roles
// to their own portal, so only pharmacists reach these pages.
const PharmacistApp = () => (
  <ProtectedRoute allowedRole="pharmacist">
  <ToastProvider>
    <Routes>
      <Route element={<PharmacyLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="prescriptions" element={<Prescriptions />} />
        <Route path="dispensing" element={<Dispensing />} />
        <Route path="dispensing/:prescriptionId" element={<Dispensing />} />

        <Route path="inventory" element={<Inventory />} />
        <Route path="alerts" element={<StockAlerts />} />
        <Route path="expiry" element={<ExpiryTracking />} />

        <Route path="purchase-orders" element={<PurchaseOrders />} />
        <Route path="suppliers" element={<Suppliers />} />
        <Route path="goods-received" element={<GoodsReceived />} />

        <Route path="reports" element={<Reports />} />
        <Route path="audit" element={<Audit />} />

        <Route path="notifications" element={<Notifications />} />
        <Route path="help" element={<Help />} />

        {/* Removed modules (old bookmarks) and unknown paths fall back to the dashboard. */}
        <Route path="*" element={<Navigate to="/portal/pharmacist" replace />} />
      </Route>
    </Routes>
  </ToastProvider>
  </ProtectedRoute>
);

export default PharmacistApp;
