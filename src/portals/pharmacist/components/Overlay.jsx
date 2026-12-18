import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertTriangle } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { Button } from './PharmacyUI';

// Modals/drawers render into document.body, whose class (index.html) sets
// near-white text for the public site. Each overlay root sets dark text so
// inputs and any unstyled text inside never inherit that light colour.
// Open overlays, oldest first. With a form opened on top of another (e.g. Add New Supplier over
// Add Medicine), Escape closes only the top one, and page scrolling stays locked until the last closes.
const openOverlays = [];
function useEscapeClose(open, onClose) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const me = {};
    openOverlays.push(me);
    const handler = (e) => { if (e.key === 'Escape' && openOverlays[openOverlays.length - 1] === me) closeRef.current(); };
    window.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handler);
      openOverlays.splice(openOverlays.indexOf(me), 1);
      if (!openOverlays.length) document.body.style.overflow = '';
    };
  }, [open]);
}

export const Modal = ({ open, onClose, title, children, footer, size = 'md', zIndex = 'z-[70]' }) => {
  useEscapeClose(open, onClose);
  const sizes = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={cn('fixed inset-0 flex items-center justify-center p-4 text-slate-900', zIndex)}>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18 }}
            className={cn('relative w-full bg-white rounded-2xl shadow-xl border border-slate-200 max-h-[90vh] flex flex-col', sizes[size])}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
              <h2 className="text-base font-bold text-slate-900">{title}</h2>
              <button onClick={onClose} aria-label="Close dialog" className="pp-press w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-6 py-5 overflow-y-auto">{children}</div>
            {footer && <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export const Drawer = ({ open, onClose, title, subtitle, children, footer, width = 'max-w-lg' }) => {
  useEscapeClose(open, onClose);
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] text-slate-900">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            className={cn('absolute inset-y-0 right-0 w-full bg-white shadow-xl border-l border-slate-200 flex flex-col', width)}
          >
            <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100 shrink-0">
              <div>
                <h2 className="text-base font-bold text-slate-900">{title}</h2>
                {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
              </div>
              <button onClick={onClose} aria-label="Close panel" className="pp-press w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>
            {footer && <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0 bg-white">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export const ConfirmDialog = ({ open, onClose, onConfirm, title = 'Are you sure?', description, confirmLabel = 'Confirm', tone = 'primary', loading, children }) => (
  <Modal open={open} onClose={onClose} title={title} size="sm" footer={
    <>
      <Button variant="ghost" onClick={onClose}>Cancel</Button>
      <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
    </>
  }>
    <div className="flex items-start gap-3">
      <span className={cn('w-9 h-9 rounded-full flex items-center justify-center shrink-0', tone === 'danger' ? 'bg-rose-50 text-rose-600' : 'bg-teal-50 text-teal-700')}>
        <AlertTriangle className="w-[18px] h-[18px]" />
      </span>
      <p className="text-sm text-slate-600 leading-relaxed pt-1.5">{description}</p>
    </div>
    {children}
  </Modal>
);
