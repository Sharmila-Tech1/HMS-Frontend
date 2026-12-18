import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Modal } from './Overlay';
import { Button, cleanText } from './PharmacyUI';
import { useToast } from './Toast';
import { pharmacyService, apiErrorMessage } from '../services/pharmacyService';
import { cn } from '../../../utils/cn';
import { formatPhone, phoneKey } from '../utils/pharmacyHelpers';

// "Add New Supplier" form, opened from the supplier search in Add / Edit Medicine and Create PO.
// Saves through POST /pharmacy-inventory/suppliers and hands back { SupplierId, SupplierName }.
// Field limits follow the suppliers table (name 150, contact 100, phone 20, email 150, address 500).
const inputCls = 'w-full px-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500';
const bad = 'border-rose-400 focus:ring-rose-500/30 focus:border-rose-500';
const EMPTY = { supplierName: '', contactPerson: '', phone: '', email: '', address: '' };
const same = (a, b) => cleanText(a).toLowerCase() === cleanText(b).toLowerCase();

export const AddSupplierModal = ({ open, initialName = '', existing = [], onClose, onCreated }) => {
  const toast = useToast();
  const [f, setF] = useState(EMPTY);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setF({ ...EMPTY, supplierName: cleanText(initialName) }); setAttempted(false); setSaving(false); }
  }, [open, initialName]);

  const set = (key) => (e) => setF((p) => ({ ...p, [key]: e.target.value }));
  const name = cleanText(f.supplierName);
  const duplicate = existing.find((s) => same(s.SupplierName, name));
  const errors = {};
  if (!name) errors.supplierName = 'Enter the supplier name.';
  else if (name.length > 150) errors.supplierName = 'Supplier name can be at most 150 characters.';
  else if (!/[A-Za-z]/.test(name)) errors.supplierName = 'Supplier name must contain letters, not only numbers.';
  else if (duplicate) errors.supplierName = `${duplicate.SupplierName} already exists — select it from the list.`;
  if (!f.phone.trim()) errors.phone = 'Enter the phone number.';
  // Same rule as sp_CreateSupplier: only digits, +, -, spaces and brackets, with 7-20 actual digits.
  // The whole text is also capped at 20 characters (the phone column), so nothing is cut off on save.
  else if (!/^[0-9+\-\s()]+$/.test(f.phone.trim()) || f.phone.trim().length > 20 || !/^\d{7,20}$/.test(f.phone.replace(/\D/g, ''))) errors.phone = 'Enter a valid phone number: 7-20 digits, at most 20 characters (+, -, spaces and brackets allowed).';
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) errors.email = 'Enter a valid email address.';
  // A phone number or email can belong to only one supplier (Pharma-019).
  const phoneUser = !errors.phone && existing.find((s) => s.Phone && phoneKey(s.Phone) === phoneKey(f.phone));
  if (phoneUser) errors.phone = `This phone number is already used by ${phoneUser.SupplierName}.`;
  const emailUser = !errors.email && f.email.trim() && existing.find((s) => s.Email && s.Email.trim().toLowerCase() === f.email.trim().toLowerCase());
  if (emailUser) errors.email = `This email is already used by ${emailUser.SupplierName}.`;
  if (cleanText(f.contactPerson).length > 100) errors.contactPerson = 'Contact person can be at most 100 characters.';
  if (f.address.trim().length > 255) errors.address = 'Address can be at most 255 characters.';
  const err = (k) => (attempted ? errors[k] : undefined);

  const submit = async () => {
    if (saving) return;
    setAttempted(true);
    if (Object.keys(errors).length) return;
    setSaving(true);
    try {
      const body = { supplierName: name, phone: formatPhone(f.phone) };
      if (cleanText(f.contactPerson)) body.contactPerson = cleanText(f.contactPerson);
      if (f.email.trim()) body.email = f.email.trim().toLowerCase();
      if (f.address.trim()) body.address = f.address.trim();
      const res = await pharmacyService.inventory.createSupplier(body);
      toast(res?.message || `${name} added to suppliers.`, 'success');
      onCreated({ SupplierId: res?.data?.SupplierId ?? null, SupplierName: res?.data?.SupplierName || name });
    } catch (e) {
      toast(apiErrorMessage(e, 'Could not add the supplier.'), 'error');
      setSaving(false);
    }
  };

  const field = (key, label, props = {}, required = false) => (
    <div className={props.wide ? 'sm:col-span-2' : undefined}>
      <label htmlFor={`sup-${key}`} className="block text-xs font-semibold text-slate-600 mb-1.5">{label}{required && <span className="text-rose-600"> *</span>}</label>
      {props.textarea
        ? <textarea id={`sup-${key}`} rows={2} value={f[key]} onChange={set(key)} maxLength={255} aria-invalid={!!err(key)} className={cn(inputCls, 'resize-none', err(key) && bad)} />
        : <input id={`sup-${key}`} type={props.type || 'text'} value={f[key]} onChange={set(key)} placeholder={props.placeholder} maxLength={props.max} aria-invalid={!!err(key)} className={cn(inputCls, err(key) && bad)} />}
      {err(key) && <p className="mt-1 text-xs font-medium text-rose-700">{err(key)}</p>}
    </div>
  );

  return (
    <Modal open={open} onClose={onClose} title="Add New Supplier" size="md" zIndex="z-[80]" footer={<>
      <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
      <Button icon={Plus} onClick={submit} loading={saving}>Add Supplier</Button>
    </>}>
      {/* Escape closes only this form, not the order / medicine form underneath. */}
      <div className="grid sm:grid-cols-2 gap-4" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
        {field('supplierName', 'Supplier name', { placeholder: 'e.g. Cipla Ltd.', max: 150, wide: true }, true)}
        {field('phone', 'Phone', { type: 'tel', placeholder: 'e.g. 9876543210', max: 20 }, true)}
        {field('contactPerson', 'Contact person', { placeholder: 'e.g. Rakesh Bhatia', max: 100 })}
        {field('email', 'Email', { type: 'email', placeholder: 'orders@supplier.com', max: 150, wide: true })}
        {field('address', 'Address', { textarea: true, wide: true })}
      </div>
    </Modal>
  );
};
