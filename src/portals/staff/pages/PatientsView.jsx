import React, { useMemo, useState } from 'react';
import { Search, UserPlus, Eye, Pencil, History, ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, PageHeader, StatusBadge, Button, IconButton, TextField, SelectField, Modal, EmptyState } from '../components/ui';
import { PatientFormModal } from '../components/StaffForms';
import { DEPARTMENT_NAMES } from '../data/staffMockData';

const PAGE_SIZE = 6;

export function PatientsView({ patients, setPatients, searchQuery, setSearchQuery, onAddActivity }) {
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [editPatient, setEditPatient] = useState(null);
  const [viewPatient, setViewPatient] = useState(null);
  const [historyPatient, setHistoryPatient] = useState(null);

  const filtered = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return patients.filter((p) => {
      const matchesQuery = !q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || p.phone.includes(q);
      const matchesDept = deptFilter === 'All' || p.department === deptFilter;
      const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
      return matchesQuery && matchesDept && matchesStatus;
    });
  }, [patients, searchQuery, deptFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleAddOrEdit = (patient) => {
    setPatients((prev) => {
      const exists = prev.some((p) => p.id === patient.id);
      return exists ? prev.map((p) => (p.id === patient.id ? patient : p)) : [patient, ...prev];
    });
    onAddActivity(editPatient ? `Patient ${patient.name} updated.` : `Patient ${patient.name} registered under ${patient.department}.`, 'registration');
    setAddOpen(false);
    setEditPatient(null);
  };

  return (
    <div>
      <PageHeader
        title="Patients"
        subtitle={`${filtered.length} of ${patients.length} patients`}
        actions={<Button icon={UserPlus} onClick={() => setAddOpen(true)}>Add Patient</Button>}
      />

      <Card className="p-4 mb-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              placeholder="Search by name, ID or phone"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400"
            />
          </div>
          <SelectField className="sm:w-48" value={deptFilter} onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }}>
            <option value="All">All Departments</option>
            {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
          </SelectField>
          <SelectField className="sm:w-44" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="All">All Status</option>
            <option>Waiting</option>
            <option>Checked In</option>
            <option>In Consultation</option>
            <option>Completed</option>
          </SelectField>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[900px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 bg-slate-50 border-b border-slate-100">
                <th className="py-3 px-4 font-semibold">Patient ID</th>
                <th className="py-3 px-4 font-semibold">Name</th>
                <th className="py-3 px-4 font-semibold">Age</th>
                <th className="py-3 px-4 font-semibold">Gender</th>
                <th className="py-3 px-4 font-semibold">Phone</th>
                <th className="py-3 px-4 font-semibold">Department</th>
                <th className="py-3 px-4 font-semibold">Doctor</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Last Visit</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyState message="No patients match your search or filters." />}
              {pageItems.map((p) => (
                <tr key={p.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                  <td className="py-3 px-4 font-mono text-xs text-slate-500">{p.id}</td>
                  <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">{p.name}</td>
                  <td className="py-3 px-4 text-slate-500">{p.age}</td>
                  <td className="py-3 px-4 text-slate-500">{p.gender}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{p.phone}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{p.department}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{p.doctor}</td>
                  <td className="py-3 px-4"><StatusBadge status={p.status} /></td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{p.lastVisit}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1">
                      <IconButton icon={Eye} label="View patient" onClick={() => setViewPatient(p)} />
                      <IconButton icon={Pencil} label="Edit patient" onClick={() => setEditPatient(p)} />
                      <IconButton icon={History} label="View history" onClick={() => setHistoryPatient(p)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
            <span className="text-xs text-slate-500">Page {page} of {totalPages}</span>
            <div className="flex items-center gap-1.5">
              <IconButton icon={ChevronLeft} label="Previous page" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="disabled:opacity-30" />
              <IconButton icon={ChevronRight} label="Next page" disabled={page === totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="disabled:opacity-30" />
            </div>
          </div>
        )}
      </Card>

      <PatientFormModal open={addOpen} onClose={() => setAddOpen(false)} onSubmit={handleAddOrEdit} />
      <PatientFormModal open={!!editPatient} onClose={() => setEditPatient(null)} onSubmit={handleAddOrEdit} initialValue={editPatient} />

      <Modal open={!!viewPatient} onClose={() => setViewPatient(null)} title="Patient Details" size="md">
        {viewPatient && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-lg font-bold text-slate-900">{viewPatient.name}</div>
                <div className="text-xs text-slate-500 font-mono">{viewPatient.id}</div>
              </div>
              <StatusBadge status={viewPatient.status} />
            </div>

            <Section title="Demographics">
              <Field label="Age" value={viewPatient.age} />
              <Field label="Gender" value={viewPatient.gender} />
            </Section>
            <Section title="Contact">
              <Field label="Phone" value={viewPatient.phone} />
            </Section>
            <Section title="Current Visit">
              <Field label="Department" value={viewPatient.department} />
              <Field label="Doctor" value={viewPatient.doctor} />
              <Field label="Visit Type" value={viewPatient.visitType} />
              <Field label="Last Visit" value={viewPatient.lastVisit} />
            </Section>
          </div>
        )}
      </Modal>

      <Modal open={!!historyPatient} onClose={() => setHistoryPatient(null)} title="Visit History" size="sm">
        {historyPatient && (
          <ul className="space-y-3">
            {buildHistory(historyPatient).map((h, i) => (
              <li key={i} className="flex items-start gap-3 text-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0" />
                <div>
                  <div className="font-semibold text-slate-800">{h.label}</div>
                  <div className="text-xs text-slate-500">{h.date} • {h.department}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">{title}</div>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="text-sm font-semibold text-slate-800">{value}</div>
    </div>
  );
}

function buildHistory(patient) {
  return [
    { label: `${patient.visitType} — ${patient.status}`, date: patient.lastVisit, department: patient.department },
    { label: 'Routine Checkup', date: '2026-08-30', department: patient.department },
    { label: 'Registered as patient', date: '2026-06-14', department: patient.department },
  ];
}
