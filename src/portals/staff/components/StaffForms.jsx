import React, { useEffect, useState } from 'react';
import { Modal, Button, TextField, SelectField, TextAreaField } from './ui';
import {
  DEPARTMENT_NAMES,
  DOCTORS,
  VISIT_TYPES,
  ADMISSION_STATUSES,
  TASK_STATUSES,
  TASK_PRIORITIES,
  todayISO,
} from '../data/staffMockData';

function nextId(prefix) {
  return `${prefix}-${Date.now().toString().slice(-6)}`;
}

// --- Register / Edit Patient -------------------------------------------------

const EMPTY_PATIENT = { name: '', age: '', gender: 'Male', phone: '', department: DEPARTMENT_NAMES[0], visitType: VISIT_TYPES[0], doctor: DOCTORS[0].name };

export function PatientFormModal({ open, onClose, onSubmit, initialValue }) {
  const [form, setForm] = useState(EMPTY_PATIENT);

  useEffect(() => {
    if (open) setForm(initialValue ? { ...initialValue } : EMPTY_PATIENT);
  }, [open, initialValue]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) return;
    onSubmit({
      ...form,
      id: initialValue?.id || nextId('PT'),
      age: Number(form.age) || 0,
      status: initialValue?.status || 'Waiting',
      lastVisit: initialValue?.lastVisit || todayISO(),
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={initialValue ? 'Edit Patient' : 'Register Patient'} size="md"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button form="patient-form" type="submit" disabled={!form.name.trim() || !form.phone.trim()}>{initialValue ? 'Save Changes' : 'Register Patient'}</Button>
      </>}
    >
      <form id="patient-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TextField label="Full Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Ramesh Iyer" />
        <TextField label="Phone" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="10-digit phone number" />
        <TextField label="Age" type="number" min="0" max="120" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
        <SelectField label="Gender" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
          <option>Male</option>
          <option>Female</option>
          <option>Other</option>
        </SelectField>
        <SelectField label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
          {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
        </SelectField>
        <SelectField label="Visit Type" value={form.visitType} onChange={(e) => setForm({ ...form, visitType: e.target.value })}>
          {VISIT_TYPES.map((v) => <option key={v}>{v}</option>)}
        </SelectField>
        <SelectField label="Doctor" className="sm:col-span-2" value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })}>
          {DOCTORS.map((d) => <option key={d.id}>{d.name}</option>)}
        </SelectField>
      </form>
    </Modal>
  );
}

// --- New Appointment ---------------------------------------------------------

const EMPTY_APPOINTMENT = { patient: '', time: '', department: DEPARTMENT_NAMES[0], doctor: DOCTORS[0].name, visitType: VISIT_TYPES[0] };

export function AppointmentFormModal({ open, onClose, onSubmit, patients }) {
  const [form, setForm] = useState(EMPTY_APPOINTMENT);

  useEffect(() => {
    if (open) setForm(EMPTY_APPOINTMENT);
  }, [open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.patient.trim() || !form.time.trim()) return;
    const matched = patients.find((p) => p.name === form.patient);
    onSubmit({ ...form, id: nextId('AP'), patientId: matched?.id || null, status: 'Waiting' });
  };

  return (
    <Modal open={open} onClose={onClose} title="New Appointment" size="md"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button form="appointment-form" type="submit">Create Appointment</Button>
      </>}
    >
      <form id="appointment-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TextField label="Patient Name" required list="patient-options" value={form.patient} onChange={(e) => setForm({ ...form, patient: e.target.value })} placeholder="Search or type patient name" />
        <datalist id="patient-options">
          {patients.map((p) => <option key={p.id} value={p.name} />)}
        </datalist>
        <TextField label="Time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} placeholder="e.g. 02:30 PM" />
        <SelectField label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
          {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
        </SelectField>
        <SelectField label="Doctor" value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })}>
          {DOCTORS.map((d) => <option key={d.id}>{d.name}</option>)}
        </SelectField>
        <SelectField label="Visit Type" className="sm:col-span-2" value={form.visitType} onChange={(e) => setForm({ ...form, visitType: e.target.value })}>
          {VISIT_TYPES.map((v) => <option key={v}>{v}</option>)}
        </SelectField>
      </form>
    </Modal>
  );
}

// --- Task (create / edit) -----------------------------------------------------

const EMPTY_TASK = { title: '', description: '', department: DEPARTMENT_NAMES[0], priority: 'Medium', dueTime: '', assignedStaff: '', status: 'Pending' };

export function TaskFormModal({ open, onClose, onSubmit, initialValue }) {
  const [form, setForm] = useState(EMPTY_TASK);

  useEffect(() => {
    if (open) setForm(initialValue ? { ...initialValue } : EMPTY_TASK);
  }, [open, initialValue]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onSubmit({ ...form, id: initialValue?.id || nextId('TK') });
  };

  return (
    <Modal open={open} onClose={onClose} title={initialValue ? 'Edit Task' : 'Create Task'} size="md"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button form="task-form" type="submit">{initialValue ? 'Save Changes' : 'Create Task'}</Button>
      </>}
    >
      <form id="task-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TextField label="Title" required className="sm:col-span-2" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Restock IV fluids in Ward B" />
        <TextAreaField label="Description" className="sm:col-span-2" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief details for whoever picks this up" />
        <SelectField label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
          {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
        </SelectField>
        <SelectField label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
          {TASK_PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </SelectField>
        <TextField label="Due" required value={form.dueTime} onChange={(e) => setForm({ ...form, dueTime: e.target.value })} placeholder="e.g. Today, 04:00 PM" />
        <TextField label="Assigned Staff" required value={form.assignedStaff} onChange={(e) => setForm({ ...form, assignedStaff: e.target.value })} placeholder="e.g. Ananya Sharma" />
        <SelectField label="Status" className="sm:col-span-2" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </SelectField>
      </form>
    </Modal>
  );
}

// --- Process Admission ---------------------------------------------------------

const EMPTY_ADMISSION = { patient: '', ward: '', room: '', department: DEPARTMENT_NAMES[0], doctor: DOCTORS[0].name, status: 'Pending' };

export function AdmissionFormModal({ open, onClose, onSubmit, patients }) {
  const [form, setForm] = useState(EMPTY_ADMISSION);

  useEffect(() => {
    if (open) setForm(EMPTY_ADMISSION);
  }, [open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.patient.trim() || !form.ward.trim()) return;
    onSubmit({ ...form, id: nextId('AD'), admissionDate: todayISO() });
  };

  return (
    <Modal open={open} onClose={onClose} title="Process Admission" size="md"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button form="admission-form" type="submit">Process Admission</Button>
      </>}
    >
      <form id="admission-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TextField label="Patient Name" required list="admission-patient-options" className="sm:col-span-2" value={form.patient} onChange={(e) => setForm({ ...form, patient: e.target.value })} placeholder="Search or type patient name" />
        <datalist id="admission-patient-options">
          {patients.map((p) => <option key={p.id} value={p.name} />)}
        </datalist>
        <TextField label="Ward" required value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} placeholder="e.g. General Ward B" />
        <TextField label="Room / Bed" required value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="e.g. B-204" />
        <SelectField label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
          {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
        </SelectField>
        <SelectField label="Doctor" value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })}>
          {DOCTORS.map((d) => <option key={d.id}>{d.name}</option>)}
        </SelectField>
        <SelectField label="Status" className="sm:col-span-2" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          {ADMISSION_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </SelectField>
      </form>
    </Modal>
  );
}
