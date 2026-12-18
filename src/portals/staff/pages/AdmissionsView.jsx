import React, { useMemo, useState } from 'react';
import { formatPersonName, formatDoctorDisplayName } from '../../../utils/format.jsx';
import { BedSingle, Eye } from 'lucide-react';
import { Card, PageHeader, StatusBadge, Button, IconButton, SelectField, Modal } from '../components/ui';
import { AdmissionFormModal } from '../components/StaffForms';
import { ADMISSION_STATUSES, todayISO } from '../data/staffMockData';

export function AdmissionsView({ admissions, setAdmissions, patients, onAddActivity }) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [addOpen, setAddOpen] = useState(false);
  const [viewAdmission, setViewAdmission] = useState(null);
  const today = todayISO();

  const filtered = useMemo(
    () => admissions.filter((a) => statusFilter === 'All' || a.status === statusFilter),
    [admissions, statusFilter]
  );

  const metrics = {
    today: admissions.filter((a) => a.admissionDate === today).length,
    pending: admissions.filter((a) => a.status === 'Pending').length,
    inpatients: admissions.filter((a) => a.status === 'Admitted').length,
    dischargesToday: admissions.filter((a) => a.status === 'Discharged').length,
  };

  const handleCreate = (admission) => {
    setAdmissions((prev) => [admission, ...prev]);
    onAddActivity(`Admission created for ${admission.patient} — ${admission.room}.`, 'admission');
    setAddOpen(false);
  };

  const changeStatus = (id, status) => {
    setAdmissions((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    const target = admissions.find((a) => a.id === id);
    if (target && status === 'Discharged') onAddActivity(`Discharge processed for ${target.patient}.`, 'discharge');
    setViewAdmission((prev) => (prev && prev.id === id ? { ...prev, status } : prev));
  };

  return (
    <div>
      <PageHeader
        title="Admissions"
        subtitle={`${filtered.length} of ${admissions.length} records`}
        actions={<Button icon={BedSingle} onClick={() => setAddOpen(true)}>Process Admission</Button>}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Metric label="Today's Admissions" value={metrics.today} />
        <Metric label="Pending Admissions" value={metrics.pending} />
        <Metric label="Current Inpatients" value={metrics.inpatients} />
        <Metric label="Discharges Today" value={metrics.dischargesToday} />
      </div>

      <Card className="p-4 mb-4">
        <SelectField className="sm:w-52" label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="All">All Status</option>
          {ADMISSION_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </SelectField>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[900px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 bg-slate-50 border-b border-slate-100">
                <th className="py-3 px-4 font-semibold">Admission ID</th>
                <th className="py-3 px-4 font-semibold">Patient</th>
                <th className="py-3 px-4 font-semibold">Ward</th>
                <th className="py-3 px-4 font-semibold">Room/Bed</th>
                <th className="py-3 px-4 font-semibold">Department</th>
                <th className="py-3 px-4 font-semibold">Doctor</th>
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                  <td className="py-3 px-4 font-mono text-xs text-slate-500">{a.id}</td>
                  <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">{formatPersonName(a.patient)}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{a.ward}</td>
                  <td className="py-3 px-4 text-slate-500">{a.room}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{a.department}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{formatDoctorDisplayName(a.doctor)}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{a.admissionDate}</td>
                  <td className="py-3 px-4"><StatusBadge status={a.status} /></td>
                  <td className="py-3 px-4 text-right">
                    <IconButton icon={Eye} label="View admission" onClick={() => setViewAdmission(a)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <AdmissionFormModal open={addOpen} onClose={() => setAddOpen(false)} onSubmit={handleCreate} patients={patients} />

      <Modal open={!!viewAdmission} onClose={() => setViewAdmission(null)} title="Admission Details" size="sm">
        {viewAdmission && (
          <div className="space-y-4">
            <div className="space-y-3 text-sm">
              {[
                ['Admission ID', viewAdmission.id],
                ['Patient', formatPersonName(viewAdmission.patient)],
                ['Ward', viewAdmission.ward],
                ['Room/Bed', viewAdmission.room],
                ['Department', viewAdmission.department],
                ['Doctor', formatDoctorDisplayName(viewAdmission.doctor)],
                ['Admission Date', viewAdmission.admissionDate],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between border-b border-slate-50 pb-2 last:border-0">
                  <span className="text-slate-400 text-xs">{label}</span>
                  <span className="font-semibold text-slate-800">{value}</span>
                </div>
              ))}
            </div>
            <SelectField label="Update Status" value={viewAdmission.status} onChange={(e) => changeStatus(viewAdmission.id, e.target.value)}>
              {ADMISSION_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </SelectField>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <Card className="p-4">
      <div className="text-2xl font-extrabold text-slate-900">{value}</div>
      <div className="text-xs font-semibold text-slate-500 mt-1">{label}</div>
    </Card>
  );
}
