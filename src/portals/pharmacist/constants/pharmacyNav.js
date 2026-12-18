import {
  LayoutDashboard,
  FileText,
  PackageCheck,
  Boxes,
  AlertTriangle,
  ClipboardList,
  Truck,
  BarChart3,
  ShieldCheck,
  CalendarClock,
  Bell,
} from 'lucide-react';

// Absolute paths on purpose: this sidebar is always mounted alongside the
// current page (not inside its Outlet), so a relative `to` resolves against
// whatever sub-route is currently active and compounds on every click
// (e.g. /prescriptions -> /prescriptions/inventory). Absolute paths sidestep
// that entirely.
const BASE = '/portal/pharmacist';

// Final module structure per the hospital architecture. Notifications, Help
// and Profile/Settings/Logout stay in the header/user menu, not the sidebar.
// There is no standalone "Patients" tab — patient context surfaces inside
// Prescriptions/Dispensing instead.
// True when `pathname` belongs to this nav item: its own page, a sub-page
// (e.g. /dispensing/RX-2036) or a related page listed in `also`.
export const isNavActive = (item, pathname) => {
  const p = pathname.replace(/\/$/, '');
  if (p === item.to) return true;
  if (item.end) return false;
  return p.startsWith(`${item.to}/`) || (item.also || []).some((a) => p === a || p.startsWith(`${a}/`));
};

export const PHARMACY_NAV = [
  {
    group: 'Pharmacy',
    items: [
      { label: 'Dashboard', to: BASE, icon: LayoutDashboard, end: true },
      { label: 'Prescriptions', to: `${BASE}/prescriptions`, icon: FileText },
      { label: 'Dispensing', to: `${BASE}/dispensing`, icon: PackageCheck },
    ],
  },
  {
    group: 'Inventory & Stock',
    items: [
      { label: 'Inventory', to: `${BASE}/inventory`, icon: Boxes },
      { label: 'Stock Alerts', to: `${BASE}/alerts`, icon: AlertTriangle },
      { label: 'Expiry Tracking', to: `${BASE}/expiry`, icon: CalendarClock },
    ],
  },
  {
    group: 'Procurement',
    items: [
      { label: 'Purchase Orders', to: `${BASE}/purchase-orders`, icon: ClipboardList, also: [`${BASE}/goods-received`] },
      { label: 'Suppliers', to: `${BASE}/suppliers`, icon: Truck },
    ],
  },
  {
    group: 'Reports & Compliance',
    items: [
      { label: 'Reports & Analytics', to: `${BASE}/reports`, icon: BarChart3 },
      { label: 'Audit & Compliance', to: `${BASE}/audit`, icon: ShieldCheck },
      { label: 'Notifications', to: `${BASE}/notifications`, icon: Bell },
    ],
  },
];
