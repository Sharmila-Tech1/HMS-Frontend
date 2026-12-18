import React from 'react';
import { Search, ChevronDown, Inbox, Package, Check } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { toneClasses, toneDot } from '../utils/statusStyles';

// Pack-only dispensing (prototype): a medicine with dispensingRule 'pack' is
// supplied as sealed packs of `packSize` units and is never split.
// Case-insensitive: 'Pack' and 'pack' both count.
export const isPackOnly = (medicine) => String(medicine?.dispensingRule || '').toLowerCase() === 'pack' && medicine.packSize > 0;

export const PackOnlyBadge = ({ medicine, showSize = false, className }) =>
  isPackOnly(medicine) ? (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 whitespace-nowrap', className)}>
      <Package className="w-3 h-3 text-teal-700 shrink-0" aria-hidden="true" />
      Pack only
      {showSize && <span className="font-medium text-slate-500">· {medicine.packSize} {medicine.packUnit} / pack</span>}
    </span>
  ) : null;

export const Card = ({ className, children, ...props }) => (
  <div className={cn('bg-white rounded-2xl border border-slate-200 shadow-sm', className)} {...props}>
    {children}
  </div>
);

export const StatusBadge = ({ status, className }) => (
  <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap', toneClasses(status), className)}>
    <span className={cn('w-1.5 h-1.5 rounded-full', toneDot(status))} />
    {status}
  </span>
);

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
    <div>
      <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
      {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
  </div>
);

export const SearchInput = ({ value, onChange, placeholder = 'Search...', className }) => (
  <div className={cn('relative', className)}>
    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-400 transition-colors"
    />
  </div>
);

// Searchable dropdown for long lookup lists (form, category, supplier). It still returns the
// option's value (e.g. a SupplierId), so the API receives exactly what a <select> sent.
// Matching ignores case and extra spaces; the matched letters are highlighted.
// `onAddNew(typedText)` + `addLabel` add a fixed "+ Add new ..." action pinned at the TOP of the list
// (it opens a proper form — nothing is added just by typing). `option.badge` shows a small tag (e.g. Demo).
const normText = (v) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
export const cleanText = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');
const Highlight = ({ text, query }) => {
  const q = normText(query);
  const i = q ? String(text).toLowerCase().indexOf(q) : -1;
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark className="bg-transparent font-semibold text-teal-800">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
};
export const SearchSelect = ({ id, value, onChange, options, placeholder = 'Search...', emptyLabel, onAddNew, addLabel = 'Add new', noun = 'item', className, ...aria }) => {
  const listId = `${id}-list`;
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState(0);
  // Open the list up or down, whichever side of the scrolling modal / page has room.
  const boxRef = React.useRef(null);
  const [place, setPlace] = React.useState({ up: false, max: 256 });
  React.useLayoutEffect(() => {
    if (!open || !boxRef.current) return;
    let el = boxRef.current.parentElement;
    while (el && el !== document.body && !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    const area = el && el !== document.body ? el.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    const r = boxRef.current.getBoundingClientRect();
    const below = area.bottom - r.bottom - 12; const above = r.top - area.top - 12;
    const up = below < 220 && above > below;
    setPlace({ up, max: Math.max(120, Math.min(256, up ? above : below)) });
  }, [open]);
  const all = emptyLabel ? [{ value: '', label: emptyLabel }, ...options] : options;
  const selected = all.find((o) => String(o.value) === String(value ?? ''));
  const q = normText(query);
  const matches = q ? all.filter((o) => o.value !== '' && normText(o.label).includes(q)) : all;
  const matchCount = (text) => { const t = normText(text); return all.filter((o) => o.value !== '' && (!t || normText(o.label).includes(t))).length; };
  const items = onAddNew ? [{ value: '__add__', add: true }, ...matches] : matches;
  // Highlight the first real option (Enter picks it); the Add action is only chosen on purpose.
  const first = onAddNew && matches.length ? 1 : 0;

  const close = () => { setOpen(false); setQuery(''); };
  const pick = (o) => {
    if (o?.add) onAddNew(cleanText(query));
    else if (o) onChange(String(o.value));
    close();
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { setOpen(true); setActive(first); return; }
      setActive((i) => Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (items[active]) pick(items[active]);
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation(); // close the list, not the surrounding modal
      close();
    }
  };

  return (
    <div className="relative" ref={boxRef}>
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && items[active] ? `${listId}-${active}` : undefined}
        value={open ? query : selected?.label ?? ''}
        placeholder={open && selected ? selected.label : placeholder}
        onFocus={() => { setOpen(true); setActive(first); }}
        onClick={() => setOpen(true)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(onAddNew && matchCount(e.target.value) ? 1 : 0); }}
        onBlur={close}
        onKeyDown={onKeyDown}
        className={cn('pr-8', className)}
        {...aria}
      />
      <ChevronDown className={cn('w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none transition-transform', open && 'rotate-180')} aria-hidden="true" />
      {open && (
        <ul id={listId} role="listbox" style={{ maxHeight: place.max }} className={cn('absolute z-50 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 ring-1 ring-black/[0.02]', place.up ? 'bottom-full mb-1.5' : 'mt-1.5')}>
          {items.map((o, i) => o.add ? (
            <li
              key="__add__"
              id={`${listId}-${i}`}
              role="option"
              aria-selected={false}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}
              onMouseEnter={() => setActive(i)}
              className={cn('sticky top-0 z-10 flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold border-b border-slate-100 cursor-pointer', i === active ? 'bg-teal-50 text-teal-800' : 'bg-white text-teal-700')}
            >
              <span className="w-5 h-5 rounded-md bg-teal-100 text-teal-700 flex items-center justify-center text-base leading-none" aria-hidden="true">+</span>
              {addLabel}
            </li>
          ) : (
            <li
              key={String(o.value)}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={String(o.value) === String(value ?? '')}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}
              onMouseEnter={() => setActive(i)}
              className={cn('flex items-center justify-between gap-2 px-3.5 py-2 text-sm cursor-pointer', i === active ? 'bg-slate-50' : '', o.value === '' ? 'text-slate-500' : 'text-slate-700')}
            >
              <span className={cn('truncate', String(o.value) === String(value ?? '') && 'font-semibold text-slate-900')}><Highlight text={o.label} query={query} /></span>
              <span className="flex items-center gap-1.5 shrink-0">
                {o.badge && <span className="px-1.5 py-0.5 rounded border border-amber-200 bg-amber-50 text-[10px] font-semibold uppercase tracking-wide text-amber-700">{o.badge}</span>}
                {String(o.value) === String(value ?? '') && <Check className="w-4 h-4 text-teal-700" aria-hidden="true" />}
              </span>
            </li>
          ))}
          {matches.length === 0 && (
            <li role="presentation" className="px-3.5 py-3 text-sm text-slate-500">
              No {noun} matches <span className="font-semibold text-slate-700">“{cleanText(query)}”</span>
            </li>
          )}
        </ul>
      )}
    </div>
  );
};

// Server-side page bar: "Showing 26–50 of 312", rows per page, page numbers, Prev / Next.
// `total` must come from the server (meta.totalRows) — never from a partial list.
export const Pagination = ({ label, page, pageSize, total, onPage, onPageSize, loading, sizes = [10, 25, 50, 100] }) => {
  if (!total) return null;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pageCount);
  const first = (current - 1) * pageSize + 1;
  const last = Math.min(current * pageSize, total);
  const start = Math.max(1, Math.min(current - 2, pageCount - 4));
  const numbers = Array.from({ length: Math.min(5, pageCount) }, (_, i) => start + i);
  // Every page change starts at the top of the list (Pharma-014), not wherever the old page was scrolled.
  const go = (n) => { onPage(n); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const btn = 'h-8 px-2.5 rounded-md text-xs font-semibold border focus:outline-none focus:ring-2 focus:ring-teal-500/40 disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-between gap-3 mt-4 text-xs text-slate-500">
      <div className="flex items-center gap-3">
        <span aria-live="polite">Showing <span className="font-semibold text-slate-700">{first}–{last}</span> of <span className="font-semibold text-slate-700">{total}</span></span>
        <label className="flex items-center gap-1.5">
          Rows per page
          <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/40">
            {sizes.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
      {pageCount > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" className={cn(btn, 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50')} disabled={current === 1 || loading} onClick={() => go(current - 1)}>Prev</button>
          {numbers.map((n) => (
            <button key={n} type="button" onClick={() => go(n)} disabled={loading} aria-current={n === current ? 'page' : undefined} aria-label={`Page ${n}`}
              className={cn(btn, 'min-w-[2rem]', n === current ? 'bg-teal-700 border-teal-700 text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50')}>
              {n}
            </button>
          ))}
          <button type="button" className={cn(btn, 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50')} disabled={current === pageCount || loading} onClick={() => go(current + 1)}>Next</button>
          <span className="ml-2">Page {current} of {pageCount}</span>
        </div>
      )}
    </nav>
  );
};

export const Select = ({ value, onChange, options, label, className }) => (
  <div className={cn('relative', className)}>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="appearance-none w-full pl-3 pr-8 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-400 cursor-pointer"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
  </div>
);

export const EmptyState = ({ icon: Icon = Inbox, title = 'Nothing here yet', subtitle, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-16 px-6">
    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
      <Icon className="w-5 h-5 text-slate-400" />
    </div>
    <div className="text-sm font-semibold text-slate-700">{title}</div>
    {subtitle && <div className="text-xs text-slate-500 mt-1 max-w-sm">{subtitle}</div>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Skeleton = ({ className }) => <div className={cn('animate-pulse bg-slate-100 rounded-lg', className)} />;

// minWidth: pass 'min-w-0' when the table hides its own columns on small screens.
export const Table = ({ children, className, minWidth = 'min-w-[720px]' }) => (
  <div className={cn('overflow-x-auto rounded-xl border border-slate-200', className)}>
    <table className={cn('w-full text-sm', minWidth)}>{children}</table>
  </div>
);

export const THead = ({ children }) => (
  <thead>
    <tr className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200">{children}</tr>
  </thead>
);

export const Th = ({ children, className }) => <th className={cn('text-left font-semibold px-4 py-3 whitespace-nowrap', className)}>{children}</th>;

export const Td = ({ children, className }) => <td className={cn('px-4 py-3.5 align-middle text-slate-700', className)}>{children}</td>;

export const Tr = ({ children, className, ...props }) => (
  <tr className={cn('border-b border-slate-100 last:border-0 hover:bg-slate-100 transition-colors', className)} {...props}>
    {children}
  </tr>
);

export const IconButton = ({ icon: Icon, label, className, ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={cn(
      'pp-press inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500/40 disabled:opacity-40 disabled:pointer-events-none',
      className
    )}
    {...props}
  >
    <Icon className="w-4 h-4" />
  </button>
);

export const Button = ({ variant = 'primary', size = 'md', icon: Icon, loading, className, children, disabled, type = 'button', ...props }) => {
  const variants = {
    primary: 'bg-teal-800 text-white hover:bg-teal-700 shadow-sm shadow-teal-900/10 hover:shadow-md hover:shadow-teal-900/15',
    secondary: 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-50',
    outline: 'bg-transparent text-teal-800 border border-teal-200 hover:bg-teal-50 hover:border-teal-300',
    ghost: 'bg-transparent text-slate-600 hover:bg-slate-100',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm shadow-rose-900/10',
  };
  const sizes = { sm: 'text-xs px-3 py-1.5 gap-1.5', md: 'text-sm px-4 py-2.5 gap-2', icon: 'p-2.5 aspect-square' };
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'group pp-press inline-flex items-center justify-center font-semibold rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-teal-500/40 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none select-none',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading ? <span className="w-3.5 h-3.5 border-2 border-current/30 border-t-current rounded-full animate-spin" /> : Icon ? <Icon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" /> : null}
      {children}
    </button>
  );
};

export const FilterChip = ({ label, onClear }) => (
  <span className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium transition-colors hover:bg-teal-100/80">
    {label}
    <button type="button" onClick={onClear} aria-label={`Clear ${label} filter`} className="w-4 h-4 rounded-full hover:bg-teal-200/70 transition-colors flex items-center justify-center">
      ×
    </button>
  </span>
);
