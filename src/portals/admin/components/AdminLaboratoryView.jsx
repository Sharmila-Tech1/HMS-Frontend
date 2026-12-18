import React, { useState } from 'react';
import { formatPersonName } from '../../../utils/format.jsx';
import {
  FlaskConical,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  User,
  Stethoscope,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export const AdminLaboratoryView = () => {
  const { labOrders } = useAdmin();
  const [searchQuery, setSearchQuery] = useState(''); // local: each page searches on its own
  const [priorityFilter, setPriorityFilter] = useState('All');

  const priorities = ['All', 'Routine', 'Urgent', 'STAT'];

  const filteredOrders = labOrders.filter((order) => {
    const q = searchQuery.toLowerCase().trim();
    const testName = (order.testName || '').toLowerCase();
    const orderNum = (order.orderNumber || '').toLowerCase();
    const patientName = (order.patientName || '').toLowerCase();
    const docName = (order.doctorName || '').toLowerCase();

    const matchesSearch =
      !q ||
      testName.includes(q) ||
      orderNum.includes(q) ||
      patientName.includes(q) ||
      docName.includes(q);

    const matchesPriority = priorityFilter === 'All' || order.priority === priorityFilter;

    return matchesSearch && matchesPriority;
  });

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Laboratory & Pathology Investigations</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
              {labOrders.length} Diagnostic Orders
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Pathology tests, clinical chemistry, sample collection queues, and verified laboratory reports.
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
              placeholder="Search by test name, order #, patient, or physician..."
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              {priorities.map((p) => (
                <option key={p} value={p}>
                  {p === 'All' ? 'All Priorities' : p}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Lab Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Investigation Test</th>
                <th className="py-3 px-3">Patient</th>
                <th className="py-3 px-3">Requested By</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4">Analytical Findings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No lab orders found.
                  </td>
                </tr>
              )}
              {filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                    {order.orderNumber}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-900">{order.testName}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{order.category} · {order.sampleType}</div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="font-semibold text-slate-800">{formatPersonName(order.patientName)}</div>
                    <div className="text-[10px] text-slate-400 font-mono">ID: #{order.patientId}</div>
                  </td>
                  <td className="py-3.5 px-3 text-slate-700 font-medium">
                    {order.doctorName}
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block ${
                        order.priority === 'STAT'
                          ? 'bg-rose-100 text-rose-800 font-bold'
                          : order.priority === 'Urgent'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {order.priority}
                    </span>
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block ${
                        order.status === 'Completed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-teal-100 text-teal-800'
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 text-[11px] max-w-[220px] truncate">
                    {order.result}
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

export default AdminLaboratoryView;
