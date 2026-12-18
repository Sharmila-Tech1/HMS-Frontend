import React, { useState } from 'react';
import { History, Shield, Filter, Search, Clock } from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';

export const AuditLogsView = () => {
  const { auditLogs } = useHMS();
  const [filterCat, setFilterCat] = useState('All');

  const filtered = auditLogs.filter(
    (log) => filterCat === 'All' || log.category === filterCat
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Hospital Audit & Security Trail</h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
              {auditLogs.length} Events Logged · Lunar Hospitals
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Immutable chronological audit log of patient intake, physician roster updates, bed assignments, and RBAC policy changes across Lunar Hospitals.
          </p>
        </div>

        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 self-start sm:self-auto shadow-2xs"
        >
          <option value="All">All Categories</option>
          <option value="RBAC">RBAC & Department Mapping</option>
          <option value="Patient">Patient Intake</option>
          <option value="Doctor">Doctor Rostering</option>
          <option value="Ward">Ward Operations</option>
          <option value="Security">Security & Access</option>
          <option value="Clinical">Clinical OPD</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="divide-y divide-slate-100 text-xs">
          {filtered.map((log) => (
            <div key={log.id} className="p-4 hover:bg-slate-50/60 flex items-start gap-3.5 transition-colors">
              <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700 shrink-0 mt-0.5">
                <Clock className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{log.action}</span>
                    <span className="text-[10px] font-mono px-2 py-0.2 rounded bg-slate-100 text-slate-700">
                      {log.category}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">{log.timestamp}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{log.details}</p>
                <div className="text-[10px] text-slate-400 mt-1.5 flex items-center gap-2">
                  <span>Actor: <strong className="text-slate-700">{log.actor}</strong></span>
                  <span>·</span>
                  <span>Role: <strong className="text-teal-700">{log.role}</strong></span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
