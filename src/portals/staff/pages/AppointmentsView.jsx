import React, { useMemo, useState } from 'react';
import { Search, CalendarPlus, LogIn, CheckCircle2, XCircle, Eye } from 'lucide-react';
import { Card, PageHeader, StatusBadge, Button, IconButton, SelectField, Modal, EmptyState } from '../components/ui';
import { AppointmentFormModal } from '../components/StaffForms';
import { DEPARTMENT_NAMES, DOCTORS } from '../data/staffMockData';

export function AppointmentsView({ appointments, setAppointments, patients, searchQuery, setSearchQuery, onAddActivity }) {
  const [deptFilter, setDeptFilter] = useState('All');
  const [doctorFilter, setDoctorFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [addOpen, setAddOpen] = useState(false);
  const [viewAppointment, setViewAppointment] = useState(null);

  const filtered = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return appointments.filter((a) => {
      const matchesQuery = !q || a.patient.toLowerCase().includes(q) || a.id.toLowerCase().includes(q);
      const matchesDept = deptFilter === 'All' || a.department === deptFilter;
      const matchesDoctor = doctorFilter === 'All' || a.doctor === doctorFilter;
      const matchesStatus = statusFilter === 'All' || a.status === statusFilter;
      return matchesQuery && matchesDept && matchesDoctor && matchesStatus;
    });
  }, [appointments, searchQuery, deptFilter, doctorFilter, statusFilter]);

  const updateStatus = (id, status) => {
    setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    const target = appointments.find((a) => a.id === id);
    if (target) onAddActivity(`${target.patient}'s appointment marked ${status.toLowerCase()}.`, 'checkin');
  };

  const handleCreate = (appointment) => {
    setAppointments((prev) => [appointment, ...prev]);
    onAddActivity(`New appointment created for ${appointment.patient} at ${appointment.time}.`, 'checkin');
    setAddOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Appointments"
        subtitle={`${filtered.length} of ${appointments.length} appointments`}
        actions={<Button icon={CalendarPlus} onClick={() => setAddOpen(true)}>New Appointment</Button>}
      />

      <Card className="p-4 mb-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by patient or appointment ID"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400"
            />
          </div>
          <SelectField className="sm:w-44" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
            <option value="All">All Departments</option>
            {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
          </SelectField>
          <SelectField className="sm:w-52" value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)}>
            <option value="All">All Doctors</option>
            {DOCTORS.map((d) => <option key={d.id}>{d.name}</option>)}
          </SelectField>
          <SelectField className="sm:w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Status</option>
            <option>Waiting</option>
            <option>Checked In</option>
            <option>In Consultation</option>
            <option>Completed</option>
            <option>Cancelled</option>
          </SelectField>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[900px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 bg-slate-50 border-b border-slate-100">
                <th className="py-3 px-4 font-semibold">Time</th>
                <th className="py-3 px-4 font-semibold">Patient</th>
                <th className="py-3 px-4 font-semibold">Doctor</th>
                <th className="py-3 px-4 font-semibold">Department</th>
                <th className="py-3 px-4 font-semibold">Type</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <EmptyState message="No appointments match your filters." />}
              {filtered.map((a) => (
                <tr key={a.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                  <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">{a.time}</td>
                  <td className="py-3 px-4 text-slate-800 font-medium whitespace-nowrap">{a.patient}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{a.doctor}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{a.department}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{a.visitType}</td>
                  <td className="py-3 px-4"><StatusBadge status={a.status} /></td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1">
                      {a.status === 'Waiting' && <IconButton icon={LogIn} label="Check in" onClick={() => updateStatus(a.id, 'Checked In')} />}
                      {(a.status === 'Checked In' || a.status === 'In Consultation') && <IconButton icon={CheckCircle2} label="Mark completed" onClick={() => updateStatus(a.id, 'Completed')} />}
                      {a.status !== 'Completed' && a.status !== 'Cancelled' && <IconButton icon={XCircle} label="Cancel appointment" onClick={() => updateStatus(a.id, 'Cancelled')} />}
                      <IconButton icon={Eye} label="View appointment" onClick={() => setViewAppointment(a)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <AppointmentFormModal open={addOpen} onClose={() => setAddOpen(false)} onSubmit={handleCreate} patients={patients} />

      <Modal open={!!viewAppointment} onClose={() => setViewAppointment(null)} title="Appointment Details" size="sm">
        {viewAppointment && (
          <div className="space-y-3 text-sm">
            <Row label="Appointment ID" value={viewAppointment.id} />
            <Row label="Patient" value={viewAppointment.patient} />
            <Row label="Time" value={viewAppointment.time} />
            <Row label="Department" value={viewAppointment.department} />
            <Row label="Doctor" value={viewAppointment.doctor} />
            <Row label="Visit Type" value={viewAppointment.visitType} />
            <Row label="Status" value={<StatusBadge status={viewAppointment.status} />} />
          </div>
        )}
      </Modal>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-50 pb-2 last:border-0">
      <span className="text-slate-400 text-xs">{label}</span>
      <span className="font-semibold text-slate-800">{value}</span>
    </div>
  );
}
