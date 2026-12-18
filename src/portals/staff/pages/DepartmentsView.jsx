import React from 'react';
import { Users, ListChecks, UserCog } from 'lucide-react';
import { Card, PageHeader, StatusBadge } from '../components/ui';
import { DEPARTMENT_OVERVIEW } from '../data/staffMockData';

export function DepartmentsView() {
  return (
    <div>
      <PageHeader title="Departments" subtitle="Operational overview across hospital departments" />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {DEPARTMENT_OVERVIEW.map((dept) => (
          <Card key={dept.id} className="p-4 sm:p-5">
            <div className="flex items-start justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">{dept.name}</h3>
              <StatusBadge status={dept.status} />
            </div>
            <p className="text-xs text-slate-500 mb-4 leading-snug min-h-[32px]">{dept.currentActivity}</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat icon={Users} value={dept.todayPatients} label="Patients" />
              <Stat icon={ListChecks} value={dept.pendingTasks} label="Tasks" />
              <Stat icon={UserCog} value={dept.assignedStaff} label="Staff" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Stat({ icon: Icon, value, label }) {
  return (
    <div className="bg-slate-50 rounded-lg py-2.5">
      <Icon className="w-3.5 h-3.5 text-slate-400 mx-auto mb-1" />
      <div className="text-sm font-bold text-slate-800">{value}</div>
      <div className="text-[10px] text-slate-400 font-semibold uppercase">{label}</div>
    </div>
  );
}
