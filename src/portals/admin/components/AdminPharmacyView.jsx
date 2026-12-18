import React, { useState } from 'react';
import {
  Pill,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  Package,
  Calendar,
  DollarSign,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export const AdminPharmacyView = () => {
  const { pharmacyItems, formatINR } = useAdmin();
  const [searchQuery, setSearchQuery] = useState(''); // local: each page searches on its own
  const [categoryFilter, setCategoryFilter] = useState('All');

  const categories = ['All', ...new Set(pharmacyItems.map((p) => p.category).filter(Boolean))];

  const filteredItems = pharmacyItems.filter((item) => {
    const q = searchQuery.toLowerCase().trim();
    const name = (item.name || '').toLowerCase();
    const code = (item.code || '').toLowerCase();
    const category = (item.category || '').toLowerCase();

    const matchesSearch = !q || name.includes(q) || code.includes(q) || category.includes(q);
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Pharmacy & Formulary Inventory</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200">
              {pharmacyItems.length} Stock Units Managed
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Essential medicines stock, unit prices, batch expiries, and reorder levels.
          </p>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="relative w-full md:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by drug name, RX code, or category..."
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
                  {c === 'All' ? 'All Drug Categories' : c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Pharmacy Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Drug Code</th>
                <th className="py-3 px-4">Medication Name</th>
                <th className="py-3 px-3">Therapeutic Category</th>
                <th className="py-3 px-3">In-Stock Count</th>
                <th className="py-3 px-3">Unit Price (₹)</th>
                <th className="py-3 px-3">Batch Expiry</th>
                <th className="py-3 px-4">Stock Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No pharmacy items found.
                  </td>
                </tr>
              )}
              {filteredItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                    {item.code}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-900">
                    {item.name}
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]">
                      {item.category}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 font-mono font-semibold text-slate-800">
                    {item.stock} <span className="text-slate-400 font-normal">{item.unit}</span>
                  </td>
                  <td className="py-3.5 px-3 font-mono font-bold text-slate-900">
                    {formatINR(item.price)}
                  </td>
                  <td className="py-3.5 px-3 font-mono text-slate-500 text-[11px]">
                    {item.expiryDate}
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
    </div>
  );
};

export default AdminPharmacyView;
