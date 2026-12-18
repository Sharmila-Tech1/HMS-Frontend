import React from 'react';
import {
  Users,
  CalendarClock,
  ListChecks,
  BedDouble,
  LogOut as DischargeIcon,
  Stethoscope,
  Siren,
  Inbox,
  UserPlus,
  CalendarPlus,
  ClipboardCheck,
  ListPlus,
  BedSingle,
  FileBarChart2,
  AlertTriangle,
  AlertCircle,
  Info,
} from 'lucide-react';
import { Card, PageHeader, StatusBadge, Button } from '../components/ui';
import { STAFF_PROFILE, todayISO } from '../data/staffMockData';

function StatCard({ icon: Icon, label, value, hint, tone = 'blue' }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <Card className="p-4 flex items-start gap-3">
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tones[tone]}`}>
        <Icon className="w-5 h-5" />
      </span>
      <div className="min-w-0">
        <div className="text-2xl font-extrabold text-slate-900 leading-none">{value}</div>
        <div className="text-xs font-semibold text-slate-500 mt-1.5">{label}</div>
        {hint && <div className="text-[11px] text-slate-400 mt-0.5">{hint}</div>}
      </div>
    </Card>
  );
}

const SEVERITY_META = {
  critical: { icon: AlertTriangle, className: 'text-rose-600 bg-rose-50 border-rose-100' },
  warning: { icon: AlertCircle, className: 'text-amber-600 bg-amber-50 border-amber-100' },
  info: { icon: Info, className: 'text-sky-600 bg-sky-50 border-sky-100' },
};

export function DashboardView({ patients, appointments, opdQueue, admissions, tasks, alerts, activities, onDismissAlert, onNavigate, quickActions }) {
  const today = todayISO();
  const patientsToday = patients.filter((p) => p.lastVisit === today).length;
  const admissionsToday = admissions.filter((a) => a.admissionDate === today).length;
  const dischargesToday = admissions.filter((a) => a.status === 'Discharged').length;
  const opdVisits = opdQueue.length;
  const emergencyCases = patients.filter((p) => p.visitType === 'Emergency').length;
  const pendingTasks = tasks.filter((t) => t.status === 'Pending' || t.status === 'Overdue').length;
  const pendingRequests = admissions.filter((a) => a.status === 'Pending' || a.status === 'Discharge Pending').length;

  const firstName = STAFF_PROFILE.name.split(' ')[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  return (
    <div>
      <PageHeader
        title={`${greeting}, ${firstName}`}
        subtitle="Here's your hospital operations overview for today."
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Users} label="Patients Today" value={patientsToday} hint={`${patients.length} total on record`} tone="blue" />
        <StatCard icon={CalendarClock} label="Appointments" value={appointments.length} hint={`${appointments.filter((a) => a.status === 'Waiting').length} waiting`} tone="blue" />
        <StatCard icon={ListChecks} label="Pending Tasks" value={pendingTasks} hint={`${tasks.filter((t) => t.status === 'Overdue').length} overdue`} tone="amber" />
        <StatCard icon={BedDouble} label="Admissions" value={admissionsToday} hint={`${admissions.filter((a) => a.status === 'Admitted').length} currently admitted`} tone="emerald" />
        <StatCard icon={DischargeIcon} label="Discharges" value={dischargesToday} hint={`${admissions.filter((a) => a.status === 'Discharge Pending').length} pending`} tone="slate" />
        <StatCard icon={Stethoscope} label="OPD Visits" value={opdVisits} hint={`${opdQueue.filter((o) => o.status === 'Waiting').length} in queue`} tone="blue" />
        <StatCard icon={Siren} label="Emergency Cases" value={emergencyCases} hint="Active today" tone="rose" />
        <StatCard icon={Inbox} label="Pending Requests" value={pendingRequests} hint="Bed / discharge related" tone="amber" />
      </div>

      <Card className="p-4 sm:p-5 mb-6">
        <h3 className="text-sm font-bold text-slate-900 mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <QuickActionButton icon={UserPlus} label="Register Patient" onClick={quickActions.registerPatient} />
          <QuickActionButton icon={CalendarPlus} label="New Appointment" onClick={quickActions.newAppointment} />
          <QuickActionButton icon={ClipboardCheck} label="Check In Patient" onClick={() => onNavigate('opd')} />
          <QuickActionButton icon={ListPlus} label="Create Task" onClick={quickActions.createTask} />
          <QuickActionButton icon={BedSingle} label="Process Admission" onClick={quickActions.processAdmission} />
          <QuickActionButton icon={FileBarChart2} label="Generate Report" onClick={() => onNavigate('reports')} />
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">Today's Appointments</h3>
            <Button size="sm" variant="ghost" onClick={() => onNavigate('appointments')}>View all</Button>
          </div>
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
                  <th className="py-2 px-1 font-semibold">Time</th>
                  <th className="py-2 px-1 font-semibold">Patient</th>
                  <th className="py-2 px-1 font-semibold">Department</th>
                  <th className="py-2 px-1 font-semibold">Doctor</th>
                  <th className="py-2 px-1 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {appointments.slice(0, 6).map((a) => (
                  <tr key={a.id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 px-1 font-semibold text-slate-700 whitespace-nowrap">{a.time}</td>
                    <td className="py-2.5 px-1 text-slate-700">{a.patient}</td>
                    <td className="py-2.5 px-1 text-slate-500">{a.department}</td>
                    <td className="py-2.5 px-1 text-slate-500 whitespace-nowrap">{a.doctor}</td>
                    <td className="py-2.5 px-1"><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Alerts</h3>
          {alerts.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">No active alerts.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {alerts.slice(0, 5).map((alert) => {
                const meta = SEVERITY_META[alert.severity] || SEVERITY_META.info;
                const Icon = meta.icon;
                return (
                  <li key={alert.id} className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs ${meta.className}`}>
                    <Icon className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span className="flex-1 leading-snug font-medium">{alert.message}</span>
                    <button type="button" onClick={() => onDismissAlert(alert.id)} className="opacity-60 hover:opacity-100 cursor-pointer font-bold">×</button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mt-6">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">Task Overview</h3>
            <Button size="sm" variant="ghost" onClick={() => onNavigate('tasks')}>View all</Button>
          </div>
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-sm min-w-[480px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
                  <th className="py-2 px-1 font-semibold">Task</th>
                  <th className="py-2 px-1 font-semibold">Department</th>
                  <th className="py-2 px-1 font-semibold">Due</th>
                  <th className="py-2 px-1 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {tasks.slice(0, 5).map((t) => (
                  <tr key={t.id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 px-1 text-slate-700 max-w-[180px] truncate">{t.title}</td>
                    <td className="py-2.5 px-1 text-slate-500">{t.department}</td>
                    <td className="py-2.5 px-1 text-slate-500 whitespace-nowrap">{t.dueTime}</td>
                    <td className="py-2.5 px-1"><StatusBadge status={t.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Recent Activity</h3>
          <ul className="flex flex-col gap-3">
            {activities.slice(0, 6).map((a) => (
              <li key={a.id} className="flex items-start gap-2.5 text-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0" />
                <span className="flex-1 text-slate-600">{a.message}</span>
                <span className="text-[11px] text-slate-400 whitespace-nowrap">{a.time}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function QuickActionButton({ icon: Icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-2 p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/60 transition-colors cursor-pointer text-center"
    >
      <span className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
        <Icon className="w-4.5 h-4.5" />
      </span>
      <span className="text-xs font-semibold text-slate-700 leading-tight">{label}</span>
    </button>
  );
}
