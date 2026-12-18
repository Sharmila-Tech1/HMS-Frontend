import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Users,
  Search,
  RefreshCw,
  Edit2,
  Trash2,
  Lock,
  Unlock,
  KeyRound,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  AlertCircle,
  ShieldCheck,
  UserCheck,
  UserX,
  Mail,
  User,
  X,
  Download
} from 'lucide-react';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import {
  superAdminUserService,
  extractApiError
} from '../../../services/superAdminUserService';
import { useHMS } from '../context/HMSContext.jsx';
import { Pagination } from './Pagination.jsx';
import { formatPersonName } from '../../../utils/format.jsx';

export const UserManagementView = () => {
  const { user: authUser } = useAuth();
  const { showToast } = useHMS();

  // Primary API state
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter controls
  const [roleFilter, setRoleFilter] = useState('All');
  const [activeFilter, setActiveFilter] = useState('All');
  const [lockFilter, setLockFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Pagination state (10 records per page by default)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [paginationMeta, setPaginationMeta] = useState({
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });

  // Selected user actions & modals state
  const [selectedUserForDetail, setSelectedUserForDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [editModalUser, setEditModalUser] = useState(null);
  const [editForm, setEditForm] = useState({ username: '', email: '' });
  const [editFieldErrors, setEditFieldErrors] = useState({});
  const [submittingEdit, setSubmittingEdit] = useState(false);

  const [passwordModalUser, setPasswordModalUser] = useState(null);
  const [passwordForm, setPasswordForm] = useState({ newPassword: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState({});
  const [submittingPassword, setSubmittingPassword] = useState(false);

  const [statusConfirmUser, setStatusConfirmUser] = useState(null);
  const [submittingStatus, setSubmittingStatus] = useState(false);

  const [lockConfirmUser, setLockConfirmUser] = useState(null);
  const [submittingLock, setSubmittingLock] = useState(false);

  const [deleteConfirmUser, setDeleteConfirmUser] = useState(null);
  const [submittingDelete, setSubmittingDelete] = useState(false);

  // Request ID & mount tracking to prevent stale search responses from updating UI
  const latestRequestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      latestRequestIdRef.current++;
    };
  }, []);

  // Determine current logged-in super admin identity for self-action protection
  const isSelf = useCallback(
    (targetUser) => {
      if (!targetUser || !authUser) return false;
      const targetId = String(targetUser.UserId ?? targetUser.id ?? '');
      const authId = String(authUser.userId ?? authUser.id ?? '');
      const targetUsername = String(targetUser.Username ?? targetUser.username ?? '').toLowerCase().trim();
      const authUsername = String(authUser.username ?? '').toLowerCase().trim();
      const targetEmail = String(targetUser.Email ?? targetUser.email ?? '').toLowerCase().trim();
      const authEmail = String(authUser.email ?? '').toLowerCase().trim();

      if (targetId && authId && targetId === authId) return true;
      if (targetUsername && authUsername && targetUsername === authUsername) return true;
      if (targetEmail && authEmail && targetEmail === authEmail) return true;
      return false;
    },
    [authUser]
  );

  // Fetch users from API with server-side search, filters & pagination (GET /superadmin/users)
  const fetchUsers = useCallback(
    async (
      pageToFetch = currentPage,
      sizeToFetch = pageSize,
      searchToFetch = searchQuery,
      roleToFetch = roleFilter,
      activeToFetch = activeFilter
    ) => {
      const reqId = ++latestRequestIdRef.current;
      setLoading(true);
      setError(null);
      try {
        const response = await superAdminUserService.getUsers({
          page: pageToFetch,
          pageSize: sizeToFetch,
          search: searchToFetch,
          roleName: roleToFetch,
          isActive: activeToFetch,
        });
        if (!isMountedRef.current || reqId !== latestRequestIdRef.current) return;
        setUsers(Array.isArray(response?.users) ? response.users : []);
        if (response?.meta) {
          setPaginationMeta(response.meta);
        }
      } catch (err) {
        if (!isMountedRef.current || reqId !== latestRequestIdRef.current) return;
        const { status, message } = extractApiError(err, 'Failed to fetch users list.');
        setError({ status, message });
        setUsers([]);
        setPaginationMeta({ total: 0, page: 1, pageSize: sizeToFetch, totalPages: 1 });
        if (status !== 401) {
          showToast('User Management Error', message, 'error');
        }
      } finally {
        if (isMountedRef.current && reqId === latestRequestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [currentPage, pageSize, searchQuery, roleFilter, activeFilter, showToast]
  );

  // Debounced server-side search and filter changes
  useEffect(() => {
    const handler = setTimeout(() => {
      fetchUsers(currentPage, pageSize, searchQuery, roleFilter, activeFilter);
    }, 250);
    return () => clearTimeout(handler);
  }, [currentPage, pageSize, searchQuery, roleFilter, activeFilter, fetchUsers]);

  // Lock filter (applied on returned rows if specific filter selected)
  const paginatedUsers = useMemo(() => {
    const list = (Array.isArray(users) ? users : []).filter(Boolean);
    if (lockFilter === 'All') return list;
    return list.filter((u) => {
      const isLocked = Boolean(u?.IsLocked ?? u?.isLocked);
      if (lockFilter === 'Locked') return isLocked;
      if (lockFilter === 'Unlocked') return !isLocked;
      return true;
    });
  }, [users, lockFilter]);

  const totalRecords = paginationMeta?.total ?? (Array.isArray(users) ? users.length : 0);
  const totalPages = Math.max(1, paginationMeta?.totalPages || Math.ceil(totalRecords / pageSize));

  // Automatically adjust current page if total pages decreases (e.g. after deletion)
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const list = (Array.isArray(users) ? users : []).filter(Boolean);
    const total = paginationMeta?.total ?? list.length;
    const active = list.filter((u) => Boolean(u?.IsActive ?? u?.isActive)).length;
    const inactive = Math.max(0, total - active);
    const locked = list.filter((u) => Boolean(u?.IsLocked ?? u?.isLocked)).length;
    return { total, active, inactive, locked };
  }, [paginationMeta?.total, users]);

  // View User Detail
  const handleOpenDetail = async (user) => {
    setSelectedUserForDetail(user);
    setLoadingDetail(true);
    try {
      const fresh = await superAdminUserService.getUserById(user.UserId);
      if (fresh) {
        setSelectedUserForDetail(fresh);
      }
    } catch (err) {
      const { message, status } = extractApiError(err, 'Could not fetch user details.');
      showToast('Error', message, 'warning');
      if (status === 404) {
        fetchUsers();
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (user) => {
    setEditModalUser(user);
    setEditForm({
      username: user.Username || '',
      email: user.Email || '',
    });
    setEditFieldErrors({});
  };

  // Submit Edit User (PUT /superadmin/users/:id)
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editModalUser) return;
    setEditFieldErrors({});

    // Client validation
    const trimmedUsername = editForm.username.trim();
    const trimmedEmail = editForm.email.trim();
    const errors = {};

    if (!trimmedUsername || trimmedUsername.length < 3 || trimmedUsername.length > 50) {
      errors.username = 'Username must be between 3 and 50 characters.';
    }
    if (!trimmedEmail || !trimmedEmail.includes('@') || trimmedEmail.length > 150) {
      errors.email = 'Enter a valid email address up to 150 characters.';
    }

    if (Object.keys(errors).length > 0) {
      setEditFieldErrors(errors);
      return;
    }

    setSubmittingEdit(true);
    try {
      await superAdminUserService.updateUser(editModalUser.UserId, {
        username: trimmedUsername,
        email: trimmedEmail,
      });

      showToast('User Updated', `Updated credentials for user @${trimmedUsername}.`, 'success');
      setEditModalUser(null);
      await fetchUsers();
    } catch (err) {
      const { message, fieldErrors, status } = extractApiError(err, 'Failed to update user.');
      if (Object.keys(fieldErrors).length > 0) {
        setEditFieldErrors(fieldErrors);
      } else {
        setEditFieldErrors({ general: message });
      }
      showToast(status === 409 ? 'Conflict Detected' : 'Update Failed', message, 'error');
      if (status === 404) {
        fetchUsers();
      }
    } finally {
      setSubmittingEdit(false);
    }
  };

  // Status Change (PATCH /superadmin/users/:id/status)
  const handleConfirmStatusToggle = async () => {
    if (!statusConfirmUser) return;
    if (isSelf(statusConfirmUser)) {
      showToast('Action Prohibited', 'You cannot deactivate your own Super Admin account.', 'warning');
      setStatusConfirmUser(null);
      return;
    }

    setSubmittingStatus(true);
    const targetStatus = !statusConfirmUser.IsActive;
    try {
      const res = await superAdminUserService.setUserActive(statusConfirmUser.UserId, targetStatus);
      showToast(
        'Status Updated',
        res.message || (targetStatus ? 'User activated successfully.' : 'User deactivated successfully.'),
        'success'
      );
      setStatusConfirmUser(null);
      await fetchUsers();
    } catch (err) {
      const { message, status } = extractApiError(err, 'Failed to update user status.');
      showToast('Status Update Failed', message, 'error');
      if (status === 404) {
        fetchUsers();
      }
      setStatusConfirmUser(null);
    } finally {
      setSubmittingStatus(false);
    }
  };

  // Lock Toggle (PATCH /superadmin/users/:id/lock)
  const handleConfirmLockToggle = async () => {
    if (!lockConfirmUser) return;
    if (isSelf(lockConfirmUser)) {
      showToast('Action Prohibited', 'You cannot lock your own Super Admin account.', 'warning');
      setLockConfirmUser(null);
      return;
    }

    setSubmittingLock(true);
    const targetLock = !lockConfirmUser.IsLocked;
    try {
      const res = await superAdminUserService.setUserLock(lockConfirmUser.UserId, targetLock);
      showToast(
        'Lock State Updated',
        res.message || (targetLock ? 'User locked successfully.' : 'User unlocked successfully.'),
        'success'
      );
      setLockConfirmUser(null);
      await fetchUsers();
    } catch (err) {
      const { message, status } = extractApiError(err, 'Failed to update user lock.');
      showToast('Lock Update Failed', message, 'error');
      if (status === 404) {
        fetchUsers();
      }
      setLockConfirmUser(null);
    } finally {
      setSubmittingLock(false);
    }
  };

  // Reset Password (PATCH /superadmin/users/:id/password)
  const handleOpenPassword = (user) => {
    setPasswordModalUser(user);
    setPasswordForm({ newPassword: '', confirmPassword: '' });
    setPasswordFieldErrors({});
    setShowPassword(false);
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!passwordModalUser) return;
    setPasswordFieldErrors({});

    const p = passwordForm.newPassword;
    const cp = passwordForm.confirmPassword;
    const errors = {};

    if (!p || p.length < 6 || p.length > 128) {
      errors.newPassword = 'Password must be between 6 and 128 characters.';
    }
    if (p !== cp) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setPasswordFieldErrors(errors);
      return;
    }

    setSubmittingPassword(true);
    try {
      const res = await superAdminUserService.resetPassword(passwordModalUser.UserId, p);
      showToast(
        'Password Reset',
        res.message || `Password for @${passwordModalUser.Username} was successfully reset.`,
        'success'
      );
      setPasswordModalUser(null);
    } catch (err) {
      const { message, fieldErrors, status } = extractApiError(err, 'Failed to reset password.');
      if (Object.keys(fieldErrors).length > 0) {
        setPasswordFieldErrors(fieldErrors);
      } else {
        setPasswordFieldErrors({ general: message });
      }
      showToast('Password Reset Failed', message, 'error');
      if (status === 404) {
        fetchUsers();
      }
    } finally {
      setSubmittingPassword(false);
    }
  };

  // Delete User (DELETE /superadmin/users/:id)
  const handleConfirmDelete = async () => {
    if (!deleteConfirmUser) return;
    if (isSelf(deleteConfirmUser)) {
      showToast('Action Prohibited', 'You cannot delete your own Super Admin account.', 'warning');
      setDeleteConfirmUser(null);
      return;
    }

    setSubmittingDelete(true);
    try {
      const res = await superAdminUserService.deleteUser(deleteConfirmUser.UserId);
      showToast(
        'User Deleted',
        res.message || `User @${deleteConfirmUser.Username} has been permanently deleted.`,
        'success'
      );
      setDeleteConfirmUser(null);
      await fetchUsers();
    } catch (err) {
      const { message, status } = extractApiError(err, 'Failed to delete user.');
      showToast('Deletion Failed', message, 'error');
      if (status === 404) {
        fetchUsers();
      }
      setDeleteConfirmUser(null);
    } finally {
      setSubmittingDelete(false);
    }
  };

  // Role Badge Styling
  const getRoleBadge = (roleName) => {
    switch (roleName) {
      case 'SuperAdmin':
        return 'bg-purple-50 text-purple-800 border-purple-200';
      case 'Admin':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'Doctor':
        return 'bg-teal-50 text-teal-800 border-teal-200';
      case 'Pharmacist':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Patient':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const openUserDossierFromRow = (user) => {
    if (window.getSelection()?.toString()) return;
    handleOpenDetail(user);
  };

  const renderUserIdentity = (u, selfUser) => (
    <div className="flex items-center gap-2.5 min-w-0 flex-1">
      <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 border border-slate-200 overflow-hidden group-hover:border-teal-500 transition-colors">
        {u.avatar || u.profileImage ? (
          <img src={u.avatar || u.profileImage} alt={u.Username} className="w-full h-full object-cover" />
        ) : (
          <User className="w-4 h-4 text-slate-500 group-hover:text-teal-600 transition-colors" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-bold text-xs text-slate-900 group-hover:text-teal-700 transition-colors flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
          <span className="truncate" title={u.Username}>{u.Username}</span>
          {selfUser && (
            <span
              className="text-[10px] bg-teal-100 text-teal-800 font-semibold px-1.5 py-0.5 rounded border border-teal-200 whitespace-nowrap shrink-0"
              title="Your authenticated Super Admin session"
            >
              Current User
            </span>
          )}
        </div>
        <div className="text-[11px] font-mono text-slate-400 truncate">ID #{u.UserId}</div>
      </div>
    </div>
  );

  const renderRoleBadge = (roleName) => (
    <span
      className={`inline-flex items-center text-[11px] font-semibold px-2.5 py-0.5 rounded-md border whitespace-nowrap shrink-0 ${getRoleBadge(
        roleName
      )}`}
    >
      {roleName}
    </span>
  );

  const renderStatusBadge = (isActive) =>
    isActive ? (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
        Active
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-800 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200 whitespace-nowrap">
        <XCircle className="w-3 h-3 text-rose-600 shrink-0" />
        Inactive
      </span>
    );

  const renderSecurityBadge = (isLocked) =>
    isLocked ? (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 whitespace-nowrap">
        <Lock className="w-3 h-3 text-amber-600 shrink-0" />
        Locked
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-50 px-2.5 py-0.5 rounded-full border border-slate-200 whitespace-nowrap">
        <Unlock className="w-3 h-3 text-slate-400 shrink-0" />
        Unlocked
      </span>
    );

  const exportUsersCSV = () => {
    const headers = 'UserId,Username,Email,Role,IsActive,IsLocked\n';
    const rows = (Array.isArray(paginatedUsers) ? paginatedUsers : []).map((u) => {
      const id = u?.UserId ?? u?.id ?? '';
      const username = u?.Username ?? u?.username ?? '';
      const email = u?.Email ?? u?.email ?? '';
      const role = u?.RoleName ?? u?.roleName ?? '';
      const active = (u?.IsActive ?? u?.isActive) ? 'Active' : 'Inactive';
      const locked = (u?.IsLocked ?? u?.isLocked) ? 'Locked' : 'Unlocked';
      return `"${id}","${username}","${email}","${role}","${active}","${locked}"`;
    }).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lunar-hospitals-users-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Banner Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">Super Admin User Management</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            System identities, role governance, account activation, credential reset, and security status across Lunar Hospitals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={exportUsersCSV}
            className="inline-flex items-center justify-center gap-2 flex-1 sm:flex-none h-9 px-3.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => fetchUsers(currentPage, pageSize)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 flex-1 sm:flex-none h-9 px-3.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors shadow-2xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? 'animate-spin text-teal-600' : 'text-slate-500'}`} />
            <span>Refresh Users</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500 text-xs">
            <span className="truncate font-medium">Total Accounts</span>
            <Users className="w-4 h-4 text-teal-600 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5 font-mono">{metrics.total}</div>
          <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 truncate">Across all system roles</div>
        </div>

        <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500 text-xs">
            <span className="truncate font-medium">Active Users</span>
            <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1.5 font-mono">{metrics.active}</div>
          <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 truncate">Authorized for portal login</div>
        </div>

        <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500 text-xs">
            <span className="truncate font-medium">Deactivated</span>
            <UserX className="w-4 h-4 text-rose-600 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-rose-700 mt-1.5 font-mono">{metrics.inactive}</div>
          <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 truncate">Blocked with 403 inactive</div>
        </div>

        <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 text-slate-500 text-xs">
            <span className="truncate font-medium">Locked Accounts</span>
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-amber-700 mt-1.5 font-mono">{metrics.locked}</div>
          <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 truncate">Security lockout (423)</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:flex xl:items-center gap-2.5 sm:gap-3">
          <div className="relative lg:col-span-3 xl:flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Global search across name, phone, email, username, role..."
              aria-label="Search users"
              className="w-full h-9 pl-9 pr-8 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Role Filter (Backend Query) */}
          <label className="flex items-center gap-2 min-w-0 xl:shrink-0">
            <span className="text-[11px] text-slate-500 font-semibold w-11 sm:w-12 xl:w-auto shrink-0">
              Role:
            </span>
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by role"
              className="flex-1 min-w-0 xl:w-36 h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 cursor-pointer transition-colors"
            >
              <option value="All">All Roles</option>
              <option value="SuperAdmin">SuperAdmin</option>
              <option value="Admin">Admin</option>
              <option value="Doctor">Doctor</option>
              <option value="Pharmacist">Pharmacist</option>
              <option value="Patient">Patient</option>
            </select>
          </label>

          {/* Status Filter (Backend Query) */}
          <label className="flex items-center gap-2 min-w-0 xl:shrink-0">
            <span className="text-[11px] text-slate-500 font-semibold w-11 sm:w-12 xl:w-auto shrink-0">
              Status:
            </span>
            <select
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by status"
              className="flex-1 min-w-0 xl:w-40 h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 cursor-pointer transition-colors"
            >
              <option value="All">All Statuses</option>
              <option value="true">Active Only</option>
              <option value="false">Deactivated Only</option>
            </select>
          </label>

          {/* Lock Filter */}
          <label className="flex items-center gap-2 min-w-0 xl:shrink-0">
            <span className="text-[11px] text-slate-500 font-semibold w-11 sm:w-12 xl:w-auto shrink-0">
              Lock:
            </span>
            <select
              value={lockFilter}
              onChange={(e) => {
                setLockFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by lock state"
              className="flex-1 min-w-0 xl:w-36 h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 cursor-pointer transition-colors"
            >
              <option value="All">All Lock States</option>
              <option value="Unlocked">Unlocked</option>
              <option value="Locked">Locked</option>
            </select>
          </label>
        </div>
      </div>

      {/* Main Table / Data View */}
      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 sm:p-12 text-center shadow-2xs">
          <RefreshCw className="w-8 h-8 text-teal-600 animate-spin mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">Loading User Accounts...</h3>
          <p className="text-xs text-slate-500 mt-1">Retrieving verified personnel records from Lunar Hospitals database.</p>
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl border border-rose-200 p-6 sm:p-8 text-center shadow-2xs">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-900">
            {error.status ? `Failed to Load User Accounts (HTTP ${error.status})` : 'Failed to Load User Accounts'}
          </h3>
          <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">{error.message}</p>
          <button
            type="button"
            onClick={() => fetchUsers(currentPage, pageSize)}
            className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer"
          >
            Retry Request
          </button>
        </div>
      ) : paginatedUsers.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 sm:p-12 text-center shadow-2xs">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-800">No User Accounts Found</h3>
          <p className="text-xs text-slate-500 mt-1">
            No system accounts match the current query filters.
          </p>
          {(roleFilter !== 'All' || activeFilter !== 'All' || lockFilter !== 'All' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setRoleFilter('All');
                setActiveFilter('All');
                setLockFilter('All');
                setSearchQuery('');
                setCurrentPage(1);
              }}
              className="mt-3 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          {/* Mobile & Narrow Tablet Card Layout (< 1024px) */}
          <div className="lg:hidden divide-y divide-slate-100">
            {paginatedUsers.map((u) => {
              if (!u) return null;
              const selfUser = isSelf(u);
              return (
                <div
                  key={u.UserId}
                  role="button"
                  tabIndex={0}
                  onClick={() => openUserDossierFromRow(u)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenDetail(u);
                    }
                  }}
                  title="Click to view User Dossier"
                  className={`p-3.5 sm:p-4 hover:bg-slate-50/80 transition-colors cursor-pointer group focus:outline-none focus-visible:bg-teal-50/40 ${
                    selfUser ? 'bg-teal-50/20' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    {renderUserIdentity(u, selfUser)}
                    {renderRoleBadge(u.RoleName)}
                  </div>

                  <div className="mt-2.5 sm:pl-[42px] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-700 min-w-0 max-w-full">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono text-[11px] truncate" title={u.Email}>
                        {u.Email}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderStatusBadge(u.IsActive)}
                      {renderSecurityBadge(u.IsLocked)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (>= 1024px) */}
          <div className="hidden lg:block overflow-x-auto min-w-0">
            <table className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4 xl:px-5 w-[28%] xl:w-[30%]">User / ID</th>
                  <th className="py-3.5 px-4 xl:px-5 w-[25%] xl:w-[31%]">Email</th>
                  <th className="py-3.5 px-3 xl:px-4 w-[16%] xl:w-[14%]">Role</th>
                  <th className="py-3.5 px-3 xl:px-4 w-[15%] xl:w-[12%]">Status</th>
                  <th className="py-3.5 px-3 xl:px-4 w-[16%] xl:w-[13%]">Security</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedUsers.map((u) => {
                  if (!u) return null;
                  const selfUser = isSelf(u);
                  return (
                    <tr
                      key={u.UserId}
                      tabIndex={0}
                      onClick={() => openUserDossierFromRow(u)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleOpenDetail(u);
                        }
                      }}
                      title="Click to view User Dossier"
                      className={`hover:bg-slate-50/80 transition-colors cursor-pointer group focus:outline-none focus-visible:bg-teal-50/40 ${
                        selfUser ? 'bg-teal-50/20' : ''
                      }`}
                    >
                      {/* Username & ID */}
                      <td className="py-3.5 px-4 xl:px-5 align-middle">
                        {renderUserIdentity(u, selfUser)}
                      </td>

                      {/* Email */}
                      <td className="py-3.5 px-4 xl:px-5 align-middle">
                        <div className="flex items-center gap-1.5 text-slate-700 min-w-0">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-mono text-[11px] truncate" title={u.Email}>
                            {u.Email}
                          </span>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="py-3.5 px-3 xl:px-4 align-middle">
                        {renderRoleBadge(u.RoleName)}
                      </td>

                      {/* Active Status */}
                      <td className="py-3.5 px-3 xl:px-4 align-middle">
                        {renderStatusBadge(u.IsActive)}
                      </td>

                      {/* Lock Status */}
                      <td className="py-3.5 px-3 xl:px-4 align-middle">
                        {renderSecurityBadge(u.IsLocked)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <Pagination
            currentPage={currentPage}
            totalRecords={totalRecords}
            pageSize={pageSize}
            onPageChange={(newPage) => {
              setCurrentPage(newPage);
            }}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
            }}
            recordLabel="users"
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: VIEW USER DETAILS (GET /superadmin/users/:id) */}
      {/* ========================================================================= */}
      {selectedUserForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center font-bold text-xs border border-teal-200">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">User Identity Dossier</h3>
                  <p className="text-[11px] text-slate-500">GET /superadmin/users/{selectedUserForDetail.UserId}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedUserForDetail(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="py-8 text-center text-xs text-slate-500 flex-1 min-h-0">
                <RefreshCw className="w-6 h-6 animate-spin text-teal-600 mx-auto mb-2" />
                Retrieving latest user record...
              </div>
            ) : (
              <div className="space-y-3 text-xs overflow-y-auto flex-1 min-h-0">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center gap-3">
                    <span className="text-slate-500 text-[11px] shrink-0">System User ID</span>
                    <span className="font-mono font-bold text-slate-900 text-right">#{selectedUserForDetail.UserId}</span>
                  </div>
                  {selectedUserForDetail.FullName && (
                    <div className="flex justify-between items-center gap-3">
                      <span className="text-slate-500 text-[11px] shrink-0">Full Name</span>
                      <span className="font-bold text-slate-900 text-right truncate">{formatPersonName(selectedUserForDetail.FullName)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center gap-3">
                    <span className="text-slate-500 text-[11px] shrink-0">Username</span>
                    <span className="font-bold text-slate-900 font-mono text-right truncate">@{selectedUserForDetail.Username}</span>
                  </div>
                  {selectedUserForDetail.Phone && (
                    <div className="flex justify-between items-center gap-3">
                      <span className="text-slate-500 text-[11px] shrink-0">Phone Number</span>
                      <span className="font-mono text-slate-800 text-right">{selectedUserForDetail.Phone}</span>
                    </div>
                  )}
                  {selectedUserForDetail.CreatedAt && (
                    <div className="flex justify-between items-center gap-3">
                      <span className="text-slate-500 text-[11px] shrink-0">Registered Date</span>
                      <span className="font-mono text-slate-600 text-[11px] text-right">
                        {(() => {
                          try {
                            const d = new Date(selectedUserForDetail.CreatedAt);
                            return isNaN(d.getTime())
                              ? String(selectedUserForDetail.CreatedAt)
                              : d.toLocaleString('en-IN', {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                });
                          } catch {
                            return String(selectedUserForDetail.CreatedAt);
                          }
                        })()}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center gap-3">
                    <span className="text-slate-500 text-[11px] shrink-0">Registered Email</span>
                    <span className="font-mono text-slate-700 text-right truncate" title={selectedUserForDetail.Email}>{selectedUserForDetail.Email}</span>
                  </div>
                  <div className="flex justify-between items-center gap-3">
                    <span className="text-slate-500 text-[11px] shrink-0">Assigned Role</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border whitespace-nowrap ${getRoleBadge(selectedUserForDetail.RoleName)}`}>
                      {selectedUserForDetail.RoleName}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className={`p-3 rounded-xl border ${selectedUserForDetail.IsActive ? 'bg-emerald-50/60 border-emerald-200' : 'bg-rose-50/60 border-rose-200'}`}>
                    <span className="text-[10px] uppercase font-semibold text-slate-500 block">Account Status</span>
                    <span className={`font-bold text-xs mt-0.5 block ${selectedUserForDetail.IsActive ? 'text-emerald-800' : 'text-rose-800'}`}>
                      {selectedUserForDetail.IsActive ? 'Active' : 'Deactivated'}
                    </span>
                  </div>
                  <div className={`p-3 rounded-xl border ${selectedUserForDetail.IsLocked ? 'bg-amber-50/60 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="text-[10px] uppercase font-semibold text-slate-500 block">Security Lock</span>
                    <span className={`font-bold text-xs mt-0.5 block ${selectedUserForDetail.IsLocked ? 'text-amber-800' : 'text-slate-700'}`}>
                      {selectedUserForDetail.IsLocked ? 'Locked' : 'Unlocked'}
                    </span>
                  </div>
                </div>

                {isSelf(selectedUserForDetail) && (
                  <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-[11px] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-teal-600" />
                    <span>This account belongs to the currently authenticated Super Admin session.</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedUserForDetail(null)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: EDIT USER (PUT /superadmin/users/:id) */}
      {/* ========================================================================= */}
      {editModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Edit User #{editModalUser.UserId}
                </h3>
              </div>
              <button
                onClick={() => setEditModalUser(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editFieldErrors.general && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{editFieldErrors.general}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs overflow-y-auto flex-1 min-h-0">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Username <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editForm.username}
                  onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                  placeholder="3 to 50 characters"
                  className={`w-full p-2.5 bg-slate-50 border rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    editFieldErrors.username ? 'border-rose-400' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                {editFieldErrors.username && (
                  <p className="text-[11px] text-rose-600 mt-1">{editFieldErrors.username}</p>
                )}
                <span className="text-[10px] text-slate-400 mt-0.5 block">Rules: 3–50 characters</span>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  placeholder="valid email address up to 150 characters"
                  className={`w-full p-2.5 bg-slate-50 border rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    editFieldErrors.email ? 'border-rose-400' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                {editFieldErrors.email && (
                  <p className="text-[11px] text-rose-600 mt-1">{editFieldErrors.email}</p>
                )}
                <span className="text-[10px] text-slate-400 mt-0.5 block">Rules: Valid email address, up to 150 characters</span>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditModalUser(null)}
                  disabled={submittingEdit}
                  className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEdit}
                  className="px-4 py-2 font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  {submittingEdit && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: RESET PASSWORD (PATCH /superadmin/users/:id/password) */}
      {/* ========================================================================= */}
      {passwordModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Reset Password for @{passwordModalUser.Username}
                </h3>
              </div>
              <button
                onClick={() => setPasswordModalUser(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {passwordFieldErrors.general && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{passwordFieldErrors.general}</span>
              </div>
            )}

            <form onSubmit={handleSavePassword} className="space-y-4 text-xs overflow-y-auto flex-1 min-h-0">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  New Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    placeholder="6 to 128 characters"
                    className={`w-full p-2.5 pr-10 bg-slate-50 border rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                      passwordFieldErrors.newPassword ? 'border-rose-400' : 'border-slate-200 focus:border-teal-600'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {passwordFieldErrors.newPassword && (
                  <p className="text-[11px] text-rose-600 mt-1">{passwordFieldErrors.newPassword}</p>
                )}
                <span className="text-[10px] text-slate-400 mt-0.5 block">Rules: 6–128 characters</span>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Confirm New Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                  placeholder="Re-enter new password"
                  className={`w-full p-2.5 bg-slate-50 border rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    passwordFieldErrors.confirmPassword ? 'border-rose-400' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                {passwordFieldErrors.confirmPassword && (
                  <p className="text-[11px] text-rose-600 mt-1">{passwordFieldErrors.confirmPassword}</p>
                )}
              </div>

              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600">
                🔒 Password will be securely hashed (bcrypt) by the backend before storage. Plain credentials are never displayed or stored.
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPasswordModalUser(null)}
                  disabled={submittingPassword}
                  className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPassword}
                  className="px-4 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  {submittingPassword && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Reset Password</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: CONFIRM ACTIVATE/DEACTIVATE (PATCH /superadmin/users/:id/status) */}
      {/* ========================================================================= */}
      {statusConfirmUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto">
            <div className="flex items-center gap-3 shrink-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${statusConfirmUser.IsActive ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                {statusConfirmUser.IsActive ? <UserX className="w-5 h-5" /> : <UserCheck className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  {statusConfirmUser.IsActive ? 'Deactivate User Account?' : 'Activate User Account?'}
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  User: @{statusConfirmUser.Username} (#{statusConfirmUser.UserId})
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed overflow-y-auto flex-1 min-h-0">
              {statusConfirmUser.IsActive ? (
                <>
                  Deactivating this account will prevent the user from logging in (they will receive a <strong className="text-rose-700">403 &quot;This account is inactive&quot;</strong> response). Their data will remain preserved.
                </>
              ) : (
                <>
                  Activating this account will restore standard login capabilities and access permissions according to their assigned role ({statusConfirmUser.RoleName}).
                </>
              )}
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setStatusConfirmUser(null)}
                disabled={submittingStatus}
                className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmStatusToggle}
                disabled={submittingStatus}
                className={`px-4 py-2 font-bold text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                  statusConfirmUser.IsActive
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {submittingStatus && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{statusConfirmUser.IsActive ? 'Yes, Deactivate' : 'Yes, Activate'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: CONFIRM LOCK/UNLOCK (PATCH /superadmin/users/:id/lock) */}
      {/* ========================================================================= */}
      {lockConfirmUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto">
            <div className="flex items-center gap-3 shrink-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${lockConfirmUser.IsLocked ? 'bg-slate-100 text-slate-700' : 'bg-amber-100 text-amber-700'}`}>
                {lockConfirmUser.IsLocked ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  {lockConfirmUser.IsLocked ? 'Unlock User Account?' : 'Lock User Account?'}
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  User: @{lockConfirmUser.Username} (#{lockConfirmUser.UserId})
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed overflow-y-auto flex-1 min-h-0">
              {lockConfirmUser.IsLocked ? (
                <>
                  Unlocking this account will clear the security lockout and allow normal password authentication to proceed.
                </>
              ) : (
                <>
                  Locking this account initiates an immediate security lockout (the user will receive <strong className="text-rose-700">423 &quot;This account is locked&quot;</strong> when attempting to log in).
                </>
              )}
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setLockConfirmUser(null)}
                disabled={submittingLock}
                className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmLockToggle}
                disabled={submittingLock}
                className={`px-4 py-2 font-bold text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                  lockConfirmUser.IsLocked
                    ? 'bg-slate-800 hover:bg-slate-900'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {submittingLock && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{lockConfirmUser.IsLocked ? 'Unlock Account' : 'Lock Account'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: CONFIRM DELETE (DELETE /superadmin/users/:id) */}
      {/* ========================================================================= */}
      {deleteConfirmUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-rose-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto">
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">Permanently Delete User?</h3>
                <p className="text-xs text-rose-600 font-semibold truncate">
                  @{deleteConfirmUser.Username} · ID #{deleteConfirmUser.UserId}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed overflow-y-auto flex-1 min-h-0">
              Are you sure you want to permanently delete this account? This action cannot be undone. User records and authentication access will be permanently purged from the system.
            </p>

            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] flex items-center gap-2 shrink-0">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>Super Admin self-protection: If you attempt to delete your own account, the backend will reject with HTTP 400.</span>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setDeleteConfirmUser(null)}
                disabled={submittingDelete}
                className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={submittingDelete}
                className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {submittingDelete && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Permanent Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagementView;
