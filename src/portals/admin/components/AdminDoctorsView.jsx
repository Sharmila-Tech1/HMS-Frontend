import React, { useState, useEffect } from 'react';
import { Stethoscope, Search, RefreshCw, AlertCircle, Phone, Mail, Clock, GraduationCap } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import adminService from '../services/adminService';
import { usePagedList } from '../hooks/usePagedList';
import { Pagination } from '../../superadmin/components/Pagination.jsx';
import { DoctorAvailabilityModal } from '../../../components/doctors/DoctorAvailabilityModal';
import { DoctorAvatar } from '../../../components/doctors/DoctorAvatar.jsx';

const selectCls =
  'px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600';

const statusCls = (status) =>
  status === 'On Duty'
    ? 'bg-emerald-100 text-emerald-800'
    : status === 'In Surgery'
    ? 'bg-purple-100 text-purple-800'
    : status === 'Available'
    ? 'bg-sky-100 text-sky-800'
    : 'bg-slate-100 text-slate-600';

// Same roster as the Super Admin Doctor Management view, without registration (Super Admin only).
export const AdminDoctorsView = () => {
  const [availabilityDoctor, setAvailabilityDoctor] = useState(null);
  const {
    doctors,
    loadingDoctors,
    doctorsError,
    fetchDoctors,
    setSelectedDoctor,
    formatINR,
  } = useAdmin();
  const [searchQuery, setSearchQuery] = useState(''); // local: each page searches on its own

  const [selectedSpecialty, setSelectedSpecialty] = useState('');
  const [specializations, setSpecializations] = useState([]);
  const [viewMode, setViewMode] = useState('table');

  // Pagination state (10 records per page by default)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    adminService.getSpecializations().then(setSpecializations).catch(() => setSpecializations([]));
  }, []);

  // Search, filter and paging run on the server across every doctor
  const {
    items: paginatedDoctors,
    total: totalMatches,
    loading: loadingPage,
    error: pageError,
    reload,
  } = usePagedList(adminService.getDoctorsPage, {
    page: currentPage,
    pageSize,
    search: searchQuery.trim(),
    filters: { departmentName: selectedSpecialty },
  });

  // Refetch the page whenever the full roster reloads (Refresh button)
  useEffect(() => {
    reload();
  }, [doctors, reload]);

  // Pagination: reset to page 1 when filters change, clamp when the list shrinks
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedSpecialty]);

  const totalPages = Math.max(1, Math.ceil(totalMatches / pageSize));
  useEffect(() => {
    if (!loadingPage && currentPage > totalPages) setCurrentPage(totalPages);
  }, [loadingPage, totalPages, currentPage]);

  const loading = loadingDoctors || loadingPage;
  const listError = pageError || doctorsError;

  const pagination = (
    <Pagination
      currentPage={currentPage}
      totalRecords={totalMatches}
      pageSize={pageSize}
      onPageChange={setCurrentPage}
      onPageSizeChange={(newSize) => {
        setPageSize(newSize);
        setCurrentPage(1);
      }}
      recordLabel="doctors"
    />
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Doctor & Medical Specialist Roster</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
              {doctors.length} Physicians · Lunar Hospitals
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Specialist assignments, council registrations (NMC/KMC), consultation fees (₹ INR), and on-duty availability.
          </p>
        </div>

        <button
          onClick={fetchDoctors}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-700 bg-white border border-teal-300 hover:bg-teal-50 rounded-lg transition-colors shadow-2xs self-start sm:self-auto cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh API</span>
        </button>
      </div>

      {/* Backend API Error Notice */}
      {listError && (
        <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-900 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{listError}</span>
          </div>
          <button
            onClick={fetchDoctors}
            className="px-2.5 py-1 text-xs font-semibold text-rose-800 bg-rose-100 hover:bg-rose-200 rounded border border-rose-300 transition-colors cursor-pointer shrink-0"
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
              placeholder="Search by name, specialty, qualification, phone (+91), email..."
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <select value={selectedSpecialty} onChange={(e) => setSelectedSpecialty(e.target.value)} className={selectCls}>
              <option value="">All Specialities</option>
              {specializations.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              {['table', 'grid'].map((mode) => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
                    viewMode === mode ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {mode === 'table' ? 'Table' : 'Cards'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {loading && paginatedDoctors.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-2xs">
          <RefreshCw className="w-8 h-8 text-teal-600 animate-spin mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">Loading Doctor Roster</h3>
        </div>
      ) : paginatedDoctors.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center shadow-2xs">
          <Stethoscope className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">No Doctors Found</h3>
          <p className="text-xs text-slate-500 mt-1">
            {doctors.length === 0 ? 'No doctor records loaded. Click Refresh API.' : 'No doctors matched your current search filters.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedDoctors.map((doc) => (
              <div key={doc.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <DoctorAvatar
                        doctor={doc}
                        alt={doc.name}
                        className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-700 to-teal-500 text-white text-xs shadow-xs"
                      />
                      <div>
                        <h3 onClick={() => setSelectedDoctor(doc)} className="text-sm font-bold text-slate-900 hover:text-teal-700 cursor-pointer capitalize">
                          {doc.name}
                        </h3>
                        <div className="text-[11px] font-medium text-teal-800">{doc.specialty}</div>
                      </div>
                    </div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusCls(doc.status)}`}>{doc.status}</span>
                  </div>

                  <div className="flex items-center gap-1.5 mb-3">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                      {doc.doctorCode}
                    </span>
                    {doc.gender && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        {doc.gender}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2 py-3 border-y border-slate-100 text-xs">
                    <div className="flex items-start gap-2">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span className="font-medium text-slate-800">{doc.qualification || '—'}</span>
                    </div>
                    <div className="flex justify-between"><span className="text-slate-500">Experience:</span><span className="font-bold text-slate-800 font-mono">{doc.experience} Years</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Consultation Fee:</span><span className="font-bold text-teal-800 font-mono">{formatINR(doc.consultationFee)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">OPD Cabin:</span><span className="font-medium text-slate-700">{doc.roomNumber}</span></div>
                  </div>

                  <div className="pt-3 space-y-1.5 text-[11px] text-slate-800">
                    <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-400" /><span className="font-mono">{doc.phone}</span></div>
                    <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-400" /><span className="truncate">{doc.email}</span></div>
                    <div className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 text-slate-400" /><span className="font-mono text-slate-600">{doc.opdTimings}</span></div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5">
                  <button
                    onClick={() => setSelectedDoctor(doc)}
                    className="flex-1 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    View Details
                  </button>
                  <button
                    onClick={() => setAvailabilityDoctor(doc)}
                    className="px-2.5 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
                  >
                    Availability
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">{pagination}</div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-3">Specialty</th>
                  <th className="py-3 px-3">Experience</th>
                  <th className="py-3 px-4">Phone & Email</th>
                  <th className="py-3 px-3">Fee (₹) / Room</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedDoctors.map((doc) => (
                  <tr
                    key={doc.id}
                    onClick={() => setSelectedDoctor(doc)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-[11px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 whitespace-nowrap">
                        {doc.doctorCode}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <DoctorAvatar
                          doctor={doc}
                          alt={doc.name}
                          className="w-8 h-8 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-[11px]"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 whitespace-nowrap capitalize">{doc.name}</span>
                            {doc.gender && (
                              <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                {doc.gender}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[200px]" title={doc.qualification}>
                            {doc.qualification}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="font-medium text-slate-800 max-w-[170px] truncate block" title={doc.specialty}>{doc.specialty}</span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="font-mono font-bold text-slate-800">{doc.experience} yrs</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-[11px] text-slate-800">{doc.phone}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[180px]">{doc.email}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-mono font-bold text-teal-800">{formatINR(doc.consultationFee)}</div>
                      <div className="text-[10px] text-slate-500 truncate max-w-[120px]">{doc.roomNumber}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block ${statusCls(doc.status)}`}>
                        {doc.status}
                      </span>
                    </td>
                    {/* Row click opens details; clicks in the Actions cell must not also trigger it */}
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setAvailabilityDoctor(doc)}
                          className="px-2.5 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors cursor-pointer"
                        >
                          Availability
                        </button>
                        <button
                          onClick={() => setSelectedDoctor(doc)}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination}
        </div>
      )}

      <DoctorAvailabilityModal
        isOpen={Boolean(availabilityDoctor)}
        onClose={() => setAvailabilityDoctor(null)}
        doctor={availabilityDoctor}
        onAvailabilityChanged={fetchDoctors}
      />
    </div>
  );
};

export default AdminDoctorsView;
