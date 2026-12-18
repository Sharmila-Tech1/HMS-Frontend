import React from 'react';
import { useDoctorStore } from '../../stores/useDoctorStore';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export const ToastContainer = () => {
  const { toasts, removeToast } = useDoctorStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2.5 max-w-md w-full pointer-events-none">
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isWarning = toast.type === 'warning' || toast.type === 'emergency';
        
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border shadow-xl backdrop-blur-md transition-all duration-300 ${
              isSuccess
                ? 'bg-emerald-900/95 text-white border-emerald-700/50 shadow-emerald-950/20'
                : isWarning
                ? 'bg-rose-900/95 text-white border-rose-700/50 shadow-rose-950/30'
                : 'bg-gray-900/95 text-white border-gray-700/50 shadow-black/20'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {isSuccess ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-300" />
              ) : isWarning ? (
                <AlertTriangle className="w-5 h-5 text-rose-300 animate-pulse" />
              ) : (
                <Info className="w-5 h-5 text-sky-300" />
              )}
            </div>
            <div className="flex-1 text-xs font-medium leading-relaxed">
              {toast.message}
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="p-1 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
