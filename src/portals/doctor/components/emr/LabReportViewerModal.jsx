import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TestTube2, AlertTriangle, CheckCircle2, X, Printer, Download, Image as ImageIcon, ExternalLink } from 'lucide-react';
import { useDoctorStore } from '../../stores/useDoctorStore';
import doctorService from '../../services/doctorService';

export const LabReportViewerModal = ({ report, patientName, uhid, onClose }) => {
  const { addToast } = useDoctorStore();
  const [openingFile, setOpeningFile] = useState(false);

  if (!report) return null;

  const isImaging = !!report.modality;
  const hasDownloadableFile = Boolean(report.rawFile || report.documentId || report.downloadUrl || report.url);

  const handlePrint = () => {
    addToast('Report sent to clinic printer.', 'info');
  };

  const handleOpenAttachedFile = async () => {
    if (!hasDownloadableFile) return;
    setOpeningFile(true);
    try {
      const { objectUrl } = await doctorService.getCheckupFileBlobUrl(
        report.rawFile || report,
        report.appointmentId
      );
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      addToast(err?.message || 'Unable to open document preview.', 'error');
    } finally {
      setOpeningFile(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 16 }}
          transition={{ type: 'spring', damping: 26, stiffness: 320 }}
          className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-gray-200 z-10 my-8 overflow-hidden"
        >
          {/* Header */}
          <div className="p-5 bg-teal-800 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-teal-200">
                {isImaging ? <ImageIcon className="w-5 h-5" /> : <TestTube2 className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {report.title}
                </h3>
                <p className="text-xs text-[#A7F3D0]">
                  {patientName} • {uhid} • Verified Diagnostic Report
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={handlePrint}
                className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
                className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>
          </div>

          {/* Content */}
          <div className="p-6 space-y-5 text-xs text-gray-800">
            {/* Metadata bar */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-gray-50 rounded-2xl border border-gray-100">
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-400 block">Date & Time</span>
                <span className="font-bold text-gray-900">{report.date}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-400 block">Department / Modality</span>
                <span className="font-bold text-teal-800">{report.department || report.modality}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-400 block">Clinical Status</span>
                <span
                  className={`font-bold inline-flex items-center gap-1 ${
                    report.isAbnormal ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {report.isAbnormal ? (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5" /> High / Abnormal
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Normal Limits
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Parameters Table (for Biochemistry/Labs) */}
            {report.parameters && report.parameters.length > 0 && (
              <div className="border border-gray-200 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-4">Test Parameter</th>
                      <th className="py-2.5 px-4">Observed Value</th>
                      <th className="py-2.5 px-4">Standard Biological Unit</th>
                      <th className="py-2.5 px-4">Reference Range</th>
                      <th className="py-2.5 px-4 text-right">Flag</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-medium">
                    {report.parameters.map((p, i) => {
                      const isHigh = p.status === 'High';
                      const isLow = p.status === 'Low';
                      return (
                        <tr
                          key={i}
                          className={isHigh ? 'bg-rose-50/40' : isLow ? 'bg-amber-50/40' : 'hover:bg-gray-50/50'}
                        >
                          <td className="py-2.5 px-4 font-bold text-gray-900">{p.name}</td>
                          <td className="py-2.5 px-4 font-mono font-black text-sm">
                            <span className={isHigh ? 'text-rose-700' : isLow ? 'text-amber-700' : 'text-gray-900'}>
                              {p.value}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-gray-500">{p.unit}</td>
                          <td className="py-2.5 px-4 font-mono text-gray-600">{p.normalRange}</td>
                          <td className="py-2.5 px-4 text-right">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                isHigh
                                  ? 'bg-rose-100 text-rose-800 border-rose-200'
                                  : isLow
                                  ? 'bg-amber-100 text-amber-800 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Imaging Preview & Report Findings */}
            {report.imagePreview && (
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase text-gray-500 tracking-wider">
                  Digital Imaging Scan
                </span>
                <div className="rounded-2xl overflow-hidden border border-gray-200 bg-black/5 max-h-60 flex items-center justify-center">
                  <img
                    src={report.imagePreview}
                    alt={report.title}
                    className="w-full h-56 object-cover hover:scale-105 transition-transform duration-300"
                  />
                </div>
              </div>
            )}

            {/* Conclusion or Pathologist Notes */}
            <div className="p-4 bg-teal-50/40 border border-teal-100 rounded-2xl">
              <span className="text-xs font-bold text-teal-950 uppercase tracking-wide block mb-1">
                Pathologist / Radiologist Conclusion:
              </span>
              <p className="text-xs text-gray-700 leading-relaxed">
                {report.notes || report.conclusion}
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-2">
            <p className="text-[11px] text-gray-400">
              NABL Accredited Central Diagnostic Laboratory • Lunar Hospitals
            </p>
            <div className="flex items-center gap-2">
              {hasDownloadableFile && (
                <button
                  type="button"
                  onClick={handleOpenAttachedFile}
                  disabled={openingFile}
                  className="px-3.5 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{openingFile ? 'Opening...' : 'Open File'}</span>
                </button>
              )}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onClose}
                className="px-4 py-2 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Close Viewer
              </motion.button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
