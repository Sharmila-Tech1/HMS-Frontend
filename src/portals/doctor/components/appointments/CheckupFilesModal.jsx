import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Image as ImageIcon,
  Download,
  Eye,
  X,
  RefreshCw,
  FolderOpen,
  Calendar,
  User,
  Paperclip,
  Stethoscope,
  AlertCircle,
  ExternalLink,
  ArrowLeft,
} from 'lucide-react';
import doctorService, { format30MinSlot } from '../../services/doctorService';
import { useDoctorStore } from '../../stores/useDoctorStore';

const isImageFile = (file) => {
  const ext = String(file?.fileType || '').toLowerCase();
  const mime = String(file?.mimeType || '').toLowerCase();
  return (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext)
  );
};

const isPdfFile = (file) => {
  const ext = String(file?.fileType || '').toLowerCase();
  const mime = String(file?.mimeType || '').toLowerCase();
  return mime.includes('pdf') || ext === 'pdf';
};

export const CheckupFilesModal = ({ appointment, onClose, onStartConsultation }) => {
  const { addToast } = useDoctorStore();
  const [files, setFiles] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activePreview, setActivePreview] = useState(null); // { file, objectUrl, mimeType, isObjectUrl }
  const [loadingFileId, setLoadingFileId] = useState(null);
  const objectUrlsRef = useRef([]);

  const cleanupUrls = useCallback(() => {
    objectUrlsRef.current.forEach((u) => {
      try {
        window.URL.revokeObjectURL(u);
      } catch {
        // ignore
      }
    });
    objectUrlsRef.current = [];
  }, []);

  useEffect(() => {
    return () => cleanupUrls();
  }, [cleanupUrls]);

  const loadFiles = useCallback(async () => {
    if (!appointment) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const list = await doctorService.getAppointmentCheckupFiles(
        appointment,
        appointment.patientId
      );
      setFiles(Array.isArray(list) ? list : []);
    } catch (err) {
      setFiles(Array.isArray(appointment.checkupFiles) ? appointment.checkupFiles : []);
      setErrorMsg(err?.message || 'Unable to load previous checkup files.');
    } finally {
      setIsLoading(false);
    }
  }, [appointment]);

  useEffect(() => {
    setActivePreview(null);
    cleanupUrls();
    if (appointment) {
      loadFiles();
    }
  }, [appointment, loadFiles, cleanupUrls]);

  if (!appointment) return null;

  const handlePreviewFile = async (file) => {
    if (!file) return;
    setLoadingFileId(file.id);
    setErrorMsg('');
    try {
      const resolved = await doctorService.getCheckupFileBlobUrl(
        file,
        appointment.appointmentId || appointment.id
      );
      if (resolved.isObjectUrl) {
        objectUrlsRef.current.push(resolved.objectUrl);
      }
      setActivePreview({
        file,
        objectUrl: resolved.objectUrl,
        mimeType: resolved.mimeType || file.mimeType,
      });
    } catch (err) {
      const msg = err?.message || 'Preview is unavailable for this file.';
      setErrorMsg(msg);
      if (addToast) addToast(msg, 'error');
    } finally {
      setLoadingFileId(null);
    }
  };

  const handleDownloadFile = async (file) => {
    if (!file) return;
    setLoadingFileId(file.id);
    setErrorMsg('');
    try {
      const resolved = await doctorService.getCheckupFileBlobUrl(
        file,
        appointment.appointmentId || appointment.id
      );
      if (resolved.isObjectUrl) {
        objectUrlsRef.current.push(resolved.objectUrl);
      }
      const link = document.createElement('a');
      link.href = resolved.objectUrl;
      link.download = file.fileName || file.name || 'checkup-file';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      const msg = err?.message || 'Unable to download checkup file.';
      setErrorMsg(msg);
      if (addToast) addToast(msg, 'error');
    } finally {
      setLoadingFileId(null);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200/90 border-t-4 border-t-emerald-600 overflow-hidden my-6 flex flex-col max-h-[88vh]"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-white shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 shadow-2xs">
                <Paperclip className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-900 truncate">
                    Previous Checkup Files
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {files.length} {files.length === 1 ? 'File' : 'Files'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium truncate mt-0.5">
                  <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
                    <User className="w-3 h-3 text-emerald-600" />
                    {appointment.patientName}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="font-mono text-slate-500">{appointment.uhid}</span>
                  <span className="text-slate-300 hidden sm:inline">•</span>
                  <span className="hidden sm:inline-flex items-center gap-1 text-slate-500">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    {format30MinSlot(appointment)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={loadFiles}
                disabled={isLoading}
                className="p-2 rounded-xl text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200/80 transition-colors cursor-pointer disabled:opacity-50"
                title="Refresh uploaded checkup files"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close checkup files modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="font-medium">{errorMsg}</span>
              </div>
            )}

            {activePreview ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActivePreview(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Files</span>
                  </button>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold text-slate-800 truncate">
                      {activePreview.file.name}
                    </span>
                    <a
                      href={activePreview.objectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-semibold shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open</span>
                    </a>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center min-h-[320px] max-h-[52vh]">
                  {isImageFile({
                    ...activePreview.file,
                    mimeType: activePreview.mimeType,
                  }) ? (
                    <img
                      src={activePreview.objectUrl}
                      alt={activePreview.file.name}
                      className="max-h-[50vh] w-auto object-contain"
                    />
                  ) : isPdfFile({
                      ...activePreview.file,
                      mimeType: activePreview.mimeType,
                    }) ? (
                    <iframe
                      title={activePreview.file.name}
                      src={activePreview.objectUrl}
                      className="w-full h-[50vh] border-0 bg-white"
                    />
                  ) : (
                    <div className="p-8 text-center space-y-3">
                      <FileText className="w-10 h-10 text-emerald-600 mx-auto" />
                      <div>
                        <p className="text-xs font-bold text-slate-800">
                          {activePreview.file.fileName}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Inline preview is not supported for this file format.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadFile(activePreview.file)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download File</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : isLoading ? (
              <div className="py-12 text-center space-y-2.5">
                <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
                <p className="text-xs font-semibold text-slate-600">
                  Loading patient&apos;s uploaded checkup files...
                </p>
              </div>
            ) : files.length === 0 ? (
              <div className="py-10 px-6 bg-slate-50/70 border border-dashed border-slate-200 rounded-2xl text-center space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200/80 text-slate-400 flex items-center justify-center mx-auto shadow-2xs">
                  <FolderOpen className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">
                  No Previous Checkup Files Uploaded
                </h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  Reports, prescriptions, or scans uploaded by{' '}
                  <strong className="text-slate-700">{appointment.patientName}</strong> while
                  booking this appointment will appear here for review.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {files.map((file, idx) => {
                  const isImg = isImageFile(file);
                  const isBusy = loadingFileId === file.id;
                  return (
                    <div
                      key={file.id || idx}
                      className="p-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/50 hover:bg-emerald-50/30 hover:border-emerald-200/80 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                            isImg
                              ? 'bg-teal-50 border-teal-200 text-teal-700'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          }`}
                        >
                          {isImg ? (
                            <ImageIcon className="w-5 h-5" />
                          ) : (
                            <FileText className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 truncate max-w-[240px]">
                              {file.name}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white text-emerald-800 border border-emerald-200">
                              {file.documentType || 'Previous Checkup'}
                            </span>
                            {file.fileType && (
                              <span className="text-[10px] font-mono uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                {file.fileType}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 flex-wrap">
                            {file.fileName && file.fileName !== file.name && (
                              <span className="font-mono truncate max-w-[180px]">
                                {file.fileName}
                              </span>
                            )}
                            {file.uploadedAt && (
                              <span>Uploaded: {file.uploadedAt}</span>
                            )}
                            {file.fileSize && (
                              <span className="font-mono">• {file.fileSize}</span>
                            )}
                          </div>
                          {file.notes && (
                            <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                              {file.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handlePreviewFile(file)}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 hover:border-emerald-300 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Eye className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDownloadFile(file)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'Opening...' : 'Download'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] text-slate-500 truncate">
              {appointment.chiefComplaints
                ? `Visit reason: ${appointment.chiefComplaints}`
                : 'Patient uploaded clinical documents'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                Close
              </button>
              {onStartConsultation && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartConsultation(appointment);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Stethoscope className="w-3.5 h-3.5 text-emerald-200" />
                  <span>Consult Patient</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default CheckupFilesModal;
