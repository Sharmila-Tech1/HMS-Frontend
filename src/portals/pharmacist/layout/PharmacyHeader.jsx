import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Menu, Search, Bell, HelpCircle, ChevronDown, LogOut, User, Settings, Pill, FileText, Edit3, Save, AlertCircle } from 'lucide-react';
import { usePharmacyStore } from '../store/pharmacyStore';
import { useClickOutside } from '../hooks/useClickOutside';
import { timeAgo } from '../utils/date';
import { StatusBadge, Button } from '../components/PharmacyUI';
import { Modal } from '../components/Overlay';
import { useToast } from '../components/Toast';
import { useLiveNotifications } from '../utils/notifications';
import { pharmacyService } from '../services/pharmacyService';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { getUserDisplayName, getUserEmail, getUserInitials } from '../../../utils/format.jsx';
import { cn } from '../../../utils/cn';

const ProfileRow = ({ label, children }) => (
  <div>
    <div className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold mb-0.5">{label}</div>
    <div className="text-slate-800 font-medium">{children}</div>
  </div>
);

export const PharmacyHeader = ({ onOpenMenu }) => {
  // The page title is shown on each page itself, not in the header (it read like a label for the global search).
  // Inventory has its own (server) search under the page title, so the header search is hidden there.
  const hideSearch = useLocation().pathname.startsWith('/portal/pharmacist/inventory');
  const navigate = useNavigate();
  const markAllNotificationsRead = usePharmacyStore((s) => s.markAllNotificationsRead);
  const markNotificationRead = usePharmacyStore((s) => s.markNotificationRead);
  const toast = useToast();
  const { user, logout } = useAuth();
  // Real profile (name, phone, shift) from the backend, loaded once when the portal opens.
  const p = usePharmacyStore((s) => s.profile);
  const profileStatus = usePharmacyStore((s) => s.profileStatus);
  const loadProfile = usePharmacyStore((s) => s.loadProfile);
  const updateProfile = usePharmacyStore((s) => s.updateProfile);
  const clearProfile = usePharmacyStore((s) => s.clearProfile);
  useEffect(() => { loadProfile(); }, [loadProfile]);
  const displayName = (p && `${p.firstName} ${p.lastName}`.trim()) || getUserDisplayName(user);
  const email = getUserEmail(user);
  const username = user?.username || user?.Username || '';

  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Edit profile state
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editForm, setEditForm] = useState({ firstName: '', lastName: '', phone: '', email: '' });
  const [editErrors, setEditErrors] = useState({});
  const [editGeneralError, setEditGeneralError] = useState('');

  useEffect(() => {
    if (settingsOpen && p) {
      setEditForm({
        firstName: p.firstName || '',
        lastName: p.lastName || '',
        phone: p.phone || '',
        email: p.email || email || '',
      });
      setEditErrors({});
      setEditGeneralError('');
      setIsEditing(false);
    }
  }, [settingsOpen, p, email]);

  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    setEditErrors({});
    setEditGeneralError('');

    const newErrors = {};
    if (!editForm.firstName.trim()) newErrors.firstName = 'First name is required (max 75 chars)';
    if (!editForm.phone.trim()) newErrors.phone = 'Phone number is required';
    if (!editForm.email.trim()) newErrors.email = 'Email address is required';

    if (Object.keys(newErrors).length > 0) {
      setEditErrors(newErrors);
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim() || '',
        phone: editForm.phone.trim(),
        email: editForm.email.trim(),
      });
      toast('Profile updated successfully.', 'success');
      setIsEditing(false);
    } catch (err) {
      const data = err?.response?.data;
      if (data?.errors && Array.isArray(data.errors)) {
        const fieldMap = {};
        data.errors.forEach((e) => {
          if (e.field) fieldMap[e.field] = e.message;
        });
        setEditErrors(fieldMap);
      }
      setEditGeneralError(data?.message || err?.message || 'Failed to update pharmacist profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const inputRef = useRef(null);
  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  useClickOutside(searchRef, () => setQuery(''), query.length > 0);
  useClickOutside(notifRef, () => setNotifOpen(false), notifOpen);
  useClickOutside(profileRef, () => setProfileOpen(false), profileOpen);

  // Medicines and prescriptions come from their APIs (debounced; only the latest answer is used).
  const [medHits, setMedHits] = useState({ q: '', rows: [], rx: [], loading: false });
  useEffect(() => {
    const q = query.trim();
    if (!q) { setMedHits({ q: '', rows: [], rx: [], loading: false }); return undefined; }
    setMedHits((h) => ({ ...h, loading: true }));
    let stale = false;
    const t = setTimeout(() => {
      Promise.all([
        pharmacyService.inventory.medicines({ search: q, pageNumber: 1, pageSize: 4 })
          .then(({ rows }) => rows.map((r) => ({ id: r.id, name: r.medicine_name }))).catch(() => []),
        pharmacyService.prescriptions.list({ search: q, pageNumber: 1, pageSize: 4 })
          .then(({ rows }) => rows.slice(0, 4)).catch(() => []),
      ]).then(([rows, rx]) => { if (!stale) setMedHits({ q, rows, rx, loading: false }); });
    }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [query]);
  const results = useMemo(() => {
    if (!query.trim()) return { medicines: [], prescriptions: [] };
    return { medicines: medHits.rows, prescriptions: medHits.rx };
  }, [query, medHits.rows, medHits.rx]);

  // Results in on-screen order, for arrow-key navigation.
  const flatResults = useMemo(() => [
    ...results.medicines.map((m) => ({ key: m.id, to: '/portal/pharmacist/inventory', state: { focusId: m.id } })),
    ...results.prescriptions.map((p) => ({ key: `rx-${p.key}`, to: '/portal/pharmacist/prescriptions', state: { focusId: p.key } })),
  ], [results]);
  const go = (r) => { navigate(r.to, { state: r.state }); setQuery(''); inputRef.current?.blur(); };
  const onSearchKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx((i) => Math.min(i + 1, flatResults.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && flatResults[activeIdx]) go(flatResults[activeIdx]);
    else if (e.key === 'Escape') { setQuery(''); inputRef.current?.blur(); }
  };

  // Ctrl+K / Cmd+K (or "/" outside a text field) jumps to search from anywhere in the portal.
  useEffect(() => {
    const onKey = (e) => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable;
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) {
        e.preventDefault();
        // No header search on Inventory: jump to the page's own search box instead.
        (inputRef.current || document.querySelector('main input[type="text"]'))?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const notifications = useLiveNotifications();
  const unreadCount = notifications.filter((n) => !n.read).length;

  const signOut = () => { setProfileOpen(false); clearProfile(); logout(); navigate('/login', { replace: true }); };
  // The server rejected the saved login (expired or invalid token): sign out and log in again.
  useEffect(() => {
    if (profileStatus !== 'expired') return;
    clearProfile(); logout(); navigate('/login', { replace: true });
  }, [profileStatus, clearProfile, logout, navigate]);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="flex items-center gap-3 px-4 sm:px-6 h-16">
        <button onClick={onOpenMenu} aria-label="Open menu" className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 shrink-0">
          <Menu className="w-5 h-5" />
        </button>

        {hideSearch ? <div className="flex-1" aria-hidden="true" /> : (
          <div ref={searchRef} className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setActiveIdx(0); }}
              onKeyDown={onSearchKey}
              placeholder="Search medicines, prescriptions..."
              aria-label="Global pharmacy search"
              className="w-full pl-9 pr-14 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:bg-white transition-colors"
            />
            <kbd className="hidden sm:block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 border border-slate-200 rounded bg-white pointer-events-none">Ctrl K</kbd>
            {query.trim() && (
              <div className="pp-menu-in absolute mt-2 left-0 right-0 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden max-h-80 overflow-y-auto">
                {results.medicines.length === 0 && results.prescriptions.length === 0 && <div className="px-4 py-4 text-sm text-slate-400">{medHits.loading ? 'Searching…' : 'No matches found.'}</div>}
                {results.medicines.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">Medicines</div>
                    {results.medicines.map((m, i) => (
                      <button key={m.id} onClick={() => go(flatResults[i])} onMouseEnter={() => setActiveIdx(i)} className={cn('w-full flex items-center gap-2.5 px-4 py-2 text-sm text-left hover:bg-slate-50', activeIdx === i && 'bg-slate-50')}>
                        <Pill className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span className="text-slate-700">{m.name}</span>
                      </button>
                    ))}
                  </div>
                )}
                {results.prescriptions.length > 0 && (
                  <div className="py-1.5 border-t border-slate-100">
                    <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">Prescriptions</div>
                    {results.prescriptions.map((p, j) => {
                      const i = results.medicines.length + j;
                      return (
                        <button key={p.key} onClick={() => go(flatResults[i])} onMouseEnter={() => setActiveIdx(i)} className={cn('w-full flex items-center gap-2.5 px-4 py-2 text-sm text-left hover:bg-slate-50', activeIdx === i && 'bg-slate-50')}>
                          <FileText className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                          <span className="text-slate-700">{p.id} — {p.patientName}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <Link to="/portal/pharmacist/help" aria-label="Help and support" className="w-9 h-9 rounded-lg items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-teal-700 hidden sm:flex shrink-0">
          <HelpCircle className="w-[18px] h-[18px]" />
        </Link>

        <div ref={notifRef} className="relative shrink-0">
          <button onClick={() => setNotifOpen((v) => !v)} aria-label="Notifications" className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-teal-700">
            <Bell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && <span className="absolute top-1 right-1 min-w-4 h-4 px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">{unreadCount > 9 ? '9+' : unreadCount}</span>}
          </button>
          {notifOpen && (
            <div className="pp-menu-in absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                <span className="text-sm font-bold text-slate-800">Notifications</span>
                <button onClick={() => markAllNotificationsRead(notifications.map((n) => n.key))} disabled={unreadCount === 0} className="text-xs font-medium text-teal-700 hover:underline disabled:opacity-40 disabled:no-underline">Mark all read</button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 && <p className="px-4 py-6 text-center text-xs text-slate-400">You're all caught up.</p>}
                {notifications.slice(0, 6).map((n) => (
                  <button key={n.key} onClick={() => { markNotificationRead(n.key); setNotifOpen(false); if (n.to) navigate(n.to); }} className={cn('w-full text-left px-4 py-3 flex gap-2.5 hover:bg-slate-50', !n.read && 'bg-teal-50/40')}>
                    <span className={cn('w-1.5 h-1.5 rounded-full mt-1.5 shrink-0', !n.read ? 'bg-teal-500' : 'bg-transparent')} />
                    <div>
                      <p className="text-xs text-slate-700 leading-snug">{n.message}</p>
                      {n.timestamp && <p className="text-[10px] text-slate-400 mt-1">{timeAgo(n.timestamp)}</p>}
                    </div>
                  </button>
                ))}
              </div>
              <Link to="/portal/pharmacist/notifications" onClick={() => setNotifOpen(false)} className="block text-center text-xs font-semibold text-teal-700 py-2.5 border-t border-slate-100 hover:bg-slate-50">View all notifications</Link>
            </div>
          )}
        </div>

        <div ref={profileRef} className="relative pl-2 shrink-0 border-l border-slate-200 ml-1">
          <button onClick={() => setProfileOpen((v) => !v)} className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-lg hover:bg-slate-100">
            <span className="w-8 h-8 rounded-full bg-teal-800 text-white text-xs font-bold flex items-center justify-center shrink-0">{getUserInitials(displayName)}</span>
            <span className="hidden md:block text-left">
              <div className="text-xs font-bold text-slate-800 leading-tight max-w-[140px] truncate">{displayName}</div>
              <div className="text-[10px] text-slate-500 leading-tight">Pharmacist · Main Pharmacy</div>
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
          </button>
          {profileOpen && (
            <div className="pp-menu-in absolute right-0 mt-2 w-56 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden py-1.5">
              <div className="px-4 py-2 border-b border-slate-100 mb-1">
                <div className="text-sm font-bold text-slate-800 truncate">{displayName}</div>
                {email && <div className="text-[11px] text-slate-500 truncate">{email}</div>}
                <div className="mt-1.5"><StatusBadge status="Active" /></div>
              </div>
              <button onClick={() => { setProfileOpen(false); setSettingsOpen(true); }} className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
                <Settings className="w-4 h-4" /> My Profile & Settings
              </button>
              <button onClick={() => { setProfileOpen(false); navigate('/'); }} className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
                <User className="w-4 h-4" /> Back to Main Site
              </button>
              <button onClick={signOut} className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50">
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={settingsOpen}
        onClose={() => { if (!isSaving) { setSettingsOpen(false); setIsEditing(false); } }}
        title={isEditing ? 'Edit Profile' : 'My Profile'}
        size="sm"
        footer={
          isEditing ? (
            <>
              <Button variant="ghost" onClick={() => setIsEditing(false)} disabled={isSaving}>
                Cancel
              </Button>
              <Button icon={Save} onClick={handleSaveProfile} loading={isSaving} disabled={isSaving}>
                {isSaving ? 'Saving…' : 'Save Changes'}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" icon={Edit3} onClick={() => setIsEditing(true)}>
                Edit Profile
              </Button>
              <Button onClick={() => setSettingsOpen(false)}>Done</Button>
            </>
          )
        }
      >
        <div className="space-y-4 text-sm">
          {profileStatus === 'loading' && <p className="text-xs text-slate-500" role="status">Loading your profile…</p>}
          {profileStatus === 'missing' && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2" role="status">Your profile hasn't been set up yet. Please ask the SuperAdmin to create it.</p>
          )}
          {profileStatus === 'error' && (
            <div className="flex items-center justify-between gap-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2" role="alert">
              <span>Couldn't load your profile from the server.</span>
              <button onClick={loadProfile} className="font-semibold underline shrink-0">Retry</button>
            </div>
          )}

          {editGeneralError && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800" role="alert">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{editGeneralError}</span>
            </div>
          )}

          {isEditing ? (
            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    First Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={editForm.firstName}
                    onChange={(e) => setEditForm((f) => ({ ...f, firstName: e.target.value }))}
                    className={cn(
                      'w-full px-3 py-1.5 text-xs rounded-lg border bg-white focus:outline-none focus:ring-2',
                      editErrors.firstName ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-300 focus:ring-teal-500/30'
                    )}
                    placeholder="First Name"
                    maxLength={75}
                  />
                  {editErrors.firstName && <p className="text-[10px] text-rose-600 mt-0.5">{editErrors.firstName}</p>}
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={editForm.lastName}
                    onChange={(e) => setEditForm((f) => ({ ...f, lastName: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                    placeholder="Last Name"
                    maxLength={75}
                  />
                  {editErrors.lastName && <p className="text-[10px] text-rose-600 mt-0.5">{editErrors.lastName}</p>}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                  className={cn(
                    'w-full px-3 py-1.5 text-xs rounded-lg border bg-white focus:outline-none focus:ring-2',
                    editErrors.phone ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-300 focus:ring-teal-500/30'
                  )}
                  placeholder="e.g. 9876543210"
                  maxLength={20}
                />
                {editErrors.phone && <p className="text-[10px] text-rose-600 mt-0.5">{editErrors.phone}</p>}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                  className={cn(
                    'w-full px-3 py-1.5 text-xs rounded-lg border bg-white focus:outline-none focus:ring-2',
                    editErrors.email ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-300 focus:ring-teal-500/30'
                  )}
                  placeholder="e.g. pharmacist@lunarhospitals.in"
                  maxLength={150}
                />
                {editErrors.email && <p className="text-[10px] text-rose-600 mt-0.5">{editErrors.email}</p>}
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                <div className="font-semibold text-slate-700">Assigned Shift (Super Admin Managed)</div>
                <div>{p?.shiftStart && p?.shiftEnd ? `${p.shiftStart} – ${p.shiftEnd}` : 'Standard Shift'}</div>
                <div className="text-[10px] text-slate-400">Shift schedules are assigned centrally by Super Administration.</div>
              </div>
            </form>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <ProfileRow label="Name">{displayName}</ProfileRow>
                <ProfileRow label="Pharmacist ID">{p?.pharmacistId ?? p?.PharmacistId ?? '—'}</ProfileRow>
                <ProfileRow label="User ID">{p?.userId ?? p?.UserId ?? '—'}</ProfileRow>
                <ProfileRow label="Username">{username || '—'}</ProfileRow>
                <ProfileRow label="Phone">{p?.phone || '—'}</ProfileRow>
                <ProfileRow label="Shift">{p?.shiftStart && p?.shiftEnd ? `${p.shiftStart} – ${p.shiftEnd}` : '—'}</ProfileRow>
              </div>
              <ProfileRow label="Email"><span className="break-all">{p?.email || email || '—'}</span></ProfileRow>
              <p className="text-xs text-slate-500">
                Shift times are assigned by Super Admin. You can update your name, phone number, and email.
              </p>
              <p className="text-xs text-slate-400">
                Pharmacy data is saved in this browser. Reset restores the original demo inventory, prescriptions and orders.
              </p>
            </>
          )}
        </div>
      </Modal>
    </header>
  );
};
