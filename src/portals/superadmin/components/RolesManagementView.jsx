import React, { useState } from 'react';
import {
  Shield,
  ShieldCheck,
  Building2,
  Users,
  Check,
  X,
  Plus,
  Trash2,
  Edit2,
  Sliders,
  Layers,
  Lock,
  Eye,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Phone,
  Mail,
  UserCheck,
  ChevronRight,
  ArrowRight
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { HOSPITAL_DEPARTMENTS } from '../data/mockData.js';
import { UserManagementView } from './UserManagementView.jsx';

export const RolesManagementView = () => {
  const {
    rolesConfig,
    createRole,
    updateRole,
    deleteRole,
    updateRolePermission,
    updateDepartmentAccess,
    bulkUpdateDepartmentAccess,
    hospitalUsers,
    assignUserRole,
    addUser
  } = useHMS();

  const [activeTab, setActiveTab] = useState('permissions');
  const [selectedRoleKey, setSelectedRoleKey] = useState('superadmin');
  const [personnelSubTab, setPersonnelSubTab] = useState('liveUsers');

  // Modals state
  const [isCreateRoleModalOpen, setIsCreateRoleModalOpen] = useState(false);
  const [isAssignUserModalOpen, setIsAssignUserModalOpen] = useState(false);
  const [selectedUserForEdit, setSelectedUserForEdit] = useState(null);

  // New Role Form State
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleKey, setNewRoleKey] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [newRoleBadgeColor, setNewRoleBadgeColor] = useState('teal');

  // User Reassignment Form State
  const [editUserRoleKey, setEditUserRoleKey] = useState('');
  const [editUserDepts, setEditUserDepts] = useState([]);

  const selectedRole = rolesConfig.find((r) => r.roleKey === selectedRoleKey) || rolesConfig[0];

  // Granular Permission Categories
  const permissionCategories = [
    {
      name: 'Patient Intake & Records',
      keys: [
        { key: 'registerPatients', label: 'Register New Patients', desc: 'Add new inpatient, OPD, and emergency patient records' },
        { key: 'editPatientRecords', label: 'Edit Patient Demographics', desc: 'Update contact info, attendant details, and vital demographics' },
        { key: 'dischargePatients', label: 'Discharge Patients', desc: 'Process formal hospital discharge summaries and release beds' },
        { key: 'exportPatientData', label: 'Export Patient Registry', desc: 'Download CSV and electronic medical records' },
      ]
    },
    {
      name: 'Clinical EMR & Physician Orders',
      keys: [
        { key: 'viewMedicalHistory', label: 'View Medical History & EMR', desc: 'Inspect patient diagnoses, allergies, and lab results' },
        { key: 'recordVitals', label: 'Record Clinical Vitals', desc: 'Log BP, pulse rate, SpO2, and nurse observation charts' },
        { key: 'addClinicalNotes', label: 'Add Physician Progress Notes', desc: 'Document doctor rounds, symptom progression, and triage' },
        { key: 'prescribeMedication', label: 'Issue E-Prescriptions', desc: 'Prescribe pharmacotherapy, dosages, and therapeutic drugs' },
      ]
    },
    {
      name: 'Pharmacy & Drug Dispensary',
      keys: [
        { key: 'dispenseMedication', label: 'Dispense Prescriptions', desc: 'Fulfill electronic prescriptions and verify formulations' },
        { key: 'managePharmacyStock', label: 'Manage Drug Store Inventory', desc: 'Reorder supplies, adjust ledger counts, and manage batch expiries' },
      ]
    },
    {
      name: 'Inpatient Beds & Ward Logistics',
      keys: [
        { key: 'manageBeds', label: 'Ward Bed Sanitation & Status', desc: 'Mark beds as cleaning, maintenance, or available' },
        { key: 'allocateBeds', label: 'Allocate Beds to Patients', desc: 'Assign inpatients to ICU, Emergency, or General Ward beds' },
      ]
    },
    {
      name: 'Faculty & Personnel Governance',
      keys: [
        { key: 'manageDoctors', label: 'Manage Medical Specialists', desc: 'Register doctors, set consultation fees, and assign OPD suites' },
        { key: 'manageStaffRoster', label: 'Staff Roster & Shifts', desc: 'Manage nursing and clinical staff shift assignments' },
      ]
    },
    {
      name: 'Billing & Administrative Oversight',
      keys: [
        { key: 'generateBilling', label: 'Generate Invoices & OPD Slips', desc: 'Process outpatient tokens, IPD settlement, and fees' },
        { key: 'viewFinancialReports', label: 'Access Financial Analytics', desc: 'View revenue audit ledgers and collection summaries' },
        { key: 'manageRoles', label: 'Configure RBAC & Permissions', desc: 'Modify role matrices, policies, and department mappings' },
        { key: 'viewAuditLogs', label: 'View Hospital Audit Trail', desc: 'Inspect chronological system logs and user access records' },
        { key: 'systemConfiguration', label: 'Lunar Hospitals Root Config', desc: 'Manage hospital branch settings and infrastructure policies' },
      ]
    }
  ];

  const handleCreateRoleSubmit = (e) => {
    e.preventDefault();
    if (!newRoleName.trim() || !newRoleKey.trim()) return;

    const formattedKey = newRoleKey.toLowerCase().replace(/[^a-z0-9_-]/g, '');

    const initialDepts = {};
    HOSPITAL_DEPARTMENTS.forEach((d) => {
      initialDepts[d] = 'Read Only';
    });

    const newRoleObj = {
      id: `role-${Date.now()}`,
      roleKey: formattedKey,
      roleName: newRoleName.trim(),
      description: newRoleDesc.trim() || 'Custom configured role for Lunar Hospitals personnel.',
      userCount: 0,
      isSystemRole: false,
      badgeColor: newRoleBadgeColor,
      permissions: {
        registerPatients: false,
        editPatientRecords: false,
        dischargePatients: false,
        exportPatientData: false,
        viewMedicalHistory: true,
        recordVitals: false,
        addClinicalNotes: false,
        prescribeMedication: false,
        dispenseMedication: false,
        managePharmacyStock: false,
        manageBeds: false,
        allocateBeds: false,
        manageDoctors: false,
        manageStaffRoster: false,
        generateBilling: false,
        viewFinancialReports: false,
        manageRoles: false,
        viewAuditLogs: false,
        systemConfiguration: false,
      },
      departmentAccess: initialDepts,
    };

    createRole(newRoleObj);
    setSelectedRoleKey(formattedKey);
    setIsCreateRoleModalOpen(false);
    setNewRoleName('');
    setNewRoleKey('');
    setNewRoleDesc('');
  };

  const handleEditUser = (user) => {
    setSelectedUserForEdit(user);
    setEditUserRoleKey(user.roleKey);
    setEditUserDepts([...user.assignedDepartments]);
    setIsAssignUserModalOpen(true);
  };

  const handleSaveUserAssignment = () => {
    if (selectedUserForEdit) {
      assignUserRole(selectedUserForEdit.id, editUserRoleKey, editUserDepts);
      setIsAssignUserModalOpen(false);
      setSelectedUserForEdit(null);
    }
  };

  const toggleUserDept = (dept) => {
    if (editUserDepts.includes(dept)) {
      if (editUserDepts.length > 1) {
        setEditUserDepts(editUserDepts.filter((d) => d !== dept));
      }
    } else {
      setEditUserDepts([...editUserDepts, dept]);
    }
  };

  const getBadgeStyle = (level) => {
    switch (level) {
      case 'Full Access':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'Read Only':
        return 'bg-sky-50 text-sky-800 border-sky-200';
      case 'OPD Only':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'No Access':
      default:
        return 'bg-slate-100 text-slate-500 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Overview */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">
              Role & Department Access Configuration
            </h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
              Lunar Hospitals RBAC
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Define user roles, enforce clinical permissions, and map department-level access scopes across Lunar Hospitals.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsCreateRoleModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Create Custom Role</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-px overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('permissions')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'permissions'
              ? 'border-teal-600 text-teal-800 bg-teal-50/40 rounded-t-lg'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>1. Roles & Permissions Matrix</span>
        </button>

        <button
          onClick={() => setActiveTab('departments')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'departments'
              ? 'border-teal-600 text-teal-800 bg-teal-50/40 rounded-t-lg'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>2. Department-Level Access Mapping</span>
          <span className="text-[10px] bg-teal-100 text-teal-800 font-mono px-1.5 py-0.2 rounded-full">
            {HOSPITAL_DEPARTMENTS.length} Depts
          </span>
        </button>

        <button
          onClick={() => setActiveTab('personnel')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'personnel'
              ? 'border-teal-600 text-teal-800 bg-teal-50/40 rounded-t-lg'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>3. Hospital Personnel Directory</span>
          <span className="text-[10px] bg-slate-200 text-slate-700 font-mono px-1.5 py-0.2 rounded-full">
            {hospitalUsers.length} Staff
          </span>
        </button>
      </div>

      {/* TAB 1: PERMISSIONS MATRIX */}
      {activeTab === 'permissions' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:h-[calc(100vh-16.5rem)] lg:min-h-[550px]">
          {/* Left Column: Roles Selector */}
          <div className="flex flex-col h-full">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1 pb-3 flex items-center justify-between shrink-0">
              <span>Configured Roles ({rolesConfig.length})</span>
              <span className="text-[11px] text-teal-700 font-normal">Click to configure</span>
            </div>

            <div className="space-y-3">
              {rolesConfig.map((role) => {
                const isSelected = selectedRoleKey === role.roleKey;
                const grantedCount = Object.values(role.permissions).filter(Boolean).length;
                const totalPerms = Object.keys(role.permissions).length;

                return (
                  <div
                    key={role.id}
                    onClick={() => setSelectedRoleKey(role.roleKey)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-teal-50/60 border-teal-500 shadow-xs ring-1 ring-teal-500/20'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                            isSelected ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <Shield className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-bold text-slate-900">{role.roleName}</h4>
                            {role.isSystemRole && (
                              <span className="text-[9px] bg-slate-100 text-slate-600 px-1 rounded">System</span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500 font-mono">
                            ID: {role.roleKey} · {role.userCount} users
                          </span>
                        </div>
                      </div>

                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200">
                        {grantedCount}/{totalPerms}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                      {role.description}
                    </p>

                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <span className="text-[11px] font-medium text-slate-500">
                        {role.isSystemRole ? 'System Core Role' : 'Custom Defined'}
                      </span>

                      {!role.isSystemRole && role.roleKey !== 'superadmin' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Delete role '${role.roleName}'?`)) {
                              deleteRole(role.roleKey);
                            }
                          }}
                          className="text-rose-500 hover:text-rose-700 p-1"
                          title="Delete custom role"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Detailed Granular Permissions by Category */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col h-[550px] lg:h-full min-h-0">
            <div className="p-5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-teal-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    {selectedRole.roleName} — Operational Permissions
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Granular control switches for clinical, billing, and departmental governance.
                </p>
              </div>

              {selectedRole.roleKey !== 'superadmin' && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      permissionCategories.forEach((cat) => {
                        cat.keys.forEach((k) => updateRolePermission(selectedRole.roleKey, k.key, true));
                      });
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md border border-teal-200"
                  >
                    Grant All
                  </button>
                  <button
                    onClick={() => {
                      permissionCategories.forEach((cat) => {
                        cat.keys.forEach((k) => updateRolePermission(selectedRole.roleKey, k.key, false));
                      });
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md border border-rose-200"
                  >
                    Revoke All
                  </button>
                </div>
              )}
            </div>

            <div className="p-5 space-y-6 overflow-y-auto overscroll-contain flex-1 min-h-0">
              {permissionCategories.map((category) => (
                <div key={category.name} className="space-y-3">
                  <div className="flex items-center gap-2 pb-1.5 border-b border-slate-100">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-600"></span>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      {category.name}
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {category.keys.map((perm) => {
                      const isEnabled = selectedRole.permissions[perm.key] ?? false;
                      const isSuperAdminLocked = selectedRole.roleKey === 'superadmin' && perm.key === 'manageRoles';

                      return (
                        <div
                          key={perm.key}
                          className="p-3 rounded-lg bg-slate-50/80 hover:bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-4 transition-colors"
                        >
                          <div className="space-y-0.5">
                            <span className="text-xs font-semibold text-slate-900 block">{perm.label}</span>
                            <span className="text-[11px] text-slate-500 block leading-tight">{perm.desc}</span>
                          </div>

                          <label className="relative inline-flex items-center cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              disabled={isSuperAdminLocked}
                              checked={isEnabled}
                              onChange={(e) =>
                                updateRolePermission(selectedRole.roleKey, perm.key, e.target.checked)
                              }
                              className="sr-only peer"
                            />
                            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-teal-600"></div>
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DEPARTMENT-LEVEL ACCESS MAPPING */}
      {activeTab === 'departments' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-teal-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Department-Level Access Mapping Matrix
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Define whether each user role has Full Access, Read-Only, OPD Only, or No Access to specific clinical departments.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <span className="text-xs font-medium text-slate-500 mr-1">Active Role:</span>
              <select
                value={selectedRoleKey}
                onChange={(e) => setSelectedRoleKey(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 cursor-pointer"
              >
                {rolesConfig.map((r) => (
                  <option key={r.roleKey} value={r.roleKey}>
                    {r.roleName} ({r.roleKey})
                  </option>
                ))}
              </select>

              {selectedRole.roleKey !== 'superadmin' && (
                <div className="flex flex-wrap items-center gap-1.5 sm:ml-2">
                  <button
                    onClick={() => bulkUpdateDepartmentAccess(selectedRole.roleKey, 'Full Access')}
                    className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md border border-emerald-200 cursor-pointer"
                  >
                    Set All Full Access
                  </button>
                  <button
                    onClick={() => bulkUpdateDepartmentAccess(selectedRole.roleKey, 'Read Only')}
                    className="px-2.5 py-1 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md border border-sky-200 cursor-pointer"
                  >
                    Set All Read Only
                  </button>
                  <button
                    onClick={() => bulkUpdateDepartmentAccess(selectedRole.roleKey, 'OPD Only')}
                    className="px-2.5 py-1 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-md border border-amber-200 cursor-pointer"
                  >
                    Set All OPD Only
                  </button>
                  <button
                    onClick={() => bulkUpdateDepartmentAccess(selectedRole.roleKey, 'No Access')}
                    className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md border border-slate-300 cursor-pointer"
                  >
                    Revoke All
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Department Access Grid */}
          <div className="p-4 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              {HOSPITAL_DEPARTMENTS.map((dept) => {
                const currentAccess = selectedRole.departmentAccess[dept] || 'No Access';

                return (
                  <div
                    key={dept}
                    className="p-3.5 sm:p-4 rounded-xl border border-slate-200 hover:border-slate-300 transition-all bg-white flex flex-col justify-between gap-3 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">{dept}</h4>
                        <span className="text-[11px] text-slate-500">Lunar Hospitals Speciality Wing</span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getBadgeStyle(currentAccess)}`}>
                        {currentAccess}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 font-medium">Access Scope:</span>
                      <div className="flex flex-wrap items-center gap-1">
                        {['Full Access', 'Read Only', 'OPD Only', 'No Access'].map((level) => {
                          const isActive = currentAccess === level;
                          const isSuperAdminLocked = selectedRole.roleKey === 'superadmin';

                          return (
                            <button
                              key={level}
                              disabled={isSuperAdminLocked}
                              onClick={() => updateDepartmentAccess(selectedRole.roleKey, dept, level)}
                              className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors ${
                                isActive
                                  ? 'bg-teal-600 text-white shadow-2xs'
                                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                              } disabled:opacity-60`}
                            >
                              {level}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: HOSPITAL PERSONNEL DIRECTORY & ROLE ASSIGNMENT */}
      {activeTab === 'personnel' && (
        <div className="space-y-4">
          {/* Subtab Switcher */}
          <div className="flex items-center gap-2 p-1 bg-slate-200/70 rounded-xl w-fit">
            <button
              onClick={() => setPersonnelSubTab('liveUsers')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                personnelSubTab === 'liveUsers'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Live System User Accounts (API)</span>
            </button>
            <button
              onClick={() => setPersonnelSubTab('mappings')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                personnelSubTab === 'mappings'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Department Personnel Mappings</span>
            </button>
          </div>

          {personnelSubTab === 'liveUsers' ? (
            <UserManagementView />
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Hospital Staff Personnel & Assigned Roles
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Personnel at Lunar Hospitals mapped to specific governance roles and clinical departments.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Employee / ID</th>
                  <th className="py-3 px-4">Current Role</th>
                  <th className="py-3 px-4">Mapped Departments</th>
                  <th className="py-3 px-3">Shift</th>
                  <th className="py-3 px-3">Contact (+91)</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {hospitalUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{user.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{user.employeeCode}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-md border border-teal-200 text-xs">
                        {user.roleKey.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {user.assignedDepartments.map((d) => (
                          <span key={d} className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded border border-slate-200">
                            {d}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-[11px] text-slate-600">
                      {user.shift}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-slate-700">
                      {user.phone}
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        {user.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleEditUser(user)}
                        className="px-2.5 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md border border-teal-200 transition-colors"
                      >
                        Reassign Role & Depts
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )}

      {/* MODAL 1: CREATE CUSTOM ROLE */}
      {isCreateRoleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-4 sm:p-6 w-full max-w-lg space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-teal-600" />
                <h3 className="text-base font-bold text-slate-900">Define New Role in Lunar Hospitals</h3>
              </div>
              <button
                onClick={() => setIsCreateRoleModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoleSubmit} className="space-y-4 text-xs overflow-y-auto flex-1 min-h-0">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Role Display Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lead Nurse Supervisor, Billing Desk Officer"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  System Role Key (slug) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. nurse_supervisor, billing_officer"
                  value={newRoleKey}
                  onChange={(e) => setNewRoleKey(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Role Description & Operational Mandate
                </label>
                <textarea
                  rows={2}
                  placeholder="Describe duties, reporting hierarchy, and hospital scope..."
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsCreateRoleModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-teal-600 rounded-lg hover:bg-teal-700 cursor-pointer"
                >
                  Create & Configure Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: REASSIGN PERSONNEL ROLE & DEPARTMENTS */}
      {isAssignUserModalOpen && selectedUserForEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-4 sm:p-6 w-full max-w-lg flex flex-col max-h-[calc(100dvh-2rem)] overflow-hidden my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="min-w-0 pr-2">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  Reassign {selectedUserForEdit.name} ({selectedUserForEdit.employeeCode})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Update role assignment and department-level access mapping.
                </p>
              </div>
              <button
                onClick={() => setIsAssignUserModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs overflow-y-auto flex-1 min-h-0 pt-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Assigned Hospital Role
                </label>
                <select
                  value={editUserRoleKey}
                  onChange={(e) => setEditUserRoleKey(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold cursor-pointer"
                >
                  {rolesConfig.map((r) => (
                    <option key={r.roleKey} value={r.roleKey}>
                      {r.roleName} ({r.roleKey})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">
                  Assigned Clinical & Operational Departments
                </label>
                <div className="space-y-1.5 max-h-48 overflow-y-auto p-2 border border-slate-200 rounded-lg bg-slate-50">
                  {HOSPITAL_DEPARTMENTS.map((dept) => {
                    const isChecked = editUserDepts.includes(dept);
                    return (
                      <label key={dept} className="flex items-center gap-2 p-1.5 hover:bg-white rounded cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleUserDept(dept)}
                          className="rounded text-teal-600 focus:ring-teal-500"
                        />
                        <span className="text-xs text-slate-800 font-medium">{dept}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAssignUserModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveUserAssignment}
                  className="px-5 py-2 font-bold text-white bg-teal-600 rounded-lg hover:bg-teal-700 cursor-pointer"
                >
                  Save Mapping
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
