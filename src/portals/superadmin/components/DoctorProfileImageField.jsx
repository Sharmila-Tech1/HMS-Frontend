import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Upload,
  Camera,
  Trash2,
  User,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_PROFILE_IMAGE_DIMENSION,
  compressProfileImage,
  formatBytes,
} from '../../../utils/profileImageCompression.js';

const ACCEPT_ATTR = [
  ...ALLOWED_IMAGE_EXTENSIONS,
  ...ALLOWED_IMAGE_MIME_TYPES,
].join(',');

/**
 * Shared Super Admin portal modal wrapper for photo confirmation / removal dialogs.
 */
const PhotoActionModal = ({
  isOpen,
  onClose,
  title,
  subtitle = '',
  titleId,
  describedById,
  testId,
  icon,
  iconBgClass = 'bg-teal-600',
  initialFocusRef,
  children,
  footer,
}) => {
  useEffect(() => {
    if (!isOpen) return undefined;

    initialFocusRef?.current?.focus();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, initialFocusRef]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedById}
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto flex flex-col max-h-[calc(100dvh-2rem)] animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 bg-slate-900 text-white border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-8 h-8 rounded-lg ${iconBgClass} flex items-center justify-center text-white shrink-0`}>
              {icon}
            </div>
            <div className="min-w-0">
              <h3 id={titleId} className="text-sm font-bold text-white leading-tight truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-slate-300 truncate">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title} dialog`}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {children}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 px-4 sm:px-5 py-3.5 bg-white border-t border-slate-100 shrink-0">
          {footer}
        </div>
      </div>
    </div>,
    document.body
  );
};

/**
 * Compact inline Profile Picture upload control with browser resizing/compression,
 * Accept/Cancel and Remove confirmation dialogs, and proportional preview.
 */
export const DoctorProfileImageField = ({
  previewUrl,
  existingImageUrl = '',
  compressedImage = null,
  isImageRemoved = false,
  isEditing = false,
  isSubmitting = false,
  confirmSubtitle = '',
  helperText = '',
  onImageCompressed,
  onRemoveImage,
  onRestoreSavedImage,
  onMarkDirty,
}) => {
  const fileInputRef = useRef(null);
  const acceptButtonRef = useRef(null);
  const removeCancelButtonRef = useRef(null);
  const isMountedRef = useRef(true);
  const pendingPreviewUrlRef = useRef('');

  const [isCompressing, setIsCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  const revokePendingUrl = useCallback(() => {
    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
      pendingPreviewUrlRef.current = '';
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      revokePendingUrl();
    };
  }, [revokePendingUrl]);

  const handleCancelPending = useCallback(() => {
    revokePendingUrl();
    setPendingConfirmation(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [revokePendingUrl]);

  const handleAcceptPending = useCallback(() => {
    if (!pendingConfirmation) return;
    const accepted = pendingConfirmation;
    // Clear local ref before notifying parent so unmount never revokes an accepted URL
    pendingPreviewUrlRef.current = '';
    setPendingConfirmation(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onImageCompressed?.(accepted);
    onMarkDirty?.();
  }, [pendingConfirmation, onImageCompressed, onMarkDirty]);

  const handleFileSelected = async (file) => {
    if (!file || isSubmitting) return;
    setErrorMsg('');
    setIsCompressing(true);

    try {
      const result = await compressProfileImage(file, {
        maxDimension: MAX_PROFILE_IMAGE_DIMENSION,
      });

      if (!isMountedRef.current) {
        if (result?.previewUrl) {
          URL.revokeObjectURL(result.previewUrl);
        }
        return;
      }

      revokePendingUrl();
      pendingPreviewUrlRef.current = result?.previewUrl || '';
      setPendingConfirmation(result);
    } catch (err) {
      if (!isMountedRef.current) return;
      setErrorMsg(
        err?.message ||
        'Unable to process image. Please choose a valid JPG, JPEG, PNG, or WEBP file (compressed to under 2 MB).'
      );
    } finally {
      if (isMountedRef.current) {
        setIsCompressing(false);
      }
    }
  };

  const handleInputChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      handleFileSelected(selectedFile);
    }
  };

  const openFilePicker = () => {
    if (isCompressing || isSubmitting) return;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleRemoveClick = () => {
    if (isCompressing || isSubmitting) return;
    setShowRemoveConfirm(true);
  };

  const handleCancelRemove = useCallback(() => {
    setShowRemoveConfirm(false);
  }, []);

  const handleConfirmRemove = useCallback(() => {
    setShowRemoveConfirm(false);
    setErrorMsg('');
    revokePendingUrl();
    setPendingConfirmation(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onRemoveImage?.();
    onMarkDirty?.();
  }, [revokePendingUrl, onRemoveImage, onMarkDirty]);

  const [imgLoadFailed, setImgLoadFailed] = useState(false);

  useEffect(() => {
    setImgLoadFailed(false);
  }, [previewUrl]);

  const hasActiveImage = Boolean(previewUrl) && !imgLoadFailed;

  return (
    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_ATTR}
        onChange={handleInputChange}
        className="hidden"
        aria-label="Doctor profile image upload"
        data-testid="doctor-profile-picture-input"
      />

      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
        {/* Small Proportional Preview Frame (object-contain prevents stretching/cropping) */}
        <div className="relative w-16 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-0.5 shrink-0 overflow-hidden shadow-2xs">
          {hasActiveImage ? (
            <img
              src={previewUrl}
              alt="Doctor profile preview"
              onError={() => setImgLoadFailed(true)}
              className="max-w-full max-h-full w-auto h-auto object-contain rounded-lg"
            />
          ) : (
            <User className="w-6 h-6 text-slate-400" />
          )}

          {isCompressing && (
            <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center rounded-xl">
              <Loader2 className="w-4 h-4 text-white animate-spin" />
            </div>
          )}
        </div>

        {/* Upload / Change / Remove Controls */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Profile Photo <span className="text-slate-400 font-normal">(Optional)</span>
            </span>

            {!hasActiveImage ? (
              <button
                type="button"
                onClick={openFilePicker}
                disabled={isCompressing || isSubmitting}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isCompressing ? 'Processing...' : 'Upload Image'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={openFilePicker}
                  disabled={isCompressing || isSubmitting}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Change</span>
                </button>
                <button
                  type="button"
                  onClick={handleRemoveClick}
                  disabled={isCompressing || isSubmitting}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </>
            )}

            {isEditing && existingImageUrl && isImageRemoved && !compressedImage && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  onRestoreSavedImage?.();
                }}
                disabled={isCompressing || isSubmitting}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restore Saved</span>
              </button>
            )}
          </div>

          {!compressedImage && (
            hasActiveImage ? (
              <p className="text-[11px] text-slate-500">
                Current doctor profile picture
              </p>
            ) : isEditing && existingImageUrl && isImageRemoved ? (
              <p className="text-[11px] text-amber-700 font-medium">
                Photo cleared from preview. Click Upload Image or Restore Saved.
              </p>
            ) : (
              <p className="text-[11px] text-slate-500">
                {helperText || 'JPG, JPEG, PNG, or WEBP · Automatically compressed to under 2 MB.'}
              </p>
            )
          )}
        </div>
      </div>

      {/* Inline Validation Error */}
      {errorMsg && (
        <div
          role="alert"
          className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] flex items-start gap-2"
        >
          <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
          <span className="flex-1">{errorMsg}</span>
        </div>
      )}

      {/* Upload Accept / Cancel Confirmation Dialog */}
      <PhotoActionModal
        isOpen={Boolean(pendingConfirmation)}
        onClose={handleCancelPending}
        title="Confirm Profile Picture"
        subtitle={
          confirmSubtitle ||
          (isEditing ? 'Review photo before updating doctor profile' : 'Review photo before applying to profile')
        }
        titleId="doctor-photo-confirm-title"
        testId="doctor-photo-confirm-dialog"
        icon={<Camera className="w-4 h-4" />}
        iconBgClass="bg-teal-600"
        initialFocusRef={acceptButtonRef}
        footer={
          <>
            <button
              type="button"
              onClick={handleCancelPending}
              data-testid="doctor-photo-confirm-cancel"
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              ref={acceptButtonRef}
              type="button"
              onClick={handleAcceptPending}
              data-testid="doctor-photo-confirm-accept"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Accept</span>
            </button>
          </>
        }
      >
        <div className="p-5 bg-slate-50 flex flex-col items-center justify-center space-y-3 overflow-y-auto">
          <div className="w-full max-w-[320px] h-64 sm:h-72 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-center p-2 overflow-hidden">
            {pendingConfirmation?.previewUrl && (
              <img
                src={pendingConfirmation.previewUrl}
                alt="Selected doctor profile picture preview"
                data-testid="doctor-photo-confirm-preview"
                className="max-w-full max-h-full w-auto h-auto object-contain rounded-lg"
              />
            )}
          </div>
          <p className="text-xs text-slate-600 text-center">
            Would you like to use this photo for the doctor&apos;s profile?
            {pendingConfirmation?.compressedSize ? (
              <span className="block text-[11px] text-teal-700 font-medium mt-1">
                Ready for upload: {formatBytes(pendingConfirmation.compressedSize)}
                {pendingConfirmation.originalSize > pendingConfirmation.compressedSize
                  ? ` (compressed from ${formatBytes(pendingConfirmation.originalSize)})`
                  : ''}
              </span>
            ) : null}
          </p>
        </div>
      </PhotoActionModal>

      {/* Remove Profile Picture Confirmation Dialog */}
      <PhotoActionModal
        isOpen={showRemoveConfirm}
        onClose={handleCancelRemove}
        title="Remove Profile Picture?"
        titleId="doctor-photo-remove-title"
        describedById="doctor-photo-remove-desc"
        testId="doctor-photo-remove-dialog"
        icon={<Trash2 className="w-4 h-4" />}
        iconBgClass="bg-rose-600"
        initialFocusRef={removeCancelButtonRef}
        footer={
          <>
            <button
              ref={removeCancelButtonRef}
              type="button"
              onClick={handleCancelRemove}
              data-testid="doctor-photo-remove-cancel"
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmRemove}
              data-testid="doctor-photo-remove-confirm"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          </>
        }
      >
        <div className="p-5 bg-slate-50">
          <p id="doctor-photo-remove-desc" className="text-xs text-slate-600 leading-relaxed">
            Are you sure you want to remove this profile picture?
          </p>
        </div>
      </PhotoActionModal>
    </div>
  );
};

export default DoctorProfileImageField;
