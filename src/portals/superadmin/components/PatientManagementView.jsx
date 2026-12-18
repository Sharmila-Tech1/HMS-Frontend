import React, { useState, useEffect, useRef } from 'react';
import {
  UserPlus,
  Search,
  BedDouble,
  AlertCircle,
  Edit2,
  LogOut,
  Download,
  RefreshCw,
  CalendarPlus
} from 'lucide-react';
import { SuperAdminBookAppointmentModal } from './SuperAdminBookAppointmentModal.jsx';
import { useHMS } from '../context/HMSContext.jsx';
import { HOSPITAL_DEPARTMENTS } from '../data/mockData.js';
import { Pagination } from './Pagination.jsx';
import { formatPersonName, formatDoctorDisplayName } from '../../../utils/format.jsx';
import {
  REGISTRATION_PRIMARY_BTN_CLASS,
  REGISTRATION_COMPACT_PRIMARY_BTN_CLASS,
} from '../utils/buttonStyles.js';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const PatientManagementView = () => {
  const {
    patients,
    loadingPatients,
    patientsError,
    fetchPatients,
    patientPaginationMeta,
    setIsPatientModalOpen,
    setSelectedPatientForDetail,
    getPatientDetailsByKey,
    dischargePatient,
    patientToEdit,
    setPatientToEdit,
    resetPatientSearch
  } = useHMS();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedBloodGroup, setSelectedBloodGroup] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [loadingDetailId, setLoadingDetailId] = useState(null);

  // Clear module search & reset pending operations when navigating away from Patient Management
  useEffect(() => {
    return () => {
      resetPatientSearch?.();
    };
  }, [resetPatientSearch]);

  // Discharge confirmation modal state (matches Doctor Deactivation pattern)
  const [dischargePatientTarget, setDischargePatientTarget] = useState(null);
  const [bookingPatient, setBookingPatient] = useState(null); // row whose Book Appointment button was clicked
  const [isDischarging, setIsDischarging] = useState(false);
  const tableSectionRef = useRef(null);

  const handleConfirmDischarge = async () => {
    if (!dischargePatientTarget || isDischarging) return;
    setIsDischarging(true);
    try {
      const patientId = dischargePatientTarget.id || dischargePatientTarget.PatientId;
      await dischargePatient(patientId);
      setDischargePatientTarget(null);
      if (fetchPatients) {
        const filters = {};
        if (selectedBloodGroup !== 'All') filters['BloodGroup'] = selectedBloodGroup;
        if (selectedDept !== 'All') filters['Department'] = selectedDept;
        if (selectedStatus !== 'All') filters['Status'] = selectedStatus;
        fetchPatients({ page: currentPage, pageSize, search: searchQuery, filters });
      }
    } catch (err) {
      console.error('Failed to discharge patient:', err);
    } finally {
      setIsDischarging(false);
    }
  };

  // Pagination state (10 records per page by default)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Server-side search & dynamic exact-match filters (GET /superadmin/patients)
  // URLSearchParams automatically encodes '+' in 'B+' as '%2B'
  useEffect(() => {
    const handler = setTimeout(() => {
      const filters = {};
      if (selectedBloodGroup !== 'All') {
        filters['BloodGroup'] = selectedBloodGroup;
      }
      if (selectedDept !== 'All') {
        filters['Department'] = selectedDept;
      }
      if (selectedStatus !== 'All') {
        filters['Status'] = selectedStatus;
      }

      fetchPatients({
        page: currentPage,
        pageSize,
        search: searchQuery,
        filters,
      });
    }, 250);
    return () => clearTimeout(handler);
  }, [currentPage, pageSize, searchQuery, selectedBloodGroup, selectedDept, selectedStatus, fetchPatients]);

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleDeptChange = (value) => {
    setSelectedDept(value);
    setCurrentPage(1);
  };

  const handleBloodGroupChange = (value) => {
    setSelectedBloodGroup(value);
    setCurrentPage(1);
  };

  const handleStatusChange = (value) => {
    setSelectedStatus(value);
    setCurrentPage(1);
  };

  const handleViewPatient = async (p) => {
    const key = p.PatientId || p.patientId || p.id || p.mrn || p.PatientMRN;
    if (getPatientDetailsByKey && key) {
      setLoadingDetailId(key);
      try {
        const full = await getPatientDetailsByKey(key);
        setSelectedPatientForDetail(full || p);
      } catch {
        setSelectedPatientForDetail(p);
      } finally {
        setLoadingDetailId(null);
      }
    } else {
      setSelectedPatientForDetail(p);
    }
  };

  const totalRecords = patientPaginationMeta?.total ?? patients.length;
  const totalPages = Math.max(1, patientPaginationMeta?.totalPages || Math.ceil(totalRecords / pageSize));

  // Automatically adjust current page if total pages decreases (e.g. after discharge)
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  const departments = ['All', ...HOSPITAL_DEPARTMENTS];

  const exportCSV = () => {
    const headers = 'MRN,Name,Gender,Age,Phone (+91),Relative Name,Relationship,Relative Phone,Blood Group,Department,Status\n';
    const rows = patients.map((p) =>
      `"${p.mrn || p.PatientMRN || ''}","${p.name || p.FullName || ''}","${p.gender || p.Gender || ''}",${p.age || ''},"${p.phone || p.Phone || ''}","${p.relative?.name || p.RelativeName || ''}","${p.relative?.relationship || p.RelativeRelationship || ''}","${p.relative?.phone || p.RelativePhone || ''}","${p.bloodGroup || p.BloodGroup || 'Unspecified'}","${p.department || ''}","${p.status || ''}"`
    ).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lunar-hospitals-patients-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Patient Management & Electronic Records</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
              {totalRecords} Total Patients · Lunar Hospitals
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Super Admin intake console: Attendant verification, blood group registries, and bed allocations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => fetchPatients({ page: currentPage, pageSize })}
            disabled={loadingPatients}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-700 bg-white border border-teal-200 rounded-lg hover:bg-teal-50 transition-colors shadow-2xs cursor-pointer disabled:opacity-60"
            title="Fetch real-time records from GET /api/v1/superadmin/patients"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingPatients ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={exportCSV}
            className="flex-1 sm:flex-none justify-center inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPatientModalOpen(true)}
            className={`flex-1 sm:flex-none ${REGISTRATION_PRIMARY_BTN_CLASS}`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Register New Patient</span>
          </button>
        </div>
      </div>

      {/* API Error / Status Banner if any */}
      {patientsError && (
        <div className="flex items-center justify-between p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Live API Notice:</strong> {patientsError}{' '}
              <span className="font-mono text-[11px] bg-amber-100/80 px-1 py-0.5 rounded border border-amber-200">
                GET /api/v1/superadmin/patients
              </span>
            </span>
          </div>
          <button
            onClick={() => fetchPatients({ page: currentPage, pageSize })}
            disabled={loadingPatients}
            className="ml-3 px-2.5 py-1 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-md transition-colors cursor-pointer shrink-0"
          >
            Retry API
          </button>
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
              placeholder="Search by name, MRN, phone (+91), or attendant..."
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 md:flex md:flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Department Filter */}
            <select
              value={selectedDept}
              onChange={(e) => handleDeptChange(e.target.value)}
              className="w-full sm:w-auto flex-1 sm:flex-none px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 cursor-pointer"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Specialities' : d}
                </option>
              ))}
            </select>

            {/* Blood Group Filter */}
            <select
              value={selectedBloodGroup}
              onChange={(e) => handleBloodGroupChange(e.target.value)}
              className="w-full sm:w-auto flex-1 sm:flex-none px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 cursor-pointer"
            >
              <option value="All">All Blood Groups</option>
              <option value="None">Optional / Unspecified</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="w-full sm:w-auto flex-1 sm:flex-none px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 cursor-pointer"
            >
              <option value="All">All Statuses</option>
              <option value="Active OPD">Active OPD</option>
              <option value="Admitted">Admitted (IPD)</option>
              <option value="Critical">Critical (ICU/ER)</option>
              <option value="Discharged">Discharged</option>
            </select>
          </div>
        </div>
      </div>

      {/* Patients Data Table */}
      <div
        ref={tableSectionRef}
        className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden relative"
      >
        {loadingPatients && patients.length > 0 && (
          <div className="h-0.5 w-full bg-teal-600 animate-pulse" />
        )}
        <div className={`overflow-x-auto min-w-0 transition-opacity duration-150 ${loadingPatients && patients.length > 0 ? 'opacity-70' : 'opacity-100'}`}>
          <table className="w-full min-w-[800px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">MRN</th>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Attendant / Relative</th>
                <th className="py-3 px-3">Blood Group</th>
                <th className="py-3 px-4">Department & Doctor</th>
                <th className="py-3 px-3">Admission & Bed</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loadingPatients && patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <RefreshCw className="w-8 h-8 text-teal-600 mx-auto mb-2 animate-spin" />
                    <p className="text-sm font-semibold text-slate-700">Connecting to Live Patient Registry...</p>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono">GET /api/v1/superadmin/patients</p>
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <AlertCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-700">
                      {searchQuery || selectedDept !== 'All' || selectedBloodGroup !== 'All' || selectedStatus !== 'All'
                        ? 'No matching patient records found'
                        : 'No registered patients found in database'}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {searchQuery || selectedDept !== 'All' || selectedBloodGroup !== 'All' || selectedStatus !== 'All'
                        ? 'Try adjusting your search criteria or clear the active filters.'
                        : 'Use the "Register New Patient" button to register patients into the system.'}
                    </p>
                    {!searchQuery && selectedDept === 'All' && selectedBloodGroup === 'All' && selectedStatus === 'All' && (
                      <button
                        type="button"
                        onClick={() => setIsPatientModalOpen(true)}
                        className={`mt-3 ${REGISTRATION_COMPACT_PRIMARY_BTN_CLASS}`}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Register First Patient</span>
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                patients.map((p) => {
                  const patientKey = p.PatientId || p.patientId || p.id || p.mrn;
                  const isLoadingThis = loadingDetailId === patientKey;
                  return (
                    <tr
                      key={p.id || p.PatientId || p.mrn}
                      onClick={() => !isLoadingThis && handleViewPatient(p)}
                      className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                    >
                      {/* MRN Column */}
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-[11px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 whitespace-nowrap">
                          {p.mrn || p.PatientMRN}
                        </span>
                      </td>

                      {/* Patient Details Column */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{formatPersonName(p.name || p.FullName)}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                          <span>{p.gender || p.Gender}</span>
                          <span>·</span>
                          <span>{p.age} yrs</span>
                          <span>·</span>
                          <span className="font-mono">{p.phone || p.Phone}</span>
                        </div>
                      </td>

                      {/* Accompanying Relative */}
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">
                          {p.relative?.name || p.RelativeName ? formatPersonName(p.relative?.name || p.RelativeName) : '—'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          <span className="font-semibold text-slate-600">{p.relative?.relationship || p.RelativeRelationship || 'Relative'}</span>
                          <span> · </span>
                          <span className="font-mono text-slate-600">{p.relative?.phone || p.RelativePhone || '—'}</span>
                        </div>
                      </td>

                      {/* Blood Group */}
                      <td className="py-3.5 px-3">
                        {p.bloodGroup || p.BloodGroup ? (
                          <div className="inline-flex items-center gap-1">
                            <span className="font-mono font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-xs">
                              {p.bloodGroup || p.BloodGroup}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            Optional / Not Given
                          </span>
                        )}
                      </td>

                      {/* Department & Doctor */}
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800 truncate max-w-[180px]">
                          {p.assignedDoctorName ? formatDoctorDisplayName(p.assignedDoctorName) : 'Duty Resident Assigned'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                          {p.department}
                        </div>
                      </td>

                      {/* Admission & Bed */}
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

                      {/* Actions */}
                      {/* Row click opens View; clicks in the Actions cell must not also trigger it */}
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleViewPatient(p)}
                            disabled={isLoadingThis}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            {isLoadingThis && <RefreshCw className="w-3 h-3 animate-spin" />}
                            <span>View</span>
                          </button>
                          <button
                            onClick={() => setPatientToEdit(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" />
                            Edit
                          </button>
                          {/* Shared Book Appointment popup, step 1 already filled with this patient.
                              Guest patients (no login) can't be booked: the API returns 400. */}
                          <button
                            onClick={() => setBookingPatient(p)}
                            disabled={Boolean(p.isGuest || p.IsGuest || !p.UserId)}
                            title={
                              p.isGuest || p.IsGuest || !p.UserId
                                ? 'Guest patient (no login): cannot be booked here'
                                : 'Book an appointment for this patient'
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <CalendarPlus className="w-3 h-3" />
                            Book Appointment
                          </button>
                          {p.status !== 'Discharged' && (
                            <button
                              onClick={() => setDischargePatientTarget(p)}
                              className="p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                              title="Discharge Patient"
                            >
                              <LogOut className="w-3.5 h-3.5" />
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

        {/* Pagination Controls */}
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
          scrollTargetRef={tableSectionRef}
          recordLabel="patients"
        />
      </div>

      {/* Confirmation Alert Before Discharging (Matches Doctor Deactivation style) */}
      {dischargePatientTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Discharge Patient
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  {formatPersonName(dischargePatientTarget.name || dischargePatientTarget.FullName)} · MRN: {dischargePatientTarget.mrn || dischargePatientTarget.PatientMRN}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed overflow-y-auto flex-1 min-h-0">
              Are you sure you want to discharge <span className="font-semibold text-slate-900">{formatPersonName(dischargePatientTarget.name || dischargePatientTarget.FullName)}</span>? This action will update the patient's admission status.
            </p>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Bed Allocation & Status Update Notice</span>
              </p>
              <p className="text-slate-600 leading-normal">
                This will set the patient's admission status to Discharged and release any assigned ward bed for sanitization while retaining all medical records and historical intake details.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setDischargePatientTarget(null)}
                disabled={isDischarging}
                className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDischarge}
                disabled={isDischarging}
                className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDischarging && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{isDischarging ? 'Discharging...' : 'Confirm Discharge'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Book Appointment for a row's patient: the shared popup, step 1 already filled with this patient */}
      <SuperAdminBookAppointmentModal
        isOpen={Boolean(bookingPatient)}
        initialPatient={bookingPatient}
        onClose={() => setBookingPatient(null)}
      />
    </div>
  );
};
