import React, { useState } from 'react';
import { formatPersonName } from '../../../utils/format.jsx';
import {
  Receipt,
  Search,
  Filter,
  DollarSign,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  FileText,
  Clock,
  ArrowDownToLine,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { ApiPendingNotice } from './ApiPendingNotice';

// ponytail: no billing / invoice API on the backend yet; set to false once it exists and wire the data in AdminContext
const BILLING_API_PENDING = true;

export const AdminBillingView = () => {
  const { billingRecords, formatINR } = useAdmin();
  const [searchQuery, setSearchQuery] = useState(''); // local: each page searches on its own
  const [statusFilter, setStatusFilter] = useState('All');

  const statuses = ['All', 'Paid', 'Pending', 'Partially Paid'];

  const filteredInvoices = billingRecords.filter((inv) => {
    const q = searchQuery.toLowerCase().trim();
    const invNum = (inv.invoiceNumber || '').toLowerCase();
    const patientName = (inv.patientName || '').toLowerCase();
    const dept = (inv.department || '').toLowerCase();
    const services = (inv.services || '').toLowerCase();

    const matchesSearch =
      !q ||
      invNum.includes(q) ||
      patientName.includes(q) ||
      dept.includes(q) ||
      services.includes(q);

    const matchesStatus = statusFilter === 'All' || inv.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const totalBilled = billingRecords.reduce((sum, item) => sum + item.amount, 0);
  const totalCollected = billingRecords
    .filter((b) => b.status === 'Paid')
    .reduce((sum, item) => sum + item.paidAmount, 0);
  const totalPending = billingRecords
    .filter((b) => b.status !== 'Paid')
    .reduce((sum, item) => sum + (item.amount - item.paidAmount), 0);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Hospital Billing & Invoices</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
              {BILLING_API_PENDING ? 'API integration pending' : <>{billingRecords.length} Ledger Invoices</>}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Outpatient receipts, inpatient settlements, insurance claims, and tariff reconciliations.
          </p>
        </div>
      </div>

      {BILLING_API_PENDING ? (
        <ApiPendingNotice title="Billing & Invoices: API Integration Pending">Invoices, collections and outstanding amounts will appear here as soon as the backend provides the billing API.</ApiPendingNotice>
      ) : (
      <>
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 mb-1">Total Billed Tariffs</div>
          <div className="text-2xl font-bold font-mono text-slate-900">{formatINR(totalBilled)}</div>
          <div className="text-[11px] text-slate-400 mt-1">Across all clinical departments</div>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 mb-1">Collections Received</div>
          <div className="text-2xl font-bold font-mono text-emerald-700">{formatINR(totalCollected)}</div>
          <div className="text-[11px] text-emerald-600 mt-1">Settled & verified transactions</div>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 mb-1">Outstanding Receivables</div>
          <div className="text-2xl font-bold font-mono text-amber-700">{formatINR(totalPending)}</div>
          <div className="text-[11px] text-amber-600 mt-1">Pending insurance / patient copay</div>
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
              placeholder="Search by invoice number, patient, or department..."
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Payment Statuses' : s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Patient Name</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Amount (₹)</th>
                <th className="py-3 px-3">Payment Mode</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4">Services Rendered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredInvoices.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No invoices found.
                  </td>
                </tr>
              )}
              {filteredInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-900">{formatPersonName(inv.patientName)}</div>
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                      ID: #{inv.patientId}
                    </div>
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]">
                      {inv.department}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 font-mono text-slate-500 text-[11px]">
                    {inv.date}
                  </td>
                  <td className="py-3.5 px-3 font-mono font-bold text-slate-900">
                    {formatINR(inv.amount)}
                  </td>
                  <td className="py-3.5 px-3 text-slate-600">
                    {inv.paymentMethod}
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block ${
                        inv.status === 'Paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : inv.status === 'Pending'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-500 text-[11px] max-w-[220px] truncate">
                    {inv.services}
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

export default AdminBillingView;
