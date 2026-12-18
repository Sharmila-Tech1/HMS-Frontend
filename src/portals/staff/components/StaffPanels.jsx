import React from 'react';
import { Mail, Phone, Clock, Building2, AlertTriangle, AlertCircle, Info, X, Trash2, Mail as MailIcon, Phone as PhoneIcon, LifeBuoy } from 'lucide-react';
import { Modal, Button } from './ui';
import { STAFF_PROFILE } from '../data/staffMockData';

export function StaffProfileModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Staff Profile" size="sm">
      <div className="flex items-center gap-3 mb-5">
        <span className="w-14 h-14 rounded-full bg-blue-100 text-blue-700 font-bold text-lg flex items-center justify-center shrink-0">
          {STAFF_PROFILE.name.split(' ').map((n) => n[0]).join('')}
        </span>
        <div>
          <div className="text-base font-bold text-slate-900">{STAFF_PROFILE.name}</div>
          <div className="text-sm text-slate-500">{STAFF_PROFILE.role}</div>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-3 text-sm">
        <Row icon={Building2} label="Employee ID" value={STAFF_PROFILE.employeeId} />
        <Row icon={Building2} label="Department" value={STAFF_PROFILE.department} />
        <Row icon={Clock} label="Shift" value={STAFF_PROFILE.shift} />
        <Row icon={Mail} label="Email" value={STAFF_PROFILE.email} />
        <Row icon={Phone} label="Phone" value={STAFF_PROFILE.phone} />
      </dl>

      <div className="mt-5 pt-4 border-t border-slate-100">
        <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Notification Preferences</div>
        <div className="flex flex-col gap-2 text-sm text-slate-600">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" defaultChecked className="accent-blue-600 w-4 h-4" /> Critical alerts (email + in-app)
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" defaultChecked className="accent-blue-600 w-4 h-4" /> Task assignments
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="accent-blue-600 w-4 h-4" /> Daily report summary
          </label>
        </div>
      </div>
    </Modal>
  );
}

function Row({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400 shrink-0">
        <Icon className="w-4 h-4" />
      </span>
      <div className="min-w-0">
        <div className="text-[11px] text-slate-400 font-semibold uppercase tracking-wide">{label}</div>
        <div className="text-slate-800 font-medium truncate">{value}</div>
      </div>
    </div>
  );
}

export function StaffHelpModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Help & Support" size="sm">
      <div className="flex items-center gap-3 mb-4">
        <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
          <LifeBuoy className="w-5 h-5" />
        </span>
        <p className="text-sm text-slate-600">Need help with the Staff Operations Workspace? Reach the internal IT helpdesk below.</p>
      </div>
      <div className="space-y-3 text-sm">
        <div className="flex items-center gap-2 text-slate-700">
          <PhoneIcon className="w-4 h-4 text-slate-400" /> Helpdesk: +91 80 4000 1000 (ext. 220)
        </div>
        <div className="flex items-center gap-2 text-slate-700">
          <MailIcon className="w-4 h-4 text-slate-400" /> support@lunarhospitals.demo
        </div>
      </div>
      <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-400">
        This is a demo build of the Lunar Hospitals Advanced Multispecialty Care Staff Operations Workspace. No real support ticketing is connected.
      </div>
    </Modal>
  );
}

const SEVERITY_META = {
  critical: { icon: AlertTriangle, className: 'text-rose-600 bg-rose-50 border-rose-100' },
  warning: { icon: AlertCircle, className: 'text-amber-600 bg-amber-50 border-amber-100' },
  info: { icon: Info, className: 'text-sky-600 bg-sky-50 border-sky-100' },
};

export function StaffAlertsModal({ open, onClose, alerts, onDismiss }) {
  return (
    <Modal open={open} onClose={onClose} title={`Alerts (${alerts.length})`} size="sm">
      {alerts.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-6">No active alerts. You're all caught up.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {alerts.map((alert) => {
            const meta = SEVERITY_META[alert.severity] || SEVERITY_META.info;
            const Icon = meta.icon;
            return (
              <li key={alert.id} className={`flex items-start gap-2.5 p-3 rounded-lg border ${meta.className}`}>
                <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-snug">{alert.message}</p>
                  <p className="text-[11px] opacity-70 mt-0.5">{alert.time}</p>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss alert"
                  onClick={() => onDismiss(alert.id)}
                  className="p-1 rounded hover:bg-white/60 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
