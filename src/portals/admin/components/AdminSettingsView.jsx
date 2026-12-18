import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  User,
  Briefcase,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  KeyRound,
  Phone,
  Mail,
  Building2,
} from 'lucide-react';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { getUserDisplayName, formatRoleLabel, getUserEmail, getUserInitials } from '../../../utils/format.jsx';
import { useAdmin } from '../context/AdminContext';
import adminService from '../services/adminService';
import { extractApiError } from '../../superadmin/context/HMSContext.jsx';
import { PhoneInput } from '../../superadmin/components/PhoneInput.jsx';
import { fieldCls, labelCls, Req, digits10 } from './AdminPatientsView';
import { EMAIL_REGEX } from '../../../utils/patientValidation';

const EMPTY_FORM = { firstName: '', lastName: '', phone: '', email: '', designation: '', department: '' };

// GET /admin-profile sends PascalCase columns (FirstName, Phone...)
const toForm = (p) => ({
  firstName: p?.FirstName ?? p?.firstName ?? '',
  lastName: p?.LastName ?? p?.lastName ?? '',
  phone: digits10(p?.Phone ?? p?.phone),
  email: p?.Email ?? p?.email ?? '',
  designation: p?.Designation ?? p?.designation ?? '',
  department: p?.Department ?? p?.department ?? '',
});

// Empty optional fields go as null: the API rejects "" with 422
const orNull = (v) => (v.trim() ? v.trim() : null);

const InfoTile = ({ label, children }) => (
  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
    <span className="text-slate-400 text-[11px] uppercase font-bold tracking-wider">{label}</span>
    <div className="font-semibold text-slate-800 break-all">{children}</div>
  </div>
);

export const AdminSettingsView = () => {
  const { user, logout } = useAuth();
  const { showToast, logAudit } = useAdmin();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null); // saved profile from the server; null = not created yet
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await adminService.getMyProfile();
      setProfile(data);
      setForm(toForm(data));
    } catch (err) {
      setLoadError(extractApiError(err, 'Could not load your profile.').message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (fieldErrors[key]) setFieldErrors((fe) => ({ ...fe, [key]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.firstName.trim()) errs.firstName = 'First name is required';
    if (!form.phone) errs.phone = 'Phone number is required';
    else if (form.phone.length !== 10) errs.phone = 'Enter a valid 10-digit mobile number';
    const trimmedEmail = form.email.trim();
    if (!trimmedEmail) errs.email = 'Email address is required.';
    else if (!EMAIL_REGEX.test(trimmedEmail)) errs.email = 'Please enter a valid email address.';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    setFieldErrors(errs);
    setSaveError('');
    if (Object.keys(errs).length) return;

    const payload = {
      firstName: form.firstName.trim(),
      lastName: orNull(form.lastName),
      phone: form.phone,
      email: form.email.trim(),
      designation: orNull(form.designation),
      department: orNull(form.department),
    };

    setSaving(true);
    try {
      if (profile) {
        await adminService.updateMyProfile(payload);
      } else {
        try {
          await adminService.createMyProfile(payload);
        } catch (err) {
          // 409 "Admin profile already exists.": save it as an update instead
          if (err.response?.status !== 409) throw err;
          await adminService.updateMyProfile(payload);
        }
      }
      const created = !profile;
      showToast(created ? 'Profile Created' : 'Profile Updated', 'Your admin profile was saved.');
      logAudit('Settings', created ? 'Admin Profile Created' : 'Admin Profile Updated', `Saved profile of ${payload.firstName}.`);
      await loadProfile();
    } catch (err) {
      const parsed = extractApiError(err, 'Could not save your profile.');
      setSaveError(parsed.message);
      setFieldErrors(parsed.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const profileName = profile ? `${toForm(profile).firstName} ${toForm(profile).lastName}`.trim() : '';
  const displayName = profileName || getUserDisplayName(user);
  const displayRole = formatRoleLabel(user?.role || 'admin');
  const loginEmail = getUserEmail(user);
  const saved = toForm(profile);

  return (
    <div className="space-y-6 max-w-4xl">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">My Profile & Settings</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Your admin profile, account details, access permissions and session.
          </p>
        </div>
        <button
          onClick={loadProfile}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-700 bg-white border border-teal-300 hover:bg-teal-50 rounded-lg transition-colors shadow-2xs self-start sm:self-auto cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Profile summary */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 px-6 py-5 bg-slate-900 text-white">
          <div className="w-14 h-14 rounded-2xl bg-teal-600 flex items-center justify-center font-bold text-lg shrink-0">
            {getUserInitials(displayName)}
          </div>
          <div className="space-y-1 min-w-0">
            <h2 className="text-base font-bold leading-tight capitalize">{displayName}</h2>
            <p className="text-xs text-slate-300">
              {[saved.designation, saved.department].filter(Boolean).join(' · ') || 'Designation and department not set'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-[11px] font-semibold text-teal-200 bg-teal-900/60 px-2 py-0.5 rounded border border-teal-700">
                {displayRole}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">@{user?.username || displayName}</span>
              {!loading && !loadError && (
                profile ? (
                  <span className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Profile complete
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-amber-300 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Profile not created
                  </span>
                )
              )}
            </div>
          </div>
        </div>

        {profile && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 px-6 py-4 text-xs text-slate-700 border-b border-slate-100">
            <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-400" /><span className="font-mono">{saved.phone || '—'}</span></div>
            <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-400" /><span className="truncate">{saved.email || '—'}</span></div>
            <div className="flex items-center gap-2"><Briefcase className="w-3.5 h-3.5 text-slate-400" /><span>{saved.designation || '—'}</span></div>
            <div className="flex items-center gap-2"><Building2 className="w-3.5 h-3.5 text-slate-400" /><span>{saved.department || '—'}</span></div>
          </div>
        )}

        {/* Profile form: POST the first time, PUT after that */}
        {loading ? (
          <div className="p-10 text-center">
            <RefreshCw className="w-6 h-6 text-teal-600 animate-spin mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">Loading your profile...</p>
          </div>
        ) : loadError ? (
          <div className="m-6 p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              onClick={loadProfile}
              className="px-2.5 py-1 text-xs font-semibold text-rose-800 bg-rose-100 hover:bg-rose-200 rounded border border-rose-300 transition-colors cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="p-6 space-y-6">
            {!profile && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>You haven't created your admin profile yet. Fill in the details below and click <strong>Create Profile</strong>.</span>
              </div>
            )}

            {saveError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}

            {/* Section 1: Personal Details */}
            <div>
              <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
                <User className="w-4 h-4 text-teal-700" />
                <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">1. Personal Details</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelCls}>First Name <Req /></label>
                  <input type="text" maxLength={100} value={form.firstName} onChange={set('firstName')} placeholder="e.g. Asha" className={fieldCls(fieldErrors.firstName)} />
                  {fieldErrors.firstName && <p className="text-[11px] text-rose-500 mt-1">{fieldErrors.firstName}</p>}
                </div>
                <div>
                  <label className={labelCls}>Last Name</label>
                  <input type="text" maxLength={100} value={form.lastName} onChange={set('lastName')} placeholder="e.g. Rao" className={fieldCls(fieldErrors.lastName)} />
                  {fieldErrors.lastName && <p className="text-[11px] text-rose-500 mt-1">{fieldErrors.lastName}</p>}
                </div>
                <div>
                  <label className={labelCls}>Phone Number (+91) <Req /></label>
                  <PhoneInput
                    name="phone"
                    value={form.phone}
                    onChange={(d) => {
                      setForm((f) => ({ ...f, phone: d }));
                      if (fieldErrors.phone) setFieldErrors((fe) => ({ ...fe, phone: '' }));
                    }}
                    error={fieldErrors.phone}
                  />
                  {fieldErrors.phone && <p className="text-[11px] text-rose-500 mt-1">{fieldErrors.phone}</p>}
                </div>
                <div>
                  <label className={labelCls}>Email Address <Req /></label>
                  <input type="email" required maxLength={150} value={form.email} onChange={set('email')} placeholder="name@caresphere.com" className={fieldCls(fieldErrors.email)} />
                  {fieldErrors.email && <p className="text-[11px] text-rose-500 mt-1">{fieldErrors.email}</p>}
                </div>
              </div>
            </div>

            {/* Section 2: Work Details */}
            <div className="p-4 bg-teal-50/50 rounded-xl border border-teal-100">
              <div className="flex items-center gap-2 pb-2 mb-3 border-b border-teal-200/60">
                <Briefcase className="w-4 h-4 text-teal-700" />
                <span className="text-xs font-bold text-teal-900 uppercase tracking-wider">2. Work Details</span>
                <span className="text-[10px] text-teal-700 bg-teal-100 px-2 py-0.5 rounded-full font-medium ml-auto">Optional</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">Designation</label>
                  <input type="text" maxLength={100} value={form.designation} onChange={set('designation')} placeholder="e.g. Hospital Administrator" className={fieldCls(fieldErrors.designation, 'bg-white')} />
                  {fieldErrors.designation && <p className="text-[11px] text-rose-500 mt-1">{fieldErrors.designation}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">Department</label>
                  <input type="text" maxLength={100} value={form.department} onChange={set('department')} placeholder="e.g. OPD" className={fieldCls(fieldErrors.department, 'bg-white')} />
                  {fieldErrors.department && <p className="text-[11px] text-rose-500 mt-1">{fieldErrors.department}</p>}
                </div>
              </div>
              <p className="text-[10px] text-slate-500 mt-2">Left empty, the hospital's default designation and department are used.</p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setForm(toForm(profile));
                  setFieldErrors({});
                  setSaveError('');
                }}
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                {profile ? 'Discard Changes' : 'Clear'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {saving ? 'Saving...' : profile ? 'Save Changes' : 'Create Profile'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Login account (from the login response) */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-teal-700" />
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Login Account</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <InfoTile label="Username"><span className="font-mono">{user?.username || '—'}</span></InfoTile>
          <InfoTile label="Login Email">{loginEmail || <span className="text-slate-400 italic font-normal">Not configured</span>}</InfoTile>
          <InfoTile label="Assigned Role">{user?.roleName || displayRole}</InfoTile>
          <InfoTile label="Session Security">
            <span className="text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Bearer Token Verified</span>
            </span>
          </InfoTile>
        </div>
      </div>

      {/* Role Security & RBAC Policy Information */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-teal-700" />
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Role Restrictions & Access Control Policy
          </h3>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          As an authenticated <strong>Hospital Admin</strong>, your account possesses administrative access to operational and clinical modules including Patient Management, Doctor Rostering, Pharmacists Directory, Appointments & OPD, Billing, Pharmacy, and Diagnostics.
        </p>

        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>Role Isolation Enforced</span>
          </div>
          <p className="text-[11px] leading-relaxed text-amber-800">
            This account does not have Super Admin privileges (such as system-wide RBAC policy remapping or superadmin console access). Role switching is prohibited, and unauthorized paths are guarded.
          </p>
        </div>
      </div>

      {/* Logout Action */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-slate-900">Terminate Active Session</h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Clear your authentication token from this browser and return to login.
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-rose-600" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
};

export default AdminSettingsView;
