import React, { useState, useEffect } from 'react';
import {
  Pill,
  Search,
  Package,
  Users,
  Plus,
  RefreshCw,
  Phone,
  Mail,
  Clock,
  Edit2,
  AlertCircle
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { Pagination } from './Pagination.jsx';
import { resolvePharmacistFields } from '../utils/pharmacistFormValidation.js';
import { formatPersonName } from '../../../utils/format.jsx';
import { REGISTRATION_PRIMARY_BTN_CLASS } from '../utils/buttonStyles.js';

export const PharmacyView = () => {
  const {
    pharmacyItems,
    formatINR,
    pharmacists,
    loadingPharmacists,
    pharmacistsError,
    pharmacistPaginationMeta,
    fetchPharmacists,
    setIsPharmacistModalOpen,
    setPharmacistToEdit,
    setSelectedPharmacistForDetail,
    resetPharmacistSearch,
    // Admin portal: view-only roster (no Register / Edit, no formulary tab) on its own list API
    pharmacistReadOnly = false,
    pharmacistApiPath = 'GET /api/v1/superadmin/pharmacists',
  } = useHMS();

  const [activeTab, setActiveTab] = useState('pharmacists'); // 'pharmacists' | 'formularies'
  const [formularySearch, setFormularySearch] = useState('');
  const [pharmacistSearch, setPharmacistSearch] = useState('');

  // Clear module search & reset pending operations when navigating away from Pharmacy
  useEffect(() => {
    return () => {
      resetPharmacistSearch?.();
    };
  }, [resetPharmacistSearch]);

  // Pagination for Pharmacists Roster (10 records per page by default)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Server-side debounced search & pagination (GET /superadmin/pharmacists)
  useEffect(() => {
    if (activeTab === 'pharmacists') {
      const timer = setTimeout(() => {
        fetchPharmacists({
          page: currentPage,
          pageSize,
          search: pharmacistSearch,
        });
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [activeTab, currentPage, pageSize, pharmacistSearch, fetchPharmacists]);

  const handlePharmacistSearchChange = (value) => {
    setPharmacistSearch(value);
    setCurrentPage(1);
  };

  const totalRecords = pharmacistPaginationMeta?.total ?? pharmacists.length; // matches for the current search
  const registeredTotal = pharmacistPaginationMeta?.overallTotal ?? totalRecords; // everyone, for the header badges
  const totalPages = Math.max(1, pharmacistPaginationMeta?.totalPages || Math.ceil(totalRecords / pageSize));

  // Automatically adjust current page if total pages decreases
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  const handleRefreshPharmacists = () => {
    if (loadingPharmacists) return;
    fetchPharmacists({
      page: currentPage,
      pageSize,
      search: pharmacistSearch,
      manualSync: pharmacistReadOnly,
    });
  };

  // Filter Formularies (client-side inventory)
  const filteredFormularies = (pharmacyItems || []).filter(
    (i) =>
      i.name.toLowerCase().includes(formularySearch.toLowerCase()) ||
      i.category.toLowerCase().includes(formularySearch.toLowerCase()) ||
      i.code.toLowerCase().includes(formularySearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 break-words">Hospital Pharmacy & Central Dispensary</h1>
            <span className="text-[11px] sm:text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 shrink-0">
              {registeredTotal} Registered Staff · Lunar Hospitals HMS
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {pharmacistReadOnly
              ? 'View-only roster of dispensary pharmacists, their contact details and shift timings.'
              : 'Super Admin management of dispensary pharmacists roster, shifts, and medical supplies inventory.'}
          </p>
        </div>

        {/* Tab Switcher & Quick Actions */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto">
          {activeTab === 'pharmacists' && (
            <>
              <button
                type="button"
                onClick={handleRefreshPharmacists}
                disabled={loadingPharmacists}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer disabled:opacity-50 flex-1 sm:flex-none"
                title={pharmacistReadOnly ? 'Sync pharmacist records' : 'Reload Pharmacists from Backend API'}
                aria-label={pharmacistReadOnly ? 'Sync pharmacist records' : 'Refresh pharmacists'}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingPharmacists ? 'animate-spin text-teal-600' : ''}`} />
                <span>
                  {pharmacistReadOnly ? (loadingPharmacists ? 'Syncing...' : 'Sync') : 'Refresh'}
                </span>
              </button>

              {!pharmacistReadOnly && (
              <button
                type="button"
                onClick={() => {
                  setPharmacistToEdit?.(null);
                  setIsPharmacistModalOpen(true);
                }}
                className={`flex-1 sm:flex-none ${REGISTRATION_PRIMARY_BTN_CLASS}`}
              >
                <Plus className="w-4 h-4" />
                <span>Register Pharmacist</span>
              </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('pharmacists')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'pharmacists'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Pharmacists Staff Roster</span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
              activeTab === 'pharmacists' ? 'bg-teal-900 text-teal-100' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {registeredTotal}
          </span>
        </button>

        {!pharmacistReadOnly && (
        <button
          type="button"
          onClick={() => setActiveTab('formularies')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'formularies'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Hospital Formulary & Inventory</span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
              activeTab === 'formularies' ? 'bg-teal-900 text-teal-100' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {pharmacyItems?.length || 0}
          </span>
        </button>
        )}
      </div>

      {/* TAB 1: PHARMACISTS STAFF ROSTER */}
      {activeTab === 'pharmacists' && (
        <div className="space-y-4">
          {/* Pharmacists Search Bar */}
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative max-w-md w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={pharmacistSearch}
                onChange={(e) => handlePharmacistSearchChange(e.target.value)}
                placeholder="Search by name, username, email, phone, or ID (#)..."
                className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              />
            </div>

            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="font-mono text-[11px] font-medium bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                {pharmacists.length} on Page · {totalRecords} Total Registered
              </span>
            </div>
          </div>

          {/* Pharmacists Error Banner */}
          {pharmacistsError && (
            <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                {pharmacistReadOnly ? (
                  <span>
                    {pharmacistsError.message || 'Unable to sync pharmacist records. Please try again.'}
                  </span>
                ) : (
                  <span>
                    <strong>Live API Notice:</strong> {pharmacistsError.message || 'Could not synchronize pharmacists with backend.'}{' '}
                    <span className="font-mono text-[11px] bg-amber-100 px-1 py-0.5 rounded border border-amber-200">
                      {pharmacistApiPath}
                    </span>
                  </span>
                )}
              </div>
              <button
                onClick={handleRefreshPharmacists}
                className="text-xs font-semibold text-amber-800 underline hover:text-amber-950 cursor-pointer"
              >
                {pharmacistReadOnly ? 'Retry' : 'Retry API'}
              </button>
            </div>
          )}

          {/* Loading State */}
          {loadingPharmacists && pharmacists.length === 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 space-y-2">
              <RefreshCw className="w-7 h-7 text-teal-600 animate-spin mx-auto" />
              <p className="text-xs font-medium">
                {pharmacistReadOnly
                  ? 'Syncing pharmacist records...'
                  : `Fetching registered pharmacists (${pharmacistApiPath})...`}
              </p>
            </div>
          )}

          {/* Pharmacists Table / Roster */}
          {(!loadingPharmacists || pharmacists.length > 0) && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="overflow-x-auto min-w-0">
                <table className="w-full min-w-[780px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                      <th className="py-3 px-4 min-w-[200px]">Pharmacist Profile</th>
                      <th className="py-3 px-4 min-w-[200px]">Username & Email</th>
                      <th className="py-3 px-3 min-w-[130px]">Phone</th>
                      <th className="py-3 px-3 min-w-[140px]">Shift Timings</th>
                      <th className="py-3 px-3 min-w-[100px]">Status</th>
                      <th className="py-3 px-4 text-right min-w-[160px]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {pharmacists.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-500">
                          <Pill className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                          <p className="font-semibold text-slate-700">
                            {pharmacistSearch ? 'No matching pharmacists found.' : 'No registered pharmacists found in database.'}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {pharmacistSearch
                              ? 'Try adjusting your search criteria.'
                              : pharmacistReadOnly
                              ? 'Pharmacists registered by the Super Admin will appear here.'
                              : 'Click "Register Pharmacist" to add a new pharmacist account and profile.'}
                          </p>
                        </td>
                      </tr>
                    ) : (
                      pharmacists.map((phm, idx) => {
                        const {
                          pharmacistId,
                          fullName,
                          username,
                          email,
                          phone,
                          shiftLabel,
                          isActive,
                          pharmacistCode,
                        } = resolvePharmacistFields(phm, idx);

                        return (
                          <tr
                            key={pharmacistId || idx}
                            onClick={() => setSelectedPharmacistForDetail(phm)}
                            className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                          >
                            {/* Profile Name */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 font-bold flex items-center justify-center text-xs border border-teal-200 shrink-0">
                                  <Pill className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <span className="font-bold text-slate-900 hover:text-teal-700 block truncate">
                                    {formatPersonName(fullName)}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    {pharmacistCode}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Username & Email */}
                            <td className="py-3.5 px-4">
                              <div className="font-mono text-slate-800 font-medium">@{username || 'unassigned'}</div>
                              <div className="text-[11px] text-slate-500 truncate max-w-[220px]" title={email || undefined}>
                                {email || 'N/A'}
                              </div>
                            </td>

                            {/* Phone */}
                            <td className="py-3.5 px-3 font-mono text-slate-700 whitespace-nowrap">{phone || 'N/A'}</td>

                            {/* Shift */}
                            <td className="py-3.5 px-3">
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded whitespace-nowrap">
                                <Clock className="w-3.5 h-3.5 text-teal-600" />
                                {shiftLabel}
                              </span>
                            </td>

                            {/* Status */}
                            <td className="py-3.5 px-3">
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block ${
                                  isActive
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>

                            {/* Actions (Row click opens Details; stopPropagation prevents double trigger) */}
                            <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedPharmacistForDetail(phm)}
                                  className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                                >
                                  Details
                                </button>
                                {!pharmacistReadOnly && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPharmacistToEdit?.(phm);
                                      setIsPharmacistModalOpen(true);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                    <span>Edit</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Server-side Pagination for Pharmacists */}
              <Pagination
                currentPage={currentPage}
                totalRecords={totalRecords}
                pageSize={pageSize}
                onPageChange={(newPage) => setCurrentPage(newPage)}
                onPageSizeChange={(newSize) => {
                  setPageSize(newSize);
                  setCurrentPage(1);
                }}
                recordLabel="pharmacists"
                className="border-t border-slate-200"
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HOSPITAL FORMULARY & INVENTORY */}
      {activeTab === 'formularies' && (
        <div className="space-y-4">
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={formularySearch}
                onChange={(e) => setFormularySearch(e.target.value)}
                placeholder="Search medications by brand name, code, or class..."
                className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto min-w-0">
              <table className="w-full min-w-[700px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                    <th className="py-3 px-4">Drug Code</th>
                    <th className="py-3 px-4">Medicine Name & Formulation</th>
                    <th className="py-3 px-3">Therapeutic Class</th>
                    <th className="py-3 px-3">Dispensary Stock</th>
                    <th className="py-3 px-3">Unit Price (₹)</th>
                    <th className="py-3 px-3">Expiry Date</th>
                    <th className="py-3 px-4">Stock Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredFormularies.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-semibold text-teal-700">{item.code}</td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">{item.name}</td>
                      <td className="py-3.5 px-3 text-slate-600">{item.category}</td>
                      <td className="py-3.5 px-3 font-mono font-semibold text-slate-800">
                        {item.stock} {item.unit}
                      </td>
                      <td className="py-3.5 px-3 font-mono font-bold text-slate-900">{formatINR(item.price)}</td>
                      <td className="py-3.5 px-3 font-mono text-slate-600">{item.expiryDate}</td>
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
      )}
    </div>
  );
};

export default PharmacyView;
