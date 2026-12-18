import React, { useMemo, useState } from 'react';
import { FileBarChart2, Download } from 'lucide-react';
import { Card, PageHeader, Button, SelectField, TextField, EmptyState } from '../components/ui';
import { BarChart } from '../components/MiniCharts';
import { DEPARTMENT_NAMES, DEPARTMENT_OVERVIEW } from '../data/staffMockData';

const REPORT_TYPES = ['Daily Operations', 'Patient Activity', 'Appointments', 'OPD', 'Admissions / Discharges', 'Task Completion'];

// Daily Operations rows already represent one entry per department, each carrying
// its own patient count — every other report type has one row per record, so counting
// occurrences per department is what produces a meaningful bar chart there.
function buildChartData(type, rows) {
  if (type === 'Daily Operations') {
    return rows.map((r) => ({ label: r.Department, value: r["Today's Patients"] }));
  }
  const counts = {};
  rows.forEach((r) => {
    const key = r.Department || 'Other';
    counts[key] = (counts[key] || 0) + 1;
  });
  return Object.entries(counts).map(([label, value]) => ({ label, value }));
}

function buildReport(type, { patients, appointments, opdQueue, admissions, tasks }, deptFilter) {
  const inDept = (v) => deptFilter === 'All' || v === deptFilter;

  switch (type) {
    case 'Patient Activity':
      return patients.filter((p) => inDept(p.department)).map((p) => ({
        'Patient ID': p.id, Name: p.name, Department: p.department, 'Visit Type': p.visitType, Status: p.status, 'Last Visit': p.lastVisit,
      }));
    case 'Appointments':
      return appointments.filter((a) => inDept(a.department)).map((a) => ({
        'Appointment ID': a.id, Time: a.time, Patient: a.patient, Department: a.department, Doctor: a.doctor, Status: a.status,
      }));
    case 'OPD':
      return opdQueue.filter((o) => inDept(o.department)).map((o) => ({
        Token: o.token, Patient: o.patient, Department: o.department, Doctor: o.doctor, 'Wait Time': o.waitTime, Status: o.status,
      }));
    case 'Admissions / Discharges':
      return admissions.filter((a) => inDept(a.department)).map((a) => ({
        'Admission ID': a.id, Patient: a.patient, Ward: a.ward, Department: a.department, Date: a.admissionDate, Status: a.status,
      }));
    case 'Task Completion':
      return tasks.filter((t) => inDept(t.department)).map((t) => ({
        Task: t.title, Department: t.department, Priority: t.priority, 'Assigned Staff': t.assignedStaff, Due: t.dueTime, Status: t.status,
      }));
    case 'Daily Operations':
    default:
      return DEPARTMENT_OVERVIEW.filter((d) => inDept(d.name)).map((d) => ({
        Department: d.name, "Today's Patients": d.todayPatients, 'Pending Tasks': d.pendingTasks, 'Assigned Staff': d.assignedStaff, Status: d.status,
      }));
  }
}

function toCSV(rows) {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escape = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))];
  return lines.join('\n');
}

function downloadCSV(filename, rows) {
  const csv = toCSV(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function ReportsView({ patients, appointments, opdQueue, admissions, tasks }) {
  const [type, setType] = useState(REPORT_TYPES[0]);
  const [deptFilter, setDeptFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [rows, setRows] = useState(() => buildReport(REPORT_TYPES[0], { patients, appointments, opdQueue, admissions, tasks }, 'All'));
  const [generatedFor, setGeneratedFor] = useState(REPORT_TYPES[0]);

  const chartData = useMemo(() => buildChartData(generatedFor, rows).slice(0, 8), [generatedFor, rows]);

  const handleGenerate = () => {
    const result = buildReport(type, { patients, appointments, opdQueue, admissions, tasks }, deptFilter);
    setRows(result);
    setGeneratedFor(type);
  };

  const columns = rows[0] ? Object.keys(rows[0]) : [];

  return (
    <div>
      <PageHeader title="Reports & Analytics" subtitle="Generate operational reports and export as CSV" />

      <Card className="p-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-end">
          <SelectField label="Report Type" value={type} onChange={(e) => setType(e.target.value)}>
            {REPORT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </SelectField>
          <SelectField label="Department" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
            <option value="All">All Departments</option>
            {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
          </SelectField>
          <TextField label="From" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <TextField label="To" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <Button icon={FileBarChart2} onClick={handleGenerate}>Generate Report</Button>
        </div>
        <p className="text-xs text-slate-400 mt-3">Report Type and Department filter live demo data immediately. Date range is for reference only — this demo session only holds today's records.</p>
      </Card>

      <Card className="p-4 sm:p-5 mb-6">
        <h3 className="text-sm font-bold text-slate-900 mb-4">{generatedFor} — by Department</h3>
        {chartData.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">No data for this report.</p>
        ) : (
          <BarChart data={chartData} />
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">{generatedFor} — {rows.length} records</h3>
          <Button size="sm" variant="secondary" icon={Download} onClick={() => downloadCSV(`${generatedFor.toLowerCase().replace(/[\s/]+/g, '-')}.csv`, rows)} disabled={rows.length === 0}>
            Export CSV
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 bg-slate-50 border-b border-slate-100">
                {columns.map((c) => <th key={c} className="py-3 px-4 font-semibold whitespace-nowrap">{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyState message="No data for this report." />}
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                  {columns.map((c) => <td key={c} className="py-2.5 px-4 text-slate-600 whitespace-nowrap">{String(row[c])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
