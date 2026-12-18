// Central status -> visual tone map so every table/badge in the portal agrees
// on what "amber" or "rose" means. Add new statuses here, not inline in JSX.
const TONE = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_TONE = {
  New: 'sky',
  'Pending Review': 'amber',
  'Partially Dispensed': 'amber',
  Dispensed: 'emerald',
  Cancelled: 'rose',
  'On Hold': 'slate',

  'In Stock': 'emerald',
  'Low Stock': 'amber',
  'Out of Stock': 'rose',
  'Expiring Soon': 'amber',
  Expired: 'rose',
  Active: 'emerald',

  Draft: 'slate',
  'Pending Approval': 'amber',
  Approved: 'emerald',
  Ordered: 'sky',
  'In Progress': 'sky',
  'Partially Received': 'amber',
  Received: 'emerald',

  Requested: 'sky',
  Dispatched: 'amber',

  Pending: 'amber',
  Reviewed: 'sky',
  Accepted: 'emerald',
  Rejected: 'rose',
  Restocked: 'emerald',
  Disposed: 'slate',
  Inactive: 'slate',

  Emergency: 'rose',
  Urgent: 'amber',
  Normal: 'sky',
  Low: 'slate',

  'Stock Received': 'emerald',
  'Manual Addition': 'emerald',
  Returned: 'emerald',
  Damaged: 'rose',
  Lost: 'rose',
  Adjusted: 'slate',
  Transfer: 'amber',
  'Opening Stock': 'emerald',
  'Supplier Return': 'amber',

  critical: 'rose',
  warning: 'amber',
  info: 'sky',
};

export function toneClasses(status) {
  return TONE[STATUS_TONE[status] || 'slate'];
}

export function toneDot(status) {
  const tone = STATUS_TONE[status] || 'slate';
  return { emerald: 'bg-emerald-500', amber: 'bg-amber-500', rose: 'bg-rose-500', sky: 'bg-sky-500', slate: 'bg-slate-400' }[tone];
}
