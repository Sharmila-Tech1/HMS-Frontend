import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Stethoscope,
  Award,
  Calendar,
  Clock,
  DollarSign,
  Shield,
  Building,
  Upload,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { DoctorAvailabilityModal } from '../../../components/doctors/DoctorAvailabilityModal';
import { DoctorAvatar } from '../../../components/doctors/DoctorAvatar.jsx';
import { DoctorProfileImageField } from '../../superadmin/components/DoctorProfileImageField.jsx';
import { resolveDoctorProfileImage } from '../../superadmin/utils/doctorFormValidation.js';

export const AdminDoctorDetailModal = () => {
  const [isAvailabilityOpen, setIsAvailabilityOpen] = useState(false);
  const { user } = useAuth();
  const { selectedDoctor, setSelectedDoctor, formatINR, uploadDoctorPhoto, fetchDoctors } = useAdmin();

  const [compressedImage, setCompressedImage] = useState(null);
  const [isImageRemoved, setIsImageRemoved] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoSuccess, setPhotoSuccess] = useState('');

  const replaceCompressedImage = useCallback((nextResult) => {
    setCompressedImage((prev) => {
      if (prev?.previewUrl && prev.previewUrl !== nextResult?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return nextResult || null;
    });
    if (nextResult) {
      setIsImageRemoved(false);
    }
    setPhotoError('');
    setPhotoSuccess('');
  }, []);

  const selectedKey = selectedDoctor
    ? (selectedDoctor.DoctorId || selectedDoctor.doctorId || selectedDoctor.username || selectedDoctor.id)
    : null;

  useEffect(() => {
    replaceCompressedImage(null);
    setIsImageRemoved(false);
    setPhotoError('');
    setPhotoSuccess('');
  }, [selectedKey, replaceCompressedImage]);

  useEffect(() => {
    return () => {
      setCompressedImage((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return null;
      });
    };
  }, []);

  if (!selectedDoctor) return null;

  const normalizedRole = String(user?.role || user?.roleName || '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  const canAdminUploadPhoto = ['admin', 'super_admin', 'superadmin'].includes(normalizedRole);
  const uploadTargetKey =
    selectedDoctor.DoctorId || selectedDoctor.doctorId || selectedDoctor.username || null;
  const savedImageUrl = resolveDoctorProfileImage(selectedDoctor);
  const previewImageUrl =
    compressedImage?.previewUrl || (!isImageRemoved ? savedImageUrl : '');

  const handleUploadAcceptedPhoto = async () => {
    if (!compressedImage?.file || isUploadingPhoto || !canAdminUploadPhoto || !uploadTargetKey) return;
    setPhotoError('');
    setPhotoSuccess('');
    setIsUploadingPhoto(true);
    try {
      await uploadDoctorPhoto(selectedDoctor, compressedImage.file);
      replaceCompressedImage(null);
      setIsImageRemoved(false);
      setPhotoSuccess('Profile picture saved and synced across portals.');
    } catch (err) {
      setPhotoError(err?.message || 'Failed to upload doctor profile picture.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const docName =
    selectedDoctor.DoctorName ||
    selectedDoctor.doctorName ||
    selectedDoctor.name ||
    (selectedDoctor.FirstName ? `${selectedDoctor.FirstName} ${selectedDoctor.LastName || ''}`.trim() : null) ||
    'Specialist Physician';
  const specialty =
    selectedDoctor.Specialization ||
    selectedDoctor.specialization ||
    selectedDoctor.specialty ||
    selectedDoctor.Specialty ||
    'Not specified';
  const fee = selectedDoctor.Fee ?? selectedDoctor.fee ?? selectedDoctor.consultationFee ?? 0;
  const exp =
    selectedDoctor.ExperienceYears ??
    selectedDoctor.experienceYears ??
    selectedDoctor.yearsOfExperience ??
    selectedDoctor.experience ??
    0;
  const hasDoctorId = Boolean(selectedDoctor.DoctorId || selectedDoctor.doctorId);
  const activeDoctorId = selectedDoctor.DoctorId || selectedDoctor.doctorId;
  const activeUserId = selectedDoctor.userId || selectedDoctor.UserId;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <DoctorAvatar
              doctor={selectedDoctor}
              alt={docName}
              fallbackType="icon"
              className={`w-10 h-10 rounded-lg border ${
                hasDoctorId ? 'bg-teal-50 text-teal-700 border-teal-200' : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-100/70 px-2 py-0.5 rounded">
                Clinical Faculty Profile
              </span>
              <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                {docName}
              </h3>
            </div>
          </div>

          <button
            onClick={() => setSelectedDoctor(null)}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 text-xs">
          {/* Identity & Tariff Card */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Physician ID</div>
              {hasDoctorId ? (
                <div className="text-sm font-mono font-bold text-slate-900">
                  Doctor ID #{activeDoctorId}
                  {activeUserId && <span className="text-[10px] text-slate-400 block font-normal">User #{activeUserId}</span>}
                </div>
              ) : (
                <div className="text-xs font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block mt-0.5">
                  No Profile {activeUserId && `(User #${activeUserId})`}
                </div>
              )}
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Specialty</div>
              <div className="text-xs font-semibold text-teal-700">{specialty}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Consultation Tariff</div>
              <div className="text-sm font-mono font-bold text-teal-800">{formatINR(fee)}</div>
            </div>
          </div>

          {/* Admin Photo Upload / Replacement (Admin & Super Admin Permission) */}
          {canAdminUploadPhoto && uploadTargetKey && (
            <div className="space-y-2.5">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Profile Picture Management
              </h4>
              <DoctorProfileImageField
                previewUrl={previewImageUrl}
                existingImageUrl={savedImageUrl}
                compressedImage={compressedImage}
                isImageRemoved={isImageRemoved}
                isEditing={true}
                isSubmitting={isUploadingPhoto}
                confirmSubtitle="Review photo before uploading to doctor profile"
                helperText="JPG, JPEG, PNG, or WEBP (max 2 MB)."
                onImageCompressed={(result) => replaceCompressedImage(result)}
                onRemoveImage={() => {
                  replaceCompressedImage(null);
                  setIsImageRemoved(true);
                }}
                onRestoreSavedImage={() => {
                  replaceCompressedImage(null);
                  setIsImageRemoved(false);
                }}
              />

              {compressedImage?.file && (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleUploadAcceptedPhoto}
                    disabled={isUploadingPhoto}
                    data-testid="admin-save-doctor-photo-btn"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                  >
                    {isUploadingPhoto ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Uploading Photo...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Save Profile Picture</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {photoError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] flex items-start gap-2"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <span>{photoError}</span>
                </div>
              )}

              {photoSuccess && (
                <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-[11px] flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>{photoSuccess}</span>
                </div>
              )}
            </div>
          )}

          {/* Schedule & Clinical Experience */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold text-slate-900 uppercase tracking-wider text-slate-400">
                Clinical Experience & Shift Rotations
              </h4>
              <button
                type="button"
                onClick={() => setIsAvailabilityOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-teal-600" />
                <span>Live Availability Schedule</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-slate-100 bg-white space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-semibold flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-slate-400" />
                  Years Experience
                </span>
                <div className="font-semibold text-slate-800">{exp} Years Registered Practice</div>
              </div>

              <div className="p-3 rounded-lg border border-slate-100 bg-white space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-semibold flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  OPD Working Days
                </span>
                <div className="font-semibold text-slate-800">{selectedDoctor.WorkingDays || 'Full Week (Mon - Sat)'}</div>
              </div>

              <div className="p-3 rounded-lg border border-slate-100 bg-white space-y-1 sm:col-span-2">
                <span className="text-slate-400 text-[10px] uppercase font-semibold flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  Duty Timings & Shift Hours
                </span>
                <div className="font-semibold text-slate-800 font-mono">
                  {selectedDoctor.ShiftTiming || 'Not specified'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex justify-between items-center">
          <button
            type="button"
            onClick={() => setIsAvailabilityOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-teal-600" />
            <span>Manage Availability Slots</span>
          </button>
          <button
            onClick={() => setSelectedDoctor(null)}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
          >
            Close Profile
          </button>
        </div>
      </div>

      {/* Doctor Availability Slots Modal */}
      <DoctorAvailabilityModal
        isOpen={isAvailabilityOpen}
        onClose={() => setIsAvailabilityOpen(false)}
        doctor={selectedDoctor}
        onAvailabilityChanged={fetchDoctors}
      />
    </div>
  );
};

export default AdminDoctorDetailModal;
