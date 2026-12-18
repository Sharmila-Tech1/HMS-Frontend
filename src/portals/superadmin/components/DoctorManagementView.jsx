import React, { useState, useEffect } from 'react';
import {
  Stethoscope,
  GraduationCap,
  Award,
  Phone,
  Mail,
  Building,
  DollarSign,
  Search,
  Filter,
  Plus,
  Clock,
  CheckCircle2,
  Trash2,
  UserCheck,
  UserX,
  Calendar,
  RefreshCw,
  AlertCircle,
  Edit2
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { fetchDepartments } from '../../../services/specialityDoctorService.js';
import { Pagination } from './Pagination.jsx';
import { REGISTRATION_PRIMARY_BTN_CLASS } from '../utils/buttonStyles.js';
import { formatDoctorDisplayName } from '../../../utils/format.jsx';
import { DoctorAvatar } from '../../../components/doctors/DoctorAvatar.jsx';

export const DoctorManagementView = () => {
  const {
    doctors,
    loadingDoctors,
    doctorsError,
    fetchDoctors,
    doctorPaginationMeta,
    setIsDoctorModalOpen,
    setSelectedDoctorForDetail,
    setDoctorToEdit,
    deactivateDoctor,
    formatINR,
    resetDoctorSearch
  } = useHMS();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [departmentNames, setDepartmentNames] = useState([]); // real DB names, so filter[departmentName] matches

  useEffect(() => {
    fetchDepartments()
      .then((depts) => setDepartmentNames(depts.map((d) => d.name)))
      .catch(() => setDepartmentNames([]));
  }, []);
  const [viewMode, setViewMode] = useState('table');

  // Clear module search & reset pending operations when navigating away from Doctor Management
  useEffect(() => {
    return () => {
      resetDoctorSearch?.();
    };
  }, [resetDoctorSearch]);

  // Deactivation confirmation modal state
  const [deactivateDoctorTarget, setDeactivateDoctorTarget] = useState(null);
  const [isDeactivating, setIsDeactivating] = useState(false);

  // Pagination state (10 records per page by default)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Server-side search & dynamic exact-match filters (GET /doctor-profiles)
  useEffect(() => {
    const handler = setTimeout(() => {
      const filters = {};
      if (selectedSpecialty !== 'All') {
        filters['departmentName'] = selectedSpecialty;
      }

      fetchDoctors({
        page: currentPage,
        pageSize,
        search: searchQuery,
        filters,
      });
    }, 250);
    return () => clearTimeout(handler);
  }, [currentPage, pageSize, searchQuery, selectedSpecialty, fetchDoctors]);

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleSpecialtyChange = (value) => {
    setSelectedSpecialty(value);
    setCurrentPage(1);
  };

  const specialties = ['All', ...departmentNames];

  const totalRecords = doctorPaginationMeta?.total ?? doctors.length;
  const totalPages = Math.max(1, doctorPaginationMeta?.totalPages || Math.ceil(totalRecords / pageSize));

  // Automatically adjust current page if total pages decreases
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  const retryFetch = () => {
    const filters = {};
    if (selectedSpecialty !== 'All') {
      filters['departmentName'] = selectedSpecialty;
    }
    fetchDoctors({ page: currentPage, pageSize, search: searchQuery, filters });
  };

  // Handle doctor deactivation
  const handleConfirmDeactivation = async () => {
    if (!deactivateDoctorTarget || isDeactivating) return;
    setIsDeactivating(true);
    try {
      await deactivateDoctor(deactivateDoctorTarget.id || deactivateDoctorTarget.DoctorId);
      setDeactivateDoctorTarget(null);
    } catch {
      // Error notification handled by deactivateDoctor in HMSContext
    } finally {
      setIsDeactivating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Doctor & Medical Specialist Roster</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
              {totalRecords} Physicians · Lunar Hospitals
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Specialist assignments, council registrations (NMC/KMC), consultation fees (₹ INR), and roster management.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={retryFetch}
            disabled={loadingDoctors}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-teal-200 text-teal-700 hover:bg-teal-50 transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
            title="Fetch real-time records from GET /api/v1/doctor-profiles"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDoctors ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDoctorToEdit(null);
              setIsDoctorModalOpen(true);
            }}
            className={REGISTRATION_PRIMARY_BTN_CLASS}
          >
            <Plus className="w-4 h-4" />
            <span>Register New Doctor</span>
          </button>
        </div>
      </div>

      {/* Backend API Error Notice (Highlights HTTP 500 or network failure with details and Retry action) */}
      {doctorsError && (
        <div
          className={`p-4 rounded-xl border ${doctorsError.is500 || doctorsError.status === 500
            ? 'bg-rose-50 border-rose-300 text-rose-950'
            : 'bg-amber-50 border-amber-300 text-amber-950'
            } shadow-2xs space-y-2`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertCircle
                className={`w-5 h-5 shrink-0 mt-0.5 ${doctorsError.is500 || doctorsError.status === 500 ? 'text-rose-600' : 'text-amber-600'
                  }`}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-xs">
                    {doctorsError.is500 || doctorsError.status === 500
                      ? 'Backend Failure: Internal Server Error (HTTP 500)'
                      : `Doctor Roster API Notice (HTTP ${doctorsError.status || 'Network'})`}
                  </span>
                  <span className="font-mono text-[11px] bg-white/90 px-1.5 py-0.5 rounded border border-slate-200">
                    GET /api/v1/doctor-profiles
                  </span>
                </div>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                  {doctorsError.message ||
                    doctorsError.details ||
                    'The server encountered an error while retrieving the doctor profiles.'}
                </p>
                {doctorsError.rawResponse && (
                  <div className="mt-2 text-[11px] font-mono bg-slate-900 text-slate-100 p-2.5 rounded-lg max-h-36 overflow-y-auto">
                    {typeof doctorsError.rawResponse === 'object'
                      ? JSON.stringify(doctorsError.rawResponse, null, 2)
                      : String(doctorsError.rawResponse)}
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={retryFetch}
              disabled={loadingDoctors}
              className="px-3 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-2xs transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDoctors ? 'animate-spin' : ''}`} />
              <span>Retry API</span>
            </button>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative w-full md:max-w-md min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search by name, doctor code, specialty, phone (+91)..."
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <select
              value={selectedSpecialty}
              onChange={(e) => handleSpecialtyChange(e.target.value)}
              className="w-full sm:w-auto flex-1 sm:flex-none px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 cursor-pointer"
            >
              {specialties.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Specialities' : s}
                </option>
              ))}
            </select>

            <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              <button
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${viewMode === 'table' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
              >
                Table
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${viewMode === 'grid' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
              >
                Cards
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Content: Loading Skeleton, Empty State, or Grid/Table View */}
      {loadingDoctors && doctors.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-2xs">
          <RefreshCw className="w-8 h-8 text-teal-600 animate-spin mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">Connecting to Live Doctor Registry...</h3>
          <p className="text-xs text-slate-400 mt-1 font-mono">GET /api/v1/doctor-profiles</p>
        </div>
      ) : doctors.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-2xs">
          <AlertCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-800">
            {searchQuery || selectedSpecialty !== 'All'
              ? 'No matching doctor records found'
              : 'No registered doctors found in database'}
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            {searchQuery || selectedSpecialty !== 'All'
              ? 'Try adjusting your search criteria or clear the active filters.'
              : 'Use the "Register New Doctor" button to add doctor profiles.'}
          </p>
          {!searchQuery && selectedSpecialty === 'All' && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <button
                onClick={retryFetch}
                disabled={loadingDoctors}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingDoctors ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                onClick={() => {
                  setDoctorToEdit(null);
                  setIsDoctorModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700 transition-colors shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register First Doctor</span>
              </button>
            </div>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        /* Grid / Cards View */
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {doctors.map((doc) => (
              <div
                key={doc.id || doc.DoctorId}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <DoctorAvatar
                        doctor={doc}
                        alt={formatDoctorDisplayName(doc.name)}
                        className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-700 to-teal-500 text-white text-xs shadow-xs"
                      />
                      <div>
                        <h3
                          onClick={() => setSelectedDoctorForDetail(doc)}
                          className="text-sm font-bold text-slate-900 hover:text-teal-700 cursor-pointer"
                        >
                          {formatDoctorDisplayName(doc.name)}
                        </h3>
                        <div className="text-[11px] font-medium text-teal-800">{doc.specialty}</div>
                      </div>
                    </div>

                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                      {doc.doctorCode}
                    </span>
                  </div>

                  {/* Doctor Code Badge & Gender */}
                  {doc.gender && (
                    <div className="flex items-center gap-1.5 mb-3">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        {doc.gender}
                      </span>
                    </div>
                  )}

                  {/* Credentials & Details */}
                  <div className="space-y-2 py-3 border-y border-slate-100 text-xs">
                    <div className="flex items-start gap-2">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[10px] text-slate-400 block">Qualification</span>
                        <span className="font-medium text-slate-800 leading-tight">{doc.qualification}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-500">Experience:</span>
                      <span className="font-bold text-slate-800 font-mono">{doc.experience} Years</span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Consultation Fee:</span>
                      <span className="font-bold text-teal-800 font-mono text-sm">{formatINR(doc.consultationFee)}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">OPD Cabin:</span>
                      <span className="font-medium text-slate-700">{doc.roomNumber}</span>
                    </div>
                  </div>

                  {/* Contact Info (Indian +91) */}
                  <div className="pt-3 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-mono text-slate-800 text-[11px]">{doc.phone}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-800 text-[11px] truncate">{doc.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-600 text-[11px] font-mono">{doc.opdTimings}</span>
                    </div>
                  </div>
                </div>

                {/* Card Action Buttons (Standardized: Details, Edit, Deactivate) */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-1.5">
                  <button
                    onClick={() => setSelectedDoctorForDetail(doc)}
                    className="flex-1 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors text-center cursor-pointer"
                  >
                    Details
                  </button>
                  <button
                    onClick={() => {
                      setDoctorToEdit(doc);
                      setIsDoctorModalOpen(true);
                    }}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => setDeactivateDoctorTarget(doc)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    <span>Deactivate</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination for Grid View */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <Pagination
              currentPage={currentPage}
              totalRecords={totalRecords}
              pageSize={pageSize}
              onPageChange={(newPage) => {
                setCurrentPage(newPage);
              }}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              }}
              recordLabel="doctors"
              className="border-t-0"
            />
          </div>
        </div>
      ) : (
        /* Table View */
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto min-w-0">
            <table className="w-full min-w-[850px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4 w-[110px]">Code</th>
                  <th className="py-3 px-4 min-w-[200px]">Doctor</th>
                  <th className="py-3 px-3 min-w-[150px]">Specialty</th>
                  <th className="py-3 px-3 min-w-[100px]">Experience</th>
                  <th className="py-3 px-4 min-w-[170px]">Phone & Email</th>
                  <th className="py-3 px-3 min-w-[130px]">Fee (₹) / Room</th>
                  <th className="py-3 px-4 text-right min-w-[210px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {doctors.map((doc) => (
                  <tr
                    key={doc.id || doc.DoctorId}
                    onClick={() => setSelectedDoctorForDetail(doc)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    {/* Code Column */}
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-[11px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 whitespace-nowrap">
                        {doc.doctorCode}
                      </span>
                    </td>

                    {/* Doctor Column (shows Avatar, Name, Gender, and Qualification) */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <DoctorAvatar
                          doctor={doc}
                          alt={formatDoctorDisplayName(doc.name)}
                          className="w-9 h-9 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-[11px] shadow-2xs"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              onClick={() => setSelectedDoctorForDetail(doc)}
                              className="font-bold text-slate-900 hover:text-teal-700 cursor-pointer"
                            >
                              {formatDoctorDisplayName(doc.name)}
                            </span>
                            {doc.gender && (
                              <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                {doc.gender}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-medium text-slate-500 mt-0.5 truncate max-w-[220px]" title={doc.qualification}>
                            {doc.qualification}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Specialty Column */}
                    <td className="py-3.5 px-3">
                      <span className="text-slate-800 font-medium max-w-[160px] truncate block" title={doc.specialty}>
                        {doc.specialty}
                      </span>
                    </td>

                    {/* Experience Column */}
                    <td className="py-3.5 px-3">
                      <span className="font-mono font-bold text-slate-800">{doc.experience} yrs</span>
                    </td>

                    {/* Phone & Email Column */}
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-[11px] text-slate-800">{doc.phone}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[180px]">{doc.email}</div>
                    </td>

                    {/* Fee / Room Column */}
                    <td className="py-3.5 px-3">
                      <div className="font-mono font-bold text-teal-800">{formatINR(doc.consultationFee)}</div>
                      <div className="text-[10px] text-slate-500 truncate max-w-[140px]">{doc.roomNumber}</div>
                    </td>

                    {/* Actions Column (Standardized with Patient Management: Details, Edit, Deactivate) */}
                    {/* Row click opens details; clicks in the Actions cell must not also trigger it */}
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedDoctorForDetail(doc)}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          onClick={() => {
                            setDoctorToEdit(doc);
                            setIsDoctorModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => setDeactivateDoctorTarget(doc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition-colors cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Deactivate</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination for Table View */}
          <Pagination
            currentPage={currentPage}
            totalRecords={totalRecords}
            pageSize={pageSize}
            onPageChange={(newPage) => {
              setCurrentPage(newPage);
            }}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
            }}
            recordLabel="doctors"
            className="border-t-0"
          />
        </div>
      )}

      {/* Confirmation Alert Before Deactivating */}
      {deactivateDoctorTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <UserX className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Deactivate Doctor
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  {formatDoctorDisplayName(deactivateDoctorTarget.name)} · {deactivateDoctorTarget.specialty}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed overflow-y-auto flex-1 min-h-0">
              Are you sure you want to deactivate {formatDoctorDisplayName(deactivateDoctorTarget.name)}? This will set their roster status to Inactive and suspend portal login access while preserving clinical history.
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setDeactivateDoctorTarget(null)}
                disabled={isDeactivating}
                className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeactivation}
                disabled={isDeactivating}
                className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeactivating && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{isDeactivating ? 'Deactivating...' : 'Confirm Deactivation'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
