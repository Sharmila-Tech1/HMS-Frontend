import React, { useEffect, useState } from 'react';
import { Plus, CheckCircle2 } from 'lucide-react';
import { Modal } from './Overlay';
import { Button, cleanText } from './PharmacyUI';
import { cn } from '../../../utils/cn';

// Small "Add New Category / Form" form opened from a searchable dropdown's "+ Add new" action.
// - name: required, trimmed, max `maxLength`, optional `pattern`
// - duplicates (case / spaces ignored) are caught here, with a button to use the existing entry
// - `extra`: one optional second field, e.g. { key: 'description', label: 'Description', textarea: true }
// `onSubmit(values)` saves through the real API and closes; `onUseExisting(value)` selects the existing entry.
const inputCls = 'w-full px-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500';
// `ignorePlural`: "Bottles" matches "Bottle" (for unit names).
const same = (a, b, plural) => {
  const [x, y] = [cleanText(a).toLowerCase(), cleanText(b).toLowerCase()];
  return x === y || (plural && [x + 's', x + 'es'].includes(y)) || (plural && [y + 's', y + 'es'].includes(x));
};

export const AddLookupModal = ({ open, title, subtitle, nameLabel, placeholder, initialName = '', existing = [], ignorePlural = false, maxLength = 100, pattern, patternMessage, extra, onSubmit, onUseExisting, onClose }) => {
  const [name, setName] = useState('');
  const [extraValue, setExtraValue] = useState('');
  const [extraTouched, setExtraTouched] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setName(cleanText(initialName)); setExtraValue(''); setExtraTouched(false); setAttempted(false); setSaving(false); }
  }, [open, initialName]);

  const clean = cleanText(name);
  const duplicate = clean ? existing.find((o) => same(o.label, clean, ignorePlural)) : undefined;
  // A unit-type extra field follows the name until the user edits it (e.g. Lotion -> Lotion).
  const extraShown = extra?.followsName && !extraTouched ? clean : extraValue;
  let error = '';
  if (!clean) error = `Enter the ${nameLabel.toLowerCase()}.`;
  else if (clean.length > maxLength) error = `${nameLabel} can be at most ${maxLength} characters.`;
  else if (pattern && !pattern.test(clean)) error = patternMessage;
  const extraError = extra?.required && !cleanText(extraShown) ? `Enter the ${extra.label.toLowerCase()}.` : extra?.maxLength && cleanText(extraShown).length > extra.maxLength ? `${extra.label} can be at most ${extra.maxLength} characters.` : '';

  const submit = async () => {
    if (saving) return;
    setAttempted(true);
    if (error || duplicate || extraError) return;
    setSaving(true);
    try {
      await onSubmit({ name: clean, extra: cleanText(extraShown) || null });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" zIndex="z-[80]" footer={<>
      <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
      <Button icon={Plus} onClick={submit} loading={saving} disabled={!!duplicate}>Add</Button>
    </>}>
      {/* Escape closes only this form, not the form underneath. Enter saves. */}
      <div className="space-y-4" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); submit(); } }}>
        {subtitle && <p className="text-sm text-slate-500 -mt-1">{subtitle}</p>}
        <div>
          <label htmlFor="lookup-name" className="block text-xs font-semibold text-slate-600 mb-1.5">{nameLabel} <span className="text-rose-600">*</span></label>
          <input id="lookup-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={placeholder} maxLength={maxLength + 20}
            aria-invalid={attempted && !!error} className={cn(inputCls, attempted && error && 'border-rose-400')} />
          {attempted && error && <p className="mt-1 text-xs font-medium text-rose-700">{error}</p>}
          {duplicate && (
            <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2">
              <span className="flex items-center gap-2 text-xs text-teal-800"><CheckCircle2 className="w-4 h-4 shrink-0" /><span><b>{duplicate.label}</b> already exists.</span></span>
              <button type="button" onClick={() => onUseExisting(duplicate.value)} className="text-xs font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-900">Use it</button>
            </div>
          )}
        </div>
        {extra && (
          <div>
            <label htmlFor="lookup-extra" className="block text-xs font-semibold text-slate-600 mb-1.5">
              {extra.label}{extra.required ? <span className="text-rose-600"> *</span> : <span className="font-normal text-slate-400"> (optional)</span>}
            </label>
            {extra.textarea
              ? <textarea id="lookup-extra" rows={2} value={extraShown} onChange={(e) => { setExtraTouched(true); setExtraValue(e.target.value); }} placeholder={extra.placeholder} maxLength={extra.maxLength} className={cn(inputCls, 'resize-none')} />
              : <input id="lookup-extra" value={extraShown} onChange={(e) => { setExtraTouched(true); setExtraValue(e.target.value); }} placeholder={extra.placeholder} maxLength={(extra.maxLength || 100) + 10} className={cn(inputCls, attempted && extraError && 'border-rose-400')} />}
            {extra.hint && <p className="mt-1 text-xs text-slate-500">{extra.hint}</p>}
            {attempted && extraError && <p className="mt-1 text-xs font-medium text-rose-700">{extraError}</p>}
          </div>
        )}
      </div>
    </Modal>
  );
};
