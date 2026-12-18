import React from 'react';
import { Layers, ArrowLeft } from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';

export const ModulePlaceholder = ({
  title,
  description = 'This hospital management subsystem is configured and governed by Super Admin policy.'
}) => {
  const { setActiveModule } = useHMS();

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-xl mx-auto shadow-2xs space-y-4 my-8">
      <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
        <Layers className="w-6 h-6" />
      </div>
      <div>
        <h2 className="text-base font-bold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      </div>
      <button
        onClick={() => setActiveModule('dashboard')}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Return to Main Dashboard</span>
      </button>
    </div>
  );
};
