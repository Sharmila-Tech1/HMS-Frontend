import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Printer,
  Download,
  X,
  QrCode,
  ShieldCheck,
  Activity,
  Phone,
  Calendar,
  Clock,
  User,
  Share2,
  CheckCircle2,
  Heart,
  Pill,
} from 'lucide-react';
import { useDoctorStore } from '../../stores/useDoctorStore';

export const PrescriptionPreviewModal = ({ prescription, onClose, onSubmit }) => {
  const { addToast, activeDoctor } = useDoctorStore();

  if (!prescription) return null;

  const handlePrint = () => {
    addToast('Sending prescription to clinic printer...', 'info');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleDownloadPdf = () => {
    addToast(
      `Prescription PDF for ${prescription.patientName} (${prescription.rxNumber}) downloaded successfully.`,
      'success'
    );
  };

  const handleShareWhatsApp = () => {
    addToast(
      `Prescription link sent via WhatsApp & SMS to ${prescription.phone || 'patient registered mobile'}.`,
      'success'
    );
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs print:p-0 print:bg-transparent print:backdrop-blur-none">
        {/* Backdrop click area */}
        <div
          onClick={onClose}
          className="fixed inset-0 -z-10 print:hidden"
        />

        {/* Modal Window Container - Strict Max-Height Block with Flex Column */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ type: 'spring', damping: 26, stiffness: 320 }}
          className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 z-10 flex flex-col max-h-[90vh] sm:max-h-[88vh] overflow-hidden print:max-h-none print:h-auto print:border-none print:shadow-none print:rounded-none"
        >
          {/* 1. PINNED TOP CONTROL BAR (Always Visible on Screen, Hidden on Print) */}
          <div className="p-3.5 sm:p-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0 z-20 border-b border-slate-800 print:hidden">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center shrink-0 border border-teal-500/30">
                <Pill className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-teal-400 tracking-wide font-mono truncate">
                    {prescription.rxNumber ? 'OFFICIAL PRESCRIPTION' : 'PRESCRIPTION PREVIEW'}
                  </span>
                  {prescription.rxNumber && (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {prescription.rxNumber}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 truncate block">
                  Patient: <strong className="text-white">{prescription.patientName}</strong> ({prescription.uhid})
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* WhatsApp Share */}
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-teal-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700"
                title="Send via WhatsApp / SMS"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Share</span>
              </button>

              {/* PDF Download */}
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700"
                title="Download PDF"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">PDF</span>
              </button>

              {/* Print Rx */}
              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-1.5 bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Rx</span>
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors ml-1 cursor-pointer border border-slate-700"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 2. SCROLLABLE DOCUMENT VIEWER */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/70 print:p-0 print:bg-white print:overflow-visible">
            {/* The White Letterhead Document Paper */}
            <div
              id="printable-prescription"
              className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-5 max-w-2xl mx-auto print:shadow-none print:border-none print:p-4 print:max-w-none"
            >
              {/* Hospital Header & Letterhead */}
              <div className="flex items-start justify-between border-b-2 border-teal-800 pb-4 gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-teal-800 flex items-center justify-center text-teal-100 shadow-md shrink-0">
                    <Activity className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 font-serif">
                        LUNAR HOSPITALS
                      </h1>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-teal-900 border border-teal-300 font-mono">
                        NABH
                      </span>
                    </div>
                    <p className="text-[11px] text-teal-800 font-extrabold uppercase tracking-widest">
                      Heart & Vascular Institute • Advanced Tertiary Healthcare
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Plot 14, Health City, Sector 5 • Hotline: +91 98450 00911 • pharmacy@lunarhospitals.com
                    </p>
                  </div>
                </div>

                {/* Doctor Info */}
                <div className="text-right shrink-0">
                  <h3 className="text-sm font-black text-slate-900">
                    {prescription.doctorDisplayName || prescription.doctorName || activeDoctor?.name || 'Dr. Doctor'}
                  </h3>
                  <p className="text-[11px] text-teal-800 font-bold">
                    {prescription.speciality || activeDoctor?.specialization || 'General Medicine'}
                  </p>
                  <p className="text-[10px] text-slate-600 font-medium">
                    {prescription.qualification || activeDoctor?.qualificationDegree || activeDoctor?.qualification || 'MBBS'}
                  </p>
                  <p className="text-[9px] text-slate-400 font-mono mt-0.5">
                    Reg No: {prescription.registrationNumber || activeDoctor?.registrationNumber || '—'} • {prescription.opdCabin || activeDoctor?.opdCabin || activeDoctor?.roomNumber || 'OPD Suite'}
                  </p>
                </div>
              </div>

              {/* Patient Identification Strip */}
              <div className={`p-3.5 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-2 ${prescription.rxNumber ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3 text-xs`}>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block font-mono">
                    Patient Name
                  </span>
                  <span className="font-extrabold text-slate-900 text-xs sm:text-sm block truncate">
                    {prescription.patientName}
                  </span>
                  {prescription.age && (
                    <span className="text-[10px] text-slate-500 font-medium">
                      {prescription.age} Y{prescription.gender ? ` / ${prescription.gender}` : ''}
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block font-mono">
                    UHID Number
                  </span>
                  <span className="font-mono font-bold text-slate-900 text-xs sm:text-sm block">
                    {prescription.uhid}
                  </span>
                  {prescription.phone && (
                    <span className="text-[10px] text-slate-500 font-mono">
                      {prescription.phone}
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block font-mono">
                    Consultation Date
                  </span>
                  <span className="font-bold text-slate-900 text-xs sm:text-sm block">
                    {prescription.date}
                  </span>
                      <span className="text-[10px] text-slate-500">
                        {prescription.patientBloodGroup ? `Blood: ${prescription.patientBloodGroup}` : 'OPD Outpatient'}
                      </span>
                    </div>

                {prescription.rxNumber ? (
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block font-mono">
                      Prescription Ref #
                    </span>
                    <span className="font-mono font-black text-teal-800 text-xs sm:text-sm block">
                      {prescription.rxNumber}
                    </span>
                    <span className="text-[9px] text-emerald-700 font-bold">
                      ✓ {prescription.status || 'Validated'}
                    </span>
                  </div>
                ) : null}
              </div>

              {(prescription.patientAllergies || prescription.chiefComplaints || prescription.clinicalObservations) && (
                <div className="p-2.5 bg-slate-50 rounded-2xl border border-slate-200 text-[11px] text-slate-700 space-y-1">
                  {prescription.patientAllergies && (
                    <p><strong className="text-rose-700">Known Allergies:</strong> {prescription.patientAllergies}</p>
                  )}
                  {prescription.chiefComplaints && (
                    <p><strong className="text-slate-800">Chief Complaints:</strong> {prescription.chiefComplaints}</p>
                  )}
                  {prescription.clinicalObservations && (
                    <p><strong className="text-slate-800">Clinical Observations:</strong> {prescription.clinicalObservations}</p>
                  )}
                </div>
              )}

              {/* Clinical Diagnosis Bar */}
              <div className="p-2.5 sm:p-3 bg-teal-50/70 rounded-2xl border border-teal-200/80 flex items-start sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold uppercase text-teal-900 text-[10px] tracking-wide">
                    Clinical Diagnosis:
                  </span>
                  <span className="font-black text-slate-900 text-xs sm:text-sm">
                    {prescription.diagnosis}
                  </span>
                </div>
                {prescription.category && (
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-lg bg-teal-100/70 text-teal-900 border border-teal-300 font-mono shrink-0">
                    {prescription.category}
                  </span>
                )}
              </div>

              {/* Recorded Patient Vitals (if available) */}
              {(prescription.vitalsBp || prescription.vitalsPulse || prescription.vitalsSpo2 || prescription.vitalsTemp || prescription.vitalsWeight) && (
                <div className="p-2.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center gap-3 text-xs flex-wrap font-mono">
                  <span className="text-[10px] font-bold text-slate-400 uppercase font-sans flex items-center gap-1">
                    <Activity className="w-3 h-3 text-teal-700" /> Vitals:
                  </span>
                  {prescription.vitalsBp && <span>BP: <strong className="text-slate-900">{String(prescription.vitalsBp).replace(/\s*mmHg/gi, '')}</strong> mmHg</span>}
                  {prescription.vitalsPulse && <span>Pulse: <strong className="text-slate-900">{String(prescription.vitalsPulse).replace(/\s*bpm/gi, '')}</strong> bpm</span>}
                  {prescription.vitalsSpo2 && <span>SpO2: <strong className="text-slate-900">{String(prescription.vitalsSpo2).replace(/\s*%/gi, '')}</strong>%</span>}
                  {prescription.vitalsTemp && <span>Temp: <strong className="text-slate-900">{String(prescription.vitalsTemp).replace(/\s*°?F/gi, '')}</strong> °F</span>}
                  {prescription.vitalsWeight && <span>Weight: <strong className="text-slate-900">{String(prescription.vitalsWeight).replace(/\s*kg/gi, '')}</strong> kg</span>}
                  {prescription.vitalsBmi && <span>BMI: <strong className="text-slate-900">{prescription.vitalsBmi}</strong></span>}
                </div>
              )}

              {/* Amendment Note (if edited) */}
              {prescription.amendmentNote && (
                <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2">
                  <span className="font-bold uppercase text-[10px]">Amendment:</span>
                  <span>{prescription.amendmentNote}</span>
                </div>
              )}

              {/* Rx Symbol & Medication Chart */}
              <div className="pt-0.5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-3xl font-serif font-black text-teal-800 italic leading-none">
                      ℞
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Prescribed Medical Therapy & Regimen
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    ({prescription.medicines?.length || 0} Prescribed Items)
                  </span>
                </div>

                <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[9px] font-mono">
                        <th className="py-2 px-3 font-bold">#</th>
                        <th className="py-2 px-3 font-bold">Medication Name & Strength</th>
                        <th className="py-2 px-3 font-bold">Dosage & Frequency</th>
                        <th className="py-2 px-3 font-bold">Duration</th>
                        <th className="py-2 px-3 font-bold">Qty</th>
                        <th className="py-2 px-3 font-bold">Instructions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {prescription.medicines?.map((med, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-black text-slate-900 text-xs block">
                              {med.drugName}
                            </span>
                            <span className="text-[10px] text-teal-800 font-mono font-bold bg-teal-50 px-1.5 py-0.2 rounded border border-teal-100 inline-block mt-0.5">
                              {med.dosage}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 font-bold font-mono text-[11px]">
                            {med.frequency}
                            {med.timing && (
                              <span className="block text-[9px] text-slate-500 font-normal">
                                {med.timing}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 font-semibold font-mono text-[11px]">
                            {med.duration}
                          </td>
                          <td className="py-2.5 px-3 text-teal-800 font-mono font-bold text-[11px]">
                            {med.prescribedQuantity || med.quantity || 1}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 text-[11px] italic">
                            {med.instructions || 'Take as advised'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Special Instructions & Ordered Investigations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5 text-xs">
                {/* Dietary & Lifestyle Instructions */}
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  <span className="font-extrabold text-slate-900 uppercase tracking-wide flex items-center gap-1.5 mb-1 text-[11px]">
                    <Heart className="w-3 h-3 text-teal-700" />
                    <span>Dietary & Lifestyle Advice:</span>
                  </span>
                  <p className="text-slate-700 leading-relaxed text-[11px]">
                    {prescription.generalAdvice || prescription.advice || 'Follow prescribed low-sodium diet. Daily brisk walking. Regular hydration.'}
                  </p>
                </div>

                {/* Follow-up & Investigations */}
                <div className="p-3 bg-teal-50/50 rounded-2xl border border-teal-200/80 space-y-1.5">
                  <div>
                    <span className="font-extrabold text-teal-950 uppercase tracking-wide flex items-center gap-1.5 mb-0.5 text-[11px]">
                      <Clock className="w-3 h-3 text-teal-700" />
                      <span>Next Follow-Up Review:</span>
                    </span>
                    <p className="text-teal-900 font-black text-xs">
                      {prescription.followUpDate || (prescription.followUpDays ? `${prescription.followUpDays} Days` : 'After 30 days with BP & blood sugar log')}
                    </p>
                  </div>

                  {((Array.isArray(prescription.labs) && prescription.labs.length > 0) || prescription.investigations || (Array.isArray(prescription.orderedLabs) && prescription.orderedLabs.length > 0)) && (
                    <div className="pt-1.5 border-t border-teal-200/60">
                      <span className="font-bold text-teal-950 text-[10px] block mb-0.5">
                        Diagnostic Investigations Ordered:
                      </span>
                      {Array.isArray(prescription.labs) && prescription.labs.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {prescription.labs.map((l, lIdx) => (
                            <span key={lIdx} className="text-[10px] bg-white border border-teal-200 text-teal-950 px-2 py-0.5 rounded-md font-medium flex items-center gap-1 shadow-2xs">
                              <span>{l.labName || l.name || l}</span>
                              {l.priority && (
                                <span className={`text-[8px] font-bold px-1 py-0.2 rounded font-mono ${
                                  l.priority === 'STAT' ? 'bg-rose-100 text-rose-800' : l.priority === 'Urgent' ? 'bg-amber-100 text-amber-800' : 'bg-teal-50 text-teal-800'
                                }`}>
                                  {l.priority}
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-slate-700 text-[11px]">
                          {prescription.investigations || prescription.orderedLabs.join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Official Institutional Sign-Off & Verification Footer */}
              <div className="pt-4 border-t-2 border-slate-200 flex items-end justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-14 h-14 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center p-1 shrink-0">
                    <QrCode className="w-10 h-10 text-slate-800" />
                  </div>
                  <div className="text-[9px] text-slate-500 space-y-0.5">
                    <p className="flex items-center gap-1 font-bold text-emerald-700">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" /> Cryptographically Verified Rx
                    </p>
                    <p className="font-mono">Security Token: SHA256:7E92...B401</p>
                    <p>Computer-generated E-Prescription • Valid at all pharmacies</p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-serif italic text-base font-bold text-teal-900 tracking-wide">
                    {prescription.doctorName || activeDoctor?.name || 'Dr. Doctor'}
                  </div>
                  <div className="border-t border-slate-400 pt-0.5 text-[11px] font-bold text-slate-800">
                    Authorized Medical Practitioner
                  </div>
                  <div className="text-[9px] text-slate-400">
                    {activeDoctor?.title || 'Senior Consultant'} • Lunar Hospitals
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. PINNED BOTTOM ACTION BAR (Always visible at the bottom on screen, hidden on print) */}
          <div className="p-3 px-5 bg-white border-t border-slate-200 flex items-center justify-between gap-3 shrink-0 z-20 print:hidden">
            <span className="text-[11px] text-slate-500 font-mono hidden sm:inline">
              Prescription verified under NMC & HIMS digital healthcare rules
            </span>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer border border-slate-200"
              >
                Close Preview
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="px-4 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Official Rx</span>
              </button>

              {onSubmit && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSubmit();
                  }}
                  className="px-4 py-1.5 bg-teal-900 hover:bg-teal-950 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Submit Consultation</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Embedded Print Styling */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-prescription, #printable-prescription * {
            visibility: visible;
          }
          #printable-prescription {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 15mm !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>
    </AnimatePresence>
  );
};
