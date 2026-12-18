import React from 'react';
import { formatDoctorDisplayName } from '../../utils/format.jsx';
import { DoctorAvatar } from './DoctorAvatar.jsx';
import { resolveDoctorProfileImage } from '../../portals/superadmin/utils/doctorFormValidation.js';

export const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// "Mon,Tue" | ["Mon","Tue"] | availability rows ({ DayOfWeek: "Monday" }) -> ["Mon", "Tue"]
export const workingDayList = (days) =>
  (Array.isArray(days) ? days : typeof days === 'string' ? days.split(',') : [])
    .map((d) => String(typeof d === 'object' ? d?.DayOfWeek ?? d?.dayOfWeek ?? '' : d).trim().slice(0, 3))
    .filter(Boolean);

// Doctor records come in several shapes (booking list with .raw, /doctor-profiles, registration list); read any of them
const readDoctor = (doc = {}) => {
  const raw = doc.raw || {};
  const pick = (...keys) => keys.map((k) => doc[k] ?? raw[k]).find((v) => v != null && v !== '');
  const rawFee =
    doc.ConsultationFee !== undefined
      ? doc.ConsultationFee
      : raw.ConsultationFee !== undefined
        ? raw.ConsultationFee
        : pick('consultationFee', 'consultation_fee', 'fee');
  const fee =
    rawFee !== null && rawFee !== undefined && String(rawFee).trim() !== '' && !Number.isNaN(Number(rawFee))
      ? Number(rawFee)
      : null;
  return {
    name: pick('DoctorName', 'name', 'fullName', 'doctorName') || 'Doctor',
    fee,
    qualification: pick('QualificationDegree', 'qualificationDegree', 'Qualification', 'qualification'),
    experience: pick('YearsOfExperience', 'yearsOfExperience', 'experience'),
    // Specialization was renamed Department in the DB; read either
    speciality: pick('departmentName', 'DepartmentName', 'specialty', 'specialization', 'Specialization'),
    days: workingDayList(pick('AvailableDays', 'availableDays')),
    avatar: resolveDoctorProfileImage(raw) || resolveDoctorProfileImage(doc),
  };
};

// One doctor row in a searchable doctor dropdown (Autocomplete renderOption): photo, name, fee, credentials, working days
export const DoctorOption = ({ doc, isSelected }) => {
  const d = readDoctor(doc);
  return (
    <div className="flex items-center gap-3 py-0.5">
      <DoctorAvatar
        src={d.avatar}
        alt={formatDoctorDisplayName(d.name)}
        fallbackType="asset"
        className="w-9 h-9 rounded-lg border border-slate-200"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[13px] truncate ${isSelected ? 'font-bold text-teal-900' : 'font-semibold text-slate-900'}`}>
            {formatDoctorDisplayName(d.name)}
          </span>
          {d.fee != null && (
            <span className="shrink-0 text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md">
              ₹{d.fee.toLocaleString('en-IN')}
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-500 truncate">
          {[d.qualification, d.experience != null && `${d.experience} Yrs Exp`].filter(Boolean).join(' • ') || 'Specialist'}
          {d.speciality && (
            <>
              {' • '}
              <span className="font-semibold text-teal-700">{d.speciality}</span>
            </>
          )}
        </p>
        {d.days.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {WEEK.map((w) => (
              <span
                key={w}
                className={`text-[9px] font-mono font-bold px-1.5 py-px rounded ${d.days.includes(w) ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-300'
                  }`}
              >
                {w}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorOption;
