import React, { useState } from 'react';
import {
  FileBarChart,
  Download,
  Calendar,
  Users,
  Stethoscope,
  Receipt,
  Activity,
  Clock,
  Printer,
  CheckCircle2,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export const AdminReportsView = () => {
  const {
    patients,
    patientsTotal,
    doctors,
    appointmentCounts,
    auditLogs,
  } = useAdmin();

  const [activeReportTab, setActiveReportTab] = useState('summary');

  // Doctors per specialization, from the backend roster
  const specialtyCounts = Object.entries(
    doctors.reduce((acc, d) => {
      const s = d.Specialization || d.specialization || d.specialty || d.Specialty || 'Not specified';
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);

  const handleExportCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [
        ['Metric', 'Value'],
        ['Total Registered Patients', patientsTotal],
        ['Total Attending Physicians', doctors.length],
        ['Total OPD Appointments', appointmentCounts.total],
        // ponytail: no billing API yet, so revenue isn't exported as a misleading 0
        ['Total Revenue Billed (INR)', 'API pending'],
        ['Total Collections Settled (INR)', 'API pending'],
        ['Export Date', new Date().toISOString()],
      ]
        .map((e) => e.join(','))
        .join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Hospital_Admin_Report_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Hospital Administrative Reports</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
              Operations & Audit Analytics
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Operational summaries, clinical admissions statistics, financial billing breakdown, and activity trails.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors shadow-2xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-300 hover:bg-teal-100 rounded-lg transition-colors shadow-2xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-teal-700" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-4 text-xs font-semibold">
        <button
          onClick={() => setActiveReportTab('summary')}
          className={`pb-2.5 transition-colors cursor-pointer ${
            activeReportTab === 'summary'
              ? 'border-b-2 border-teal-700 text-teal-800'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          Executive Summary
        </button>
        <button
          onClick={() => setActiveReportTab('audit')}
          className={`pb-2.5 transition-colors cursor-pointer ${
            activeReportTab === 'audit'
              ? 'border-b-2 border-teal-700 text-teal-800'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          Administrative Audit Trail ({auditLogs.length})
        </button>
      </div>

      {activeReportTab === 'summary' ? (
        <div className="space-y-6">
          {/* Executive Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-xs font-semibold text-slate-500">Patient Census</div>
              <div className="text-2xl font-bold font-mono text-slate-900 mt-1">{patientsTotal}</div>
              <div className="text-[11px] text-teal-700 mt-1">Live active electronic files</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-xs font-semibold text-slate-500">Active Doctors</div>
              <div className="text-2xl font-bold font-mono text-slate-900 mt-1">{doctors.length}</div>
              <div className="text-[11px] text-sky-700 mt-1">Consulting clinical roster</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-xs font-semibold text-slate-500">Billed Tariffs</div>
              <div className="text-base font-bold text-amber-600 mt-2">API pending</div>
              <div className="text-[11px] text-slate-400 mt-1">Available once the billing API exists</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-xs font-semibold text-slate-500">Collected Revenue</div>
              <div className="text-base font-bold text-amber-600 mt-2">API pending</div>
              <div className="text-[11px] text-slate-400 mt-1">Available once the billing API exists</div>
            </div>
          </div>

          {/* Departmental Workload Breakdown */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Department Operations Census
            </h3>
            <div className="space-y-3">
              {specialtyCounts.length === 0 && (
                <div className="text-xs text-slate-400">No doctors registered yet.</div>
              )}
              {specialtyCounts.map(([name, count]) => (
                <div key={name} className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="font-semibold text-slate-800">{name}</span>
                    <span className="font-mono text-slate-500">{count} Doctors</span>
                  </div>
                  <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-teal-500 h-full rounded-full" style={{ width: `${(count / doctors.length) * 100}%` }}></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Audit Trail View */
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Full System Audit Trail
              </h3>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              Preserved across active session
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {auditLogs.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-400">No admin activity in this session yet.</div>
            )}
            {auditLogs.map((log) => (
              <div key={log.id} className="p-4 text-xs hover:bg-slate-50/60 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{log.action}</span>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {log.category}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">{log.timestamp}</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1">{log.details}</p>
                <div className="text-[10px] text-slate-400 mt-1 font-mono">Actor: {log.actor}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReportsView;
