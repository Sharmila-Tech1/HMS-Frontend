import React, { useState } from 'react';
import { formatPersonName } from '../../../utils/format.jsx';
import {
  Activity,
  Search,
  Clock,
  CheckCircle2,
  AlertCircle,
  Building,
  User,
  Stethoscope,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export const AdminRadiologyView = () => {
  const { radiologyOrders } = useAdmin();
  const [searchQuery, setSearchQuery] = useState(''); // local: each page searches on its own

  const filteredOrders = radiologyOrders.filter((order) => {
    const q = searchQuery.toLowerCase().trim();
    const modality = (order.modality || '').toLowerCase();
    const orderNum = (order.orderNumber || '').toLowerCase();
    const patientName = (order.patientName || '').toLowerCase();
    const room = (order.scanRoom || '').toLowerCase();

    return !q || modality.includes(q) || orderNum.includes(q) || patientName.includes(q) || room.includes(q);
  });

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Radiology & Medical Imaging</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
              {radiologyOrders.length} Imaging Scans
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Diagnostic imaging orders (MRI, CT, X-Ray, Ultrasound), suite assignments, and radiologist findings.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search imaging order, modality, or patient..."
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          />
        </div>
      </div>

      {/* Radiology Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Modality / Scan</th>
                <th className="py-3 px-3">Patient</th>
                <th className="py-3 px-3">Scan Suite</th>
                <th className="py-3 px-3">Scheduled Time</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4">Radiologist Findings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No radiology orders found.
                  </td>
                </tr>
              )}
              {filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                    {order.orderNumber}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-900">{order.modality}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">Priority: {order.priority}</div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="font-semibold text-slate-800">{formatPersonName(order.patientName)}</div>
                    <div className="text-[10px] text-slate-400 font-mono">ID: #{order.patientId}</div>
                  </td>
                  <td className="py-3.5 px-3 text-slate-700">
                    {order.scanRoom}
                  </td>
                  <td className="py-3.5 px-3 font-mono text-slate-600 text-[11px]">
                    {order.scheduledTime}
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block ${
                        order.status === 'Report Ready'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-teal-100 text-teal-800'
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 text-[11px] max-w-[220px] truncate">
                    {order.findings}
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

export default AdminRadiologyView;
