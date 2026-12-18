import React, { createContext, useCallback, useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, XCircle } from 'lucide-react';
import { cn } from '../../../utils/cn';

const ToastContext = createContext(null);

const ICONS = { success: CheckCircle2, error: XCircle, info: AlertCircle };
const TONES = {
  success: 'bg-white border-emerald-200 text-slate-800 [&_svg]:text-emerald-600',
  error: 'bg-white border-rose-200 text-slate-800 [&_svg]:text-rose-600',
  info: 'bg-white border-sky-200 text-slate-800 [&_svg]:text-sky-600',
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  // Optional `action` ({ label, onClick }) adds a button such as Undo; those toasts stay a bit longer.
  const dismiss = useCallback((id) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);
  const push = useCallback((message, type = 'success', action) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type, action }]);
    setTimeout(() => dismiss(id), action ? 6000 : 3500);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={push}>
      {children}
      {createPortal(
        <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 w-[calc(100vw-2.5rem)] max-w-sm">
          <AnimatePresence>
            {toasts.map((t) => {
              const Icon = ICONS[t.type] || CheckCircle2;
              return (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 40 }}
                  className={cn('flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium', TONES[t.type])}
                  role="status"
                >
                  <Icon className="w-[18px] h-[18px] shrink-0 mt-0.5" />
                  <span className="flex-1">{t.message}</span>
                  {t.action && (
                    <button type="button" onClick={() => { t.action.onClick(); dismiss(t.id); }} className="shrink-0 -my-0.5 px-2 py-0.5 rounded-md text-xs font-bold text-teal-800 hover:bg-teal-50 focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                      {t.action.label}
                    </button>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
