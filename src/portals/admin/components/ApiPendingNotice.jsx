import React from 'react';
import { Clock } from 'lucide-react';

// Shown in place of a page's data while its backend API doesn't exist yet
export const ApiPendingNotice = ({ title, children }) => (
  <div className="bg-white rounded-xl border border-amber-200 p-10 text-center shadow-2xs">
    <Clock className="w-8 h-8 mx-auto text-amber-500 mb-2" />
    <h3 className="text-sm font-bold text-slate-900">{title}</h3>
    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">{children}</p>
  </div>
);

export default ApiPendingNotice;
