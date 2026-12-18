import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  Users,
  Stethoscope,
  Pill,
  CalendarClock,
  CornerDownLeft,
  UserCheck,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { useHMS, normalizeDoctorRecord } from '../context/HMSContext.jsx';
import { superAdminSearchService } from '../../../services/superAdminSearchService.js';
import { normalizePatientRecord } from '../../../services/superAdminPatientService.js';
import { formatPersonName, formatDoctorDisplayName } from '../../../utils/format.jsx';
import { DoctorAvatar } from '../../../components/doctors/DoctorAvatar.jsx';
import { resolveDoctorProfileImage } from '../utils/doctorFormValidation.js';

const MAX_PER_GROUP = 5;

// Case-insensitive text and digit match for fallback search
const matchesQuery = (q, fields) => {
  const queryStr = q.toLowerCase();
  const qDigits = q.replace(/\D/g, '');
  return fields.some((f) => {
    if (f === undefined || f === null || f === '') return false;
    const s = String(f);
    if (s.toLowerCase().includes(queryStr)) return true;
    return qDigits.length >= 3 && s.replace(/\D/g, '').includes(qDigits);
  });
};

export const GlobalSearch = () => {
  const {
    activeModule,
    patients,
    doctors,
    pharmacists,
    appointments,
    setActiveModule,
    setSelectedPatientForDetail,
    setSelectedDoctorForDetail,
    setSelectedPharmacistForDetail,
    // The admin portal passes its own search; the Super Admin portal uses the default.
    searchService = superAdminSearchService,
    searchLabel = 'GET /superadmin/search',
    placeholder = 'Search users, patients, doctors, appointments...',
  } = useHMS();

  // Completely independent search query state for Global Search
  const [searchQuery, setSearchQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadingLive, setLoadingLive] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [liveResults, setLiveResults] = useState(null);

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const latestSearchRequestIdRef = useRef(0);

  // Clear Global Search whenever activeModule changes (switching modules)
  useEffect(() => {
    latestSearchRequestIdRef.current++;
    setSearchQuery('');
    setOpen(false);
    setLiveResults(null);
    setLoadingLive(false);
    setSearchError(null);
  }, [activeModule]);

  const query = searchQuery.trim();

  // Debounced server-side search across Users, Patients, Doctors, Pharmacists, and Appointments (GET /superadmin/search)
  useEffect(() => {
    if (!query) {
      latestSearchRequestIdRef.current++;
      setLiveResults(null);
      setLoadingLive(false);
      setSearchError(null);
      setOpen(false);
      return;
    }

    const reqId = ++latestSearchRequestIdRef.current;
    setLoadingLive(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const res = await searchService.search({
          search: query,
          page: 1,
          pageSize: MAX_PER_GROUP,
        });
        if (reqId !== latestSearchRequestIdRef.current) return;
        setLiveResults(res);
      } catch (err) {
        if (reqId !== latestSearchRequestIdRef.current) return;
        setSearchError(err?.response?.data?.message || err?.message || `${searchLabel} route returned error.`);
        setLiveResults(null);
      } finally {
        if (reqId === latestSearchRequestIdRef.current) {
          setLoadingLive(false);
        }
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query, searchService, searchLabel]);

  // Transform live server-side search results into categorized display groups
  const groups = useMemo(() => {
    if (!query) return [];

    // If live API returned data:
    if (liveResults) {
      const filteredUsers = (liveResults.users?.data || []).filter((u) =>
        matchesQuery(query, [u.FullName, u.fullName, u.Username, u.username, u.Email, u.email, u.RoleName, u.roleName])
      );
      const filteredPatients = (liveResults.patients?.data || []).filter((p) =>
        matchesQuery(query, [p.FullName, p.fullName, p.FirstName, p.LastName, p.PatientMRN, p.mrn, p.Phone, p.phone, p.Email, p.email, p.Username, p.username])
      );
      const filteredDoctors = (liveResults.doctors?.data || []).filter((d) =>
        matchesQuery(query, [d.DoctorName, d.name, d.FirstName, d.LastName, d.RegistrationNumber, d.doctorCode, d.Specialization, d.specialty, d.Phone, d.phone, d.Email, d.email, d.Username, d.username])
      );
      const filteredPharmacists = (liveResults.pharmacists?.data || []).filter((phm) =>
        matchesQuery(query, [phm.FirstName, phm.LastName, phm.Username, phm.username, phm.Email, phm.email, phm.Phone, phm.phone])
      );
      const filteredAppointments = (liveResults.appointments?.data || []).filter((a) =>
        matchesQuery(query, [a.PatientName, a.patientName, a.DoctorName, a.doctorName, a.TokenNumber, a.tokenNumber, a.AppointmentNumber, a.appointmentNumber, a.Reason, a.reason, a.Status, a.status, a.DepartmentName, a.department])
      );

      const all = [
        {
          key: 'users',
          label: 'Users & Staff Accounts',
          moduleKey: 'users',
          Icon: UserCheck,
          total: filteredUsers.length,
          items: filteredUsers.map((u) => ({
            id: `usr-${u.UserId || u.userId || u.id}`,
            title: (u.FullName || u.fullName) ? formatPersonName(u.FullName || u.fullName) : (u.Username || u.username || 'System User'),
            subtitle: [
              u.Username ? `@${u.Username}` : null,
              u.RoleName || u.roleName,
              u.Email || u.email,
            ]
              .filter(Boolean)
              .join(' · '),
            onSelect: () => setActiveModule('users'),
          })),
        },
        {
          key: 'patients',
          label: 'Patients',
          moduleKey: 'patients',
          Icon: Users,
          total: filteredPatients.length,
          items: filteredPatients.map((p) => {
            const normP = normalizePatientRecord(p);
            return {
              id: `pat-${normP.id || normP.PatientId}`,
              title: formatPersonName(normP.name || normP.fullName || 'Patient'),
              subtitle: [
                normP.mrn,
                normP.phone,
                normP.bloodGroup,
                normP.gender,
              ]
                .filter(Boolean)
                .join(' · '),
              onSelect: () => setSelectedPatientForDetail(normP),
            };
          }),
        },
        {
          key: 'doctors',
          label: 'Doctors',
          moduleKey: 'doctors',
          Icon: Stethoscope,
          total: filteredDoctors.length,
          items: filteredDoctors.map((d) => {
            const normD = normalizeDoctorRecord(d);
            return {
              id: `doc-${normD.id || normD.DoctorId}`,
              title: formatDoctorDisplayName(normD.name || 'Physician'),
              subtitle: [
                normD.doctorCode,
                normD.specialty,
                normD.phone,
              ]
                .filter(Boolean)
                .join(' · '),
              avatar: normD.profilePictureUrl || resolveDoctorProfileImage(d),
              onSelect: () => setSelectedDoctorForDetail(normD),
            };
          }),
        },
        {
          key: 'pharmacists',
          label: 'Pharmacists',
          moduleKey: 'pharmacy',
          Icon: Pill,
          total: filteredPharmacists.length,
          items: filteredPharmacists.map((phm) => ({
            id: `phm-${phm.PharmacistId || phm.pharmacistId || phm.id}`,
            title:
              formatPersonName(`${phm.FirstName || ''} ${phm.LastName || ''}`.trim()) ||
              phm.Username ||
              phm.username ||
              'Pharmacist',
            subtitle: [
              phm.Username ? `@${phm.Username}` : null,
              phm.Email || phm.email,
              phm.Phone || phm.phone,
            ]
              .filter(Boolean)
              .join(' · '),
            onSelect: () => setSelectedPharmacistForDetail(phm),
          })),
        },
        {
          key: 'appointments',
          label: 'Appointments',
          moduleKey: 'appointments',
          Icon: CalendarClock,
          total: filteredAppointments.length,
          items: filteredAppointments.map((a) => ({
            id: `apt-${a.AppointmentId || a.appointmentId || a.id}`,
            title: `${formatPersonName(a.PatientName || 'Patient')} → ${formatDoctorDisplayName(a.DoctorName || 'Doctor')}`,
            subtitle: [
              a.TokenNumber ? `Token #${a.TokenNumber}` : (a.AppointmentId ? `ID #${a.AppointmentId}` : null),
              a.Status || a.status,
              a.Reason || a.reason,
            ]
              .filter(Boolean)
              .join(' · '),
            onSelect: () => setActiveModule('appointments'),
          })),
        },
      ];

      const nonEmpty = all.filter((g) => g.items.length > 0);
      if (nonEmpty.length > 0) return nonEmpty;
    }

    // Client-side fallback if live search endpoint returns 404 or no items
    const localPatients = (patients || []).filter((p) =>
      matchesQuery(query, [p.name, p.FullName, p.mrn, p.phone, p.email, p.relative?.name, p.department])
    );
    const localDoctors = (doctors || []).filter((d) =>
      matchesQuery(query, [d.name, d.specialty, d.qualification, d.phone, d.doctorCode])
    );
    const localPharmacists = (pharmacists || []).filter((phm) =>
      matchesQuery(query, [
        phm.FirstName,
        phm.LastName,
        phm.Username,
        phm.Email,
        phm.Phone,
      ])
    );
    const localAppointments = (appointments || []).filter((a) =>
      matchesQuery(query, [a.patientName, a.doctorName, a.tokenNumber, a.reason, a.status])
    );

    const fallback = [
      {
        key: 'patients',
        label: 'Patients',
        moduleKey: 'patients',
        Icon: Users,
        total: localPatients.length,
        items: localPatients.slice(0, MAX_PER_GROUP).map((p) => ({
          id: `pat-${p.id}`,
          title: formatPersonName(p.name || p.FullName),
          subtitle: [p.mrn, p.phone, p.status].filter(Boolean).join(' · '),
          onSelect: () => setSelectedPatientForDetail(p),
        })),
      },
      {
        key: 'doctors',
        label: 'Doctors',
        moduleKey: 'doctors',
        Icon: Stethoscope,
        total: localDoctors.length,
        items: localDoctors.slice(0, MAX_PER_GROUP).map((d) => ({
          id: `doc-${d.id}`,
          title: formatDoctorDisplayName(d.name),
          subtitle: [d.doctorCode, d.specialty, d.phone].filter(Boolean).join(' · '),
          avatar: d.profilePictureUrl || resolveDoctorProfileImage(d),
          onSelect: () => setSelectedDoctorForDetail(d),
        })),
      },
      {
        key: 'pharmacists',
        label: 'Pharmacists',
        moduleKey: 'pharmacy',
        Icon: Pill,
        total: localPharmacists.length,
        items: localPharmacists.slice(0, MAX_PER_GROUP).map((phm) => ({
          id: `phm-${phm.PharmacistId || phm.id}`,
          title: formatPersonName(`${phm.FirstName || ''} ${phm.LastName || ''}`.trim()) || phm.Username || 'Pharmacist',
          subtitle: [phm.Username ? `@${phm.Username}` : null, phm.Email, phm.Phone].filter(Boolean).join(' · '),
          onSelect: () => setSelectedPharmacistForDetail(phm),
        })),
      },
      {
        key: 'appointments',
        label: 'Appointments',
        moduleKey: 'appointments',
        Icon: CalendarClock,
        total: localAppointments.length,
        items: localAppointments.slice(0, MAX_PER_GROUP).map((a) => ({
          id: `apt-${a.id}`,
          title: `${formatPersonName(a.patientName || 'Patient')} → ${formatDoctorDisplayName(a.doctorName || 'Doctor')}`,
          subtitle: [a.tokenNumber && `Token #${a.tokenNumber}`, a.department, a.status].filter(Boolean).join(' · '),
          onSelect: () => setActiveModule('appointments'),
        })),
      },
    ];

    return fallback.filter((g) => g.items.length > 0);
  }, [
    query,
    liveResults,
    patients,
    doctors,
    pharmacists,
    appointments,
    setActiveModule,
    setSelectedPatientForDetail,
    setSelectedDoctorForDetail,
    setSelectedPharmacistForDetail,
  ]);

  const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  useEffect(() => setActiveIndex(0), [query]);

  // Close on outside click
  useEffect(() => {
    const onMouseDown = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  // Ctrl/Cmd + K focuses the search
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectItem = (item) => {
    if (!item) return;
    item.onSelect();
    setSearchQuery('');
    setOpen(false);
    inputRef.current?.blur();
  };

  const viewAll = (moduleKey) => {
    setSearchQuery('');
    setOpen(false);
    setActiveModule(moduleKey);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!flatItems.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (i + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      selectItem(flatItems[activeIndex]);
    }
  };

  let runningIndex = -1;

  return (
    <div ref={wrapperRef} className="relative flex-1 min-w-0 max-w-md">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open && Boolean(query)}
        aria-controls="global-search-results"
        aria-autocomplete="list"
        value={searchQuery}
        onChange={(e) => {
          setSearchQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full pl-9 pr-12 sm:pr-16 py-1.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 transition-all truncate"
      />
      {loadingLive ? (
        <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-teal-600 animate-spin pointer-events-none" />
      ) : searchQuery ? (
        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : (
        <kbd className="hidden md:inline absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400 border border-slate-200 rounded px-1 bg-white pointer-events-none">
          Ctrl K
        </kbd>
      )}

      {open && query && (
        <div
          id="global-search-results"
          role="listbox"
          className="absolute left-0 w-[calc(100vw-2rem)] sm:w-[460px] max-w-sm sm:max-w-md mt-2 max-h-[70vh] overflow-y-auto bg-white rounded-xl shadow-xl border border-slate-200 z-50 py-1.5"
        >
          <div className="px-3 py-1 border-b border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-mono">
            <span>{searchLabel}</span>
            {loadingLive && <span className="text-teal-600 font-semibold">Searching live registry...</span>}
            {searchError && <span className="text-amber-600 font-medium">Local Fallback</span>}
          </div>

          {loadingLive && !liveResults && groups.length === 0 ? (
            <div className="px-4 py-8 text-center space-y-2">
              <RefreshCw className="w-6 h-6 text-teal-600 animate-spin mx-auto" />
              <p className="text-xs text-slate-600 font-semibold">Searching Across Hospital Database...</p>
              <p className="text-[11px] text-slate-400 font-mono">Users · Patients · Doctors · Pharmacists · Appointments</p>
            </div>
          ) : groups.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-xs font-semibold text-slate-700">No results found for "{query}"</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Try a patient name, MRN, doctor code, phone, or token number.</p>
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.key} className="py-1">
                <div className="flex items-center justify-between px-3 py-1">
                  <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <g.Icon className="w-3 h-3 text-teal-600" />
                    {g.label}
                    <span className="font-mono text-slate-400">({g.total})</span>
                  </span>
                  {g.total > MAX_PER_GROUP && (
                    <button
                      type="button"
                      onClick={() => viewAll(g.moduleKey)}
                      className="text-[10px] font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      View all ({g.total})
                    </button>
                  )}
                </div>
                {g.items.map((item) => {
                  runningIndex += 1;
                  const index = runningIndex;
                  const active = index === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectItem(item)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left transition-colors cursor-pointer ${
                        active ? 'bg-teal-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.avatar && (
                          <DoctorAvatar
                            src={item.avatar}
                            alt={item.title}
                            fallbackType="icon"
                            className="w-7 h-7 rounded-md bg-teal-50 text-teal-700 border border-teal-200"
                            iconClassName="w-3.5 h-3.5"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">{item.title}</div>
                          {item.subtitle && <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>}
                        </div>
                      </div>
                      {active && <CornerDownLeft className="w-3.5 h-3.5 text-teal-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default GlobalSearch;
