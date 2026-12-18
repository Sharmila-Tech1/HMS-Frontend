import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Pill,
  Edit2,
  RefreshCw,
  AlertCircle,
  UserX
} from 'lucide-react';
import {
  pharmacistService,
  extractPharmacistApiError
} from '../../../services/pharmacistService.js';
import { useHMS } from '../context/HMSContext.jsx';
import { resolvePharmacistFields } from '../utils/pharmacistFormValidation.js';
import { formatPersonName } from '../../../utils/format.jsx';

export const PharmacistDetailModal = ({
  isOpen,
  onClose,
  pharmacist: initialPharmacist,
  onEdit,
  readOnly = false, // Admin portal: view only, no Edit
  fetchById = pharmacistService.getPharmacistById, // Admin passes GET /admin/pharmacists/:id
}) => {
  const { setPharmacistToEdit, setIsPharmacistModalOpen } = useHMS();

  const [livePharmacist, setLivePharmacist] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const pharmacistId =
    initialPharmacist?.PharmacistId ??
    initialPharmacist?.pharmacistId ??
    initialPharmacist?.id;

  const loadDetails = useCallback(async () => {
    if (!pharmacistId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchById(pharmacistId);
      setLivePharmacist(res?.pharmacist || null);
    } catch (err) {
      const parsed = extractPharmacistApiError(err, 'Failed to fetch live pharmacist details from backend.');
      setError(parsed);
      setLivePharmacist(null);
    } finally {
      setLoading(false);
    }
  }, [pharmacistId, fetchById]);

  useEffect(() => {
    setLivePharmacist(null);
    setError(null);
    if (isOpen && pharmacistId) {
      loadDetails();
    }
  }, [isOpen, pharmacistId, loadDetails]);

  if (!isOpen || !initialPharmacist) return null;

  const isNotFound = Boolean(
    error &&
      (error.status === 404 ||
        /not found/i.test(error.message || ''))
  );

  // CASE 1: 404 Pharmacist Not Found – Hide details, display clean centered state (matches DoctorDetailModal)
  if (isNotFound) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
        <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto p-6 sm:p-8 text-center space-y-4 animate-in fade-in zoom-in-95 duration-150">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shadow-xs">
            <UserX className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">Pharmacist Not Found</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              {error?.message || 'The requested pharmacist profile could not be found on the server (HTTP 404).'}
            </p>
            {pharmacistId && (
              <span className="inline-block mt-2 font-mono text-[11px] text-slate-600 bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
                Identifier: LH-PHM-{String(pharmacistId)}
              </span>
            )}
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  // CASE 2: Loading State – Do not display stale or previously loaded information
  if (loading && !livePharmacist) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
        <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto p-8 text-center space-y-4 animate-in fade-in duration-150">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 border border-teal-200 text-teal-600 flex items-center justify-center shadow-xs">
            <RefreshCw className="w-7 h-7 animate-spin" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-bold text-slate-900">Loading Pharmacist Profile...</h3>
            <p className="text-xs text-slate-500">Retrieving verified dispensary roster from server</p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentPharmacist = livePharmacist
    ? { ...initialPharmacist, ...livePharmacist }
    : initialPharmacist;

  // CASE 3: Non-404 Error with no fallback record
  if (error && !currentPharmacist) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
        <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto p-6 sm:p-8 text-center space-y-4 animate-in fade-in zoom-in-95 duration-150">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shadow-xs">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">Failed to Load Pharmacist Details</h3>
            <p className="text-xs text-rose-600 leading-relaxed">
              {error?.message || 'An unexpected error occurred while communicating with the backend.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={loadDetails}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-colors cursor-pointer shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const {
    firstName,
    lastName,
    fullName,
    username,
    email,
    phone,
    phoneDigits,
    shiftStartTime,
    shiftEndTime,
    shiftLabel,
    isActive,
    pharmacistCode,
  } = resolvePharmacistFields(currentPharmacist);

  const formattedPhone = phoneDigits
    ? `+91 ${phoneDigits}`
    : phone || '—';

  const handleEdit = () => {
    onClose?.();
    if (typeof onEdit === 'function') {
      onEdit(currentPharmacist);
    } else if (setPharmacistToEdit && setIsPharmacistModalOpen) {
      setPharmacistToEdit(currentPharmacist);
      setIsPharmacistModalOpen(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[calc(100dvh-2rem)] overflow-hidden my-auto">
        {/* Header - Standardized with dark slate-900 banner (matches DoctorDetailModal) */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-teal-600 flex items-center justify-center font-bold text-white shadow-xs shrink-0">
              <Pill className="w-4 sm:w-5 h-4 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white truncate">
                  {formatPersonName(fullName)}
                </h2>
                <span className="font-mono text-[11px] text-teal-300 bg-teal-900/60 px-2 py-0.5 rounded border border-teal-700/60 shrink-0">
                  {pharmacistCode}
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded border shrink-0 ${
                    isActive
                      ? 'text-teal-100 bg-teal-800/80 border-teal-600/60'
                      : 'text-slate-200 bg-slate-800 border-slate-700'
                  }`}
                >
                  {isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate mt-0.5">
                {readOnly
                  ? 'Central Dispensary Staff · Lunar Hospitals'
                  : 'Dispensary Roster Details · Super Admin Clinical Console · Lunar Hospitals'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={loadDetails}
              disabled={loading}
              title="Refresh live pharmacist profile"
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-teal-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body - Standardized Sections */}
        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto flex-1 min-h-0">
          {error && (
            <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">{error.message}</p>
                  <p className="text-[11px] text-amber-700 mt-0.5">Showing cached baseline profile data.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={loadDetails}
                className="px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-md transition-colors cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* Section 1: Pharmacist Personal & Account Details */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                1. Pharmacist Personal & Account Details
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  First Name
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {firstName ? formatPersonName(firstName) : '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Last Name
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {lastName ? formatPersonName(lastName) : '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Login Username
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 truncate">
                  {username ? `@${username}` : '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Staff Code
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800">
                  {pharmacistCode}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Account Role
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  Dispensary Pharmacist
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Account Status
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                    {isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Dispensary Practice & Contact Details */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                2. Dispensary Practice & Contact Details
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Phone Number (+91)
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800">
                  {formattedPhone}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Official Email
                </label>
                <div
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 truncate"
                  title={email || undefined}
                >
                  {email || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Assigned Shift Timings (24-Hour)
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-teal-700">
                  {shiftStartTime && shiftEndTime ? `${shiftStartTime} – ${shiftEndTime} IST` : shiftLabel}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Shift Start (HH:mm)
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800">
                  {shiftStartTime || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Shift End (HH:mm)
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800">
                  {shiftEndTime || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Department / Unit
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  Central Pharmacy & Dispensary
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions (matches DoctorDetailModal) */}
        <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-200 shrink-0">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3">
            {!readOnly && (
              <button
                type="button"
                onClick={handleEdit}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer shadow-sm"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Pharmacist</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer text-center"
            >
              Close Roster Record
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PharmacistDetailModal;
