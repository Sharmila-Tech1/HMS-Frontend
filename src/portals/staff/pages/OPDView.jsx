import React, { useState } from 'react';
import { LogIn, ArrowRightCircle, CheckCircle2, Eye } from 'lucide-react';
import { Card, PageHeader, StatusBadge, IconButton, Modal } from '../components/ui';
import { OPD_STATUSES } from '../data/staffMockData';

const NEXT_STATUS = { Waiting: 'Checked In', 'Checked In': 'In Consultation', 'In Consultation': 'Completed' };
const NEXT_ACTION_META = {
  Waiting: { icon: LogIn, label: 'Check in' },
  'Checked In': { icon: ArrowRightCircle, label: 'Move to consultation' },
  'In Consultation': { icon: CheckCircle2, label: 'Mark completed' },
};

export function OPDView({ opdQueue, setOpdQueue, onAddActivity }) {
  const [viewEntry, setViewEntry] = useState(null);

  const advance = (entry) => {
    const next = NEXT_STATUS[entry.status];
    if (!next) return;
    setOpdQueue((prev) => prev.map((o) => (o.id === entry.id ? { ...o, status: next, waitTime: next === 'Waiting' ? o.waitTime : '—' } : o)));
    onAddActivity(`${entry.patient} moved to "${next}" in OPD queue.`, 'checkin');
  };

  return (
    <div>
      <PageHeader title="OPD Queue" subtitle="Live outpatient queue across departments" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {OPD_STATUSES.map((status) => (
          <Card key={status} className="p-4">
            <div className="text-2xl font-extrabold text-slate-900">{opdQueue.filter((o) => o.status === status).length}</div>
            <div className="text-xs font-semibold text-slate-500 mt-1">{status}</div>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[820px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 bg-slate-50 border-b border-slate-100">
                <th className="py-3 px-4 font-semibold">Token</th>
                <th className="py-3 px-4 font-semibold">Patient</th>
                <th className="py-3 px-4 font-semibold">Department</th>
                <th className="py-3 px-4 font-semibold">Doctor</th>
                <th className="py-3 px-4 font-semibold">Arrival</th>
                <th className="py-3 px-4 font-semibold">Wait Time</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {opdQueue.map((o) => {
                const action = NEXT_ACTION_META[o.status];
                return (
                  <tr key={o.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-blue-700">{o.token}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">{o.patient}</td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{o.department}</td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{o.doctor}</td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{o.arrivalTime}</td>
                    <td className="py-3 px-4 text-slate-500">{o.waitTime}</td>
                    <td className="py-3 px-4"><StatusBadge status={o.status} /></td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        {action && <IconButton icon={action.icon} label={action.label} onClick={() => advance(o)} />}
                        <IconButton icon={Eye} label="View patient" onClick={() => setViewEntry(o)} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!viewEntry} onClose={() => setViewEntry(null)} title="OPD Entry" size="sm">
        {viewEntry && (
          <div className="space-y-3 text-sm">
            {[
              ['Token', viewEntry.token],
              ['Patient', viewEntry.patient],
              ['Department', viewEntry.department],
              ['Doctor', viewEntry.doctor],
              ['Arrival Time', viewEntry.arrivalTime],
              ['Wait Time', viewEntry.waitTime],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between border-b border-slate-50 pb-2 last:border-0">
                <span className="text-slate-400 text-xs">{label}</span>
                <span className="font-semibold text-slate-800">{value}</span>
              </div>
            ))}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-xs">Status</span>
              <StatusBadge status={viewEntry.status} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
