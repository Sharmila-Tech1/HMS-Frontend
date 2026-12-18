import React, { useState, useEffect } from 'react';
import { UserPlus, Search, Users2, BedDouble, Download, AlertCircle, RefreshCw, Edit2, ArrowRight, CalendarPlus } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import adminService from '../services/adminService';
import { usePagedList } from '../hooks/usePagedList';
import { Pagination } from '../../superadmin/components/Pagination.jsx';
import { buildPatientsCsv, buildPatientsXlsxBlob } from '../utils/patientExport';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Not Provided'];
const selectCls =
  'px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600';

// Input styling matching the Super Admin modals (also used by AdminSettingsView).
export const fieldCls = (err, bg = 'bg-slate-50') =>
  `w-full px-3 py-2 text-xs ${bg} border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
    err ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
  }`;
export const labelCls = 'block text-xs font-semibold text-slate-700 mb-1';
export const Req = () => <span className="text-rose-500">*</span>;
export const digits10 = (v) => (v || '').replace(/\D/g, '').slice(-10);

// Same table as the Super Admin Patient Management view; View / Edit open the shared Super Admin modals.
export const AdminPatientsView = () => {
  const {
    patients,
    patientsTotal,
    loadingPatients,
    patientsError,
    fetchPatients,
    setSelectedPatient,
    setIsPatientModalOpen,
    setPatientToEdit,
    showToast,
    setIsBookingModalOpen,
    setBookingPatient,
  } = useAdmin();
  const [searchQuery, setSearchQuery] = useState(''); // local: each page searches on its own

  const [selectedBloodGroup, setSelectedBloodGroup] = useState('');

  // Pagination state (10 records per page by default)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Search, filter and paging run on the server across every patient
  const {
    items: paginatedPatients,
    total: totalMatches,
    loading: loadingPage,
    error: pageError,
    reload,
  } = usePagedList(adminService.getPatientsPage, {
    page: currentPage,
    pageSize,
    search: searchQuery.trim(),
    filters: { BloodGroup: selectedBloodGroup },
  });

  // Refetch the page whenever the full list reloads (Refresh, register, edit)
  useEffect(() => {
    reload();
  }, [patients, reload]);

  // Pagination: reset to page 1 when filters change, clamp when the list shrinks
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedBloodGroup]);

  const totalPages = Math.max(1, Math.ceil(totalMatches / pageSize));
  useEffect(() => {
    if (!loadingPage && currentPage > totalPages) setCurrentPage(totalPages);
  }, [loadingPage, totalPages, currentPage]);

  const loading = loadingPatients || loadingPage;
  const listError = pageError || patientsError;

  // Exports all patient records matching the active search & filters (SHI-ADM-007, BUG_005).
  const [exporting, setExporting] = useState(false);
  const handleExport = async (format = 'csv') => {
    if (exporting) return;
    setExporting(true);
    let matched;
    try {
      matched = await adminService.getAllPatients({
        search: searchQuery.trim(),
        filters: { BloodGroup: selectedBloodGroup },
        forceRefresh: true,
      });
    } catch (err) {
      showToast('Export Failed', err.response?.data?.message || err.message || 'Could not load patient records.', 'warning');
      return;
    } finally {
      setExporting(false);
    }

    if (!matched || matched.length === 0) {
      showToast('No Matching Records', 'No patient records match the current search or filters to export.', 'warning');
      return;
    }

    const dateStamp = new Date().toISOString().split('T')[0];
    const blob =
      format === 'xlsx'
        ? buildPatientsXlsxBlob(matched)
        : new Blob([buildPatientsCsv(matched)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lunar-hospitals-patients-${dateStamp}.${format === 'xlsx' ? 'xlsx' : 'csv'}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Export Complete', `Exported ${matched.length} matching patient record${matched.length === 1 ? '' : 's'}.`);
  };

  const handleRefresh = async () => {
    if (loading) return;
    await fetchPatients();
    reload();
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Patient Management & Electronic Records</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
              {patientsTotal} Total Patients · Lunar Hospitals
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Admin intake console: Attendant verification, optional blood group registries, and bed allocations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleRefresh}
            disabled={loading}
            title="Refresh patient records"
            aria-label="Refresh patient records"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-700 bg-white border border-teal-300 hover:bg-teal-50 rounded-lg transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
          <button
            onClick={() => handleExport('csv')}
            disabled={exporting}
            title="Export filtered patient records to CSV"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
          <button
            onClick={() => handleExport('xlsx')}
            disabled={exporting}
            title="Export filtered patient records to Excel (.xlsx) with phone numbers formatted as text"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-teal-600" />
            <span>{exporting ? 'Exporting...' : 'Export Excel'}</span>
          </button>
          <button
            onClick={() => setIsPatientModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Register New Patient</span>
          </button>
          <button
            onClick={() => setIsBookingModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono tracking-widest font-semibold text-slate-800 bg-white border border-slate-300 rounded-full hover:border-teal-700 hover:text-teal-800 hover:bg-teal-50/50 transition-all cursor-pointer shadow-xs whitespace-nowrap"
          >
            <span>BOOK APPOINTMENT</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-700" />
          </button>
        </div>
      </div>

      {/* Live API Notice */}
      {listError && (
        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <span className="font-bold">Notice:</span> {listError}
            </span>
          </div>
          <button
            onClick={handleRefresh}
            className="px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 rounded border border-amber-300 transition-colors cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="relative w-full md:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, MRN, phone (+91), or attendant..."
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <select value={selectedBloodGroup} onChange={(e) => setSelectedBloodGroup(e.target.value)} className={selectCls}>
              <option value="">All Blood Groups</option>
              {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Patients Data Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">MRN</th>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Attendant / Relative</th>
                <th className="py-3 px-3">Blood Group</th>
                <th className="py-3 px-3">Admission & Bed</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading && paginatedPatients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <RefreshCw className="w-6 h-6 text-teal-600 animate-spin mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-700">Fetching Patient Records...</p>
                  </td>
                </tr>
              ) : paginatedPatients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <AlertCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-700">No matching patient records found</p>
                    <p className="text-xs text-slate-400 mt-0.5">Try searching with a different name or phone number.</p>
                  </td>
                </tr>
              ) : (
                paginatedPatients.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedPatient(p)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-[11px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 whitespace-nowrap">
                        {p.mrn}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 capitalize">{p.name}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>{p.gender}</span>
                        <span>·</span>
                        <span className="whitespace-nowrap">{p.age} yrs</span>
                        <span>·</span>
                        <span className="font-mono">{p.phone}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 font-medium text-slate-800">
                        <Users2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span className="capitalize">{p.relative?.name || '—'}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        <span className="font-semibold text-slate-600">{p.relative?.relationship}</span>
                        {p.relative?.phone && <span> · <span className="font-mono text-slate-600">{p.relative.phone}</span></span>}
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      {p.bloodGroup ? (
                        <span className="font-mono font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-xs">
                          {p.bloodGroup}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 italic">Optional / Not Given</span>
                      )}
                    </td>

                    <td className="py-3.5 px-3">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block ${
                          p.status === 'Critical'
                            ? 'bg-rose-100 text-rose-800'
                            : p.status === 'Admitted'
                            ? 'bg-amber-100 text-amber-800'
                            : p.status === 'Discharged'
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-teal-100 text-teal-800'
                        }`}
                      >
                        {p.status}
                      </span>
                      {p.wardBed && (
                        <div className="text-[10px] text-slate-600 font-mono mt-0.5 flex items-center gap-1">
                          <BedDouble className="w-3 h-3 text-teal-600" />
                          <span>{p.wardBed}</span>
                        </div>
                      )}
                    </td>

                    {/* Same buttons as the Super Admin Patient Management view */}
                    {/* Row click opens View; clicks in the Actions cell must not also trigger it */}
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedPatient(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          <span>View</span>
                        </button>
                        <button
                          onClick={() => setPatientToEdit(p)}
                          disabled={p.isGuest}
                          title={p.isGuest ? 'Guest patient (no login): cannot be edited' : undefined}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Edit2 className="w-3 h-3" />
                          Edit
                        </button>
                        {/* Shared Book Appointment popup, step 1 already filled with this patient */}
                        <button
                          onClick={() => {
                            setBookingPatient(p);
                            setIsBookingModalOpen(true);
                          }}
                          disabled={p.isGuest}
                          title={p.isGuest ? 'Guest patient (no login): cannot be booked here' : 'Book an appointment for this patient'}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <CalendarPlus className="w-3 h-3" />
                          Book Appointment
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalRecords={totalMatches}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
          recordLabel="patients"
        />
      </div>

    </div>
  );
};

export default AdminPatientsView;
