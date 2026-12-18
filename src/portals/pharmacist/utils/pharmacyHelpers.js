import { daysUntil } from './date';

// Status of a single batch, derived from its expiry date — never hardcoded
// so it stays correct as time passes (and once real data lands from an API).
export function getBatchStatus(batch) {
  const d = daysUntil(batch.expiryDate);
  if (d < 0) return 'Expired';
  if (d <= 30) return 'Expiring Soon';
  return 'Active';
}

export function getTotalStock(medicine) {
  return medicine.batches.reduce((sum, b) => sum + (getBatchStatus(b) === 'Expired' ? 0 : b.quantity), 0);
}

export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0);
}

// Batch number from the box/invoice: 3-50 characters, letters, numbers, '-' or '/' (e.g. BATCH-2501).
// Shared by Add Medicine and Receive Goods so both accept the same batches.
export const BATCH_RE = /^[A-Za-z0-9][A-Za-z0-9/-]{2,49}$/;
export const BATCH_MESSAGE = "Use 3-50 letters, numbers, '-' or '/', e.g. BATCH-2501.";

// One phone format everywhere (Pharma-018): Indian mobiles as +91 98765 43210, anything else as entered.
export const formatPhone = (value) => {
  const raw = String(value || '').trim();
  const d = raw.replace(/\D/g, '');
  const ten = d.length === 10 ? d : (d.length === 12 && d.startsWith('91')) || (d.length === 11 && d.startsWith('0')) ? d.slice(-10) : '';
  return /^[6-9]/.test(ten) ? `+91 ${ten.slice(0, 5)} ${ten.slice(5)}` : raw;
};
// Same number however it was typed (+91 / 0 / spaces / dashes) — for duplicate checks.
export const phoneKey = (value) => String(value || '').replace(/\D/g, '').slice(-10);
