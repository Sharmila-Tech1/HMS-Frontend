import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../../utils/cn';

// Shared, staff-portal-local UI primitives. Kept separate from the public
// site's dark/glass design system — this portal uses a light enterprise look.

export function Card({ className, children, ...props }) {
  return (
    <div className={cn('bg-white rounded-2xl border border-slate-200 shadow-sm', className)} {...props}>
      {children}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const STATUS_STYLES = {
  // appointment / OPD / patient
  Waiting: 'bg-amber-50 text-amber-700 border-amber-200',
  'Checked In': 'bg-sky-50 text-sky-700 border-sky-200',
  'In Consultation': 'bg-blue-50 text-blue-700 border-blue-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  // admissions
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Admitted: 'bg-blue-50 text-blue-700 border-blue-200',
  'Discharge Pending': 'bg-orange-50 text-orange-700 border-orange-200',
  Discharged: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  // tasks
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  // department status
  Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Busy: 'bg-amber-50 text-amber-700 border-amber-200',
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function StatusBadge({ status, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap',
        STATUS_STYLES[status] || 'bg-slate-50 text-slate-600 border-slate-200',
        className
      )}
    >
      {status}
    </span>
  );
}

const PRIORITY_STYLES = {
  Low: 'bg-slate-50 text-slate-600 border-slate-200',
  Medium: 'bg-sky-50 text-sky-700 border-sky-200',
  High: 'bg-amber-50 text-amber-700 border-amber-200',
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function PriorityBadge({ priority }) {
  return (
    <span className={cn('inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap', PRIORITY_STYLES[priority] || PRIORITY_STYLES.Low)}>
      {priority}
    </span>
  );
}

export function Button({ className, variant = 'primary', size = 'md', icon: Icon, children, ...props }) {
  const variants = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 border border-blue-600',
    secondary: 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-300',
    outline: 'bg-transparent text-blue-700 hover:bg-blue-50 border border-blue-200',
    ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 border border-transparent',
    danger: 'bg-white text-rose-700 hover:bg-rose-50 border border-rose-200',
  };
  const sizes = {
    sm: 'text-xs px-2.5 py-1.5 gap-1.5',
    md: 'text-sm px-3.5 py-2 gap-2',
  };
  return (
    <button
      type="button"
      className={cn('inline-flex items-center justify-center font-semibold rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400/50 disabled:opacity-50 disabled:pointer-events-none cursor-pointer', variants[variant], sizes[size], className)}
      {...props}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" />}
      {children}
    </button>
  );
}

export function IconButton({ className, icon: Icon, label, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn('inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400/50 cursor-pointer', className)}
      {...props}
    >
      <Icon className="w-4 h-4" />
    </button>
  );
}

export function TextField({ label, className, ...props }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label && <span className="font-semibold text-slate-700">{label}</span>}
      <input
        className={cn('w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400', className)}
        {...props}
      />
    </label>
  );
}

export function TextAreaField({ label, className, ...props }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label && <span className="font-semibold text-slate-700">{label}</span>}
      <textarea
        className={cn('w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400', className)}
        {...props}
      />
    </label>
  );
}

export function SelectField({ label, className, children, ...props }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label && <span className="font-semibold text-slate-700">{label}</span>}
      <select
        className={cn('w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400', className)}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

export function EmptyState({ message = 'Nothing to show here yet.' }) {
  return (
    <tr>
      <td colSpan={12} className="text-center text-sm text-slate-400 py-10">
        {message}
      </td>
    </tr>
  );
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    dialogRef.current?.focus();
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const sizes = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn('w-full bg-white rounded-2xl border border-slate-200 shadow-xl max-h-[90vh] flex flex-col focus:outline-none', sizes[size])}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <IconButton icon={X} label="Close dialog" onClick={onClose} />
        </div>
        <div className="px-5 py-4 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">{footer}</div>}
      </div>
    </div>
  );
}
