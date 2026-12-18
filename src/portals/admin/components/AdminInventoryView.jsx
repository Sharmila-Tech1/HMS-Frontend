import React, { useState } from 'react';
import {
  Package,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  Boxes,
  Truck,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { ApiPendingNotice } from './ApiPendingNotice';

// ponytail: no medical inventory API on the backend yet; set to false once it exists and wire the data in AdminContext
const INVENTORY_API_PENDING = true;

export const AdminInventoryView = () => {
  const { inventoryItems } = useAdmin();
  const [searchQuery, setSearchQuery] = useState(''); // local: each page searches on its own
  const [categoryFilter, setCategoryFilter] = useState('All');

  const categories = ['All', ...new Set(inventoryItems.map((i) => i.category).filter(Boolean))];

  const filteredItems = inventoryItems.filter((item) => {
    const q = searchQuery.toLowerCase().trim();
    const name = (item.itemName || '').toLowerCase();
    const code = (item.itemCode || '').toLowerCase();
    const supplier = (item.supplier || '').toLowerCase();

    const matchesSearch = !q || name.includes(q) || code.includes(q) || supplier.includes(q);
    const matchesCat = categoryFilter === 'All' || item.category === categoryFilter;

    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Hospital Medical Inventory & Supplies</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
              {INVENTORY_API_PENDING ? 'API integration pending' : <>{inventoryItems.length} Stock SKU Lines</>}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Surgical consumables, PPE supplies, infusion equipment, and emergency stock thresholds.
          </p>
        </div>
      </div>

      {INVENTORY_API_PENDING ? (
        <ApiPendingNotice title="Medical Inventory: API Integration Pending">Stock items, reorder thresholds and suppliers will appear here as soon as the backend provides the inventory API.</ApiPendingNotice>
      ) : (
      <>
      {/* Filter and Search */}
      <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="relative w-full md:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by SKU, consumable name, or vendor..."
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Supply Categories' : c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Item SKU</th>
                <th className="py-3 px-4">Consumable Name</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Available Stock</th>
                <th className="py-3 px-3">Reorder Threshold</th>
                <th className="py-3 px-3">Authorized Supplier</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No inventory items found.
                  </td>
                </tr>
              )}
              {filteredItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                    {item.itemCode}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-900">
                    {item.itemName}
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]">
                      {item.category}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 font-mono font-semibold text-slate-800">
                    {item.currentStock} <span className="text-slate-400 font-normal">{item.unit}</span>
                  </td>
                  <td className="py-3.5 px-3 font-mono text-slate-500 text-[11px]">
                    {item.minThreshold} {item.unit}
                  </td>
                  <td className="py-3.5 px-3 text-slate-600 text-[11px]">
                    {item.supplier}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block ${
                        item.status === 'Low Stock'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}
    </div>
  );
};

export default AdminInventoryView;
