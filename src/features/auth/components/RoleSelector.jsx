import React from 'react';

const roles = [
  { id: 'patient', label: 'PATIENT' },
  { id: 'doctor', label: 'DOCTOR' },
  { id: 'staff', label: 'STAFF' },
  { id: 'pharmacist', label: 'PHARMACIST' }
];

const RoleSelector = ({ selectedRole, onRoleChange }) => {
  return (
    <div className="mb-0">
      <label className="block text-sm font-bold text-gray-700 mb-3 uppercase tracking-wider text-center">
        Select Your Role
      </label>
      {/* Added justify-center to align buttons in the middle */}
      <div className="flex flex-nowrap justify-center gap-2 overflow-x-auto pb-2 scrollbar-hide whitespace-nowrap">
        {roles.map((role) => (
          <button
            key={role.id}
            type="button"
            onClick={() => onRoleChange(role.id)}
            className={`px-3 py-2 text-xs font-bold rounded-full transition-colors border ${
              selectedRole === role.id
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white text-gray-600 border-gray-200 hover:border-teal-700 hover:text-teal-700'
            }`}
          >
            {role.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default RoleSelector;