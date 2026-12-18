/**
 * Shared Super Admin UI button and card hover style constants.
 * Ensures consistent hover colors, transitions, focus rings, and disabled states
 * across registration triggers and dashboard action buttons.
 */

export const REGISTRATION_PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 active:bg-teal-800 active:scale-[0.98] rounded-lg transition-all duration-150 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap';

export const REGISTRATION_COMPACT_PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 active:bg-teal-800 active:scale-[0.98] rounded-lg transition-all duration-150 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap';

export const REGISTRATION_HEADER_BTN_CLASS =
  'group inline-flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-600 hover:text-white hover:border-teal-600 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 transition-all duration-150 cursor-pointer whitespace-nowrap';

export const REGISTRATION_HEADER_ICON_CLASS =
  'w-3.5 h-3.5 text-teal-700 group-hover:text-white transition-colors duration-150 shrink-0';

export const REGISTRATION_MOBILE_ITEM_CLASS =
  'group w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-800 rounded-lg transition-colors duration-150 text-left cursor-pointer';

export const REGISTRATION_MOBILE_ICON_CLASS =
  'w-4 h-4 text-teal-600 group-hover:text-teal-700 transition-colors duration-150 shrink-0';

export const DASHBOARD_BANNER_PRIMARY_BTN_CLASS =
  'group inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs font-bold text-slate-950 bg-teal-500 hover:bg-teal-400 border border-teal-400 hover:border-teal-300 rounded-xl transition-all duration-150 shadow-sm active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300/60 flex-1 sm:flex-none shrink-0 cursor-pointer';

export const DASHBOARD_BANNER_SECONDARY_BTN_CLASS =
  'group inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs font-bold text-white bg-slate-800/90 hover:bg-teal-400 hover:text-slate-950 border border-slate-700 hover:border-teal-300 rounded-xl transition-all duration-150 shadow-sm active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300/60 flex-1 sm:flex-none shrink-0 cursor-pointer';

export const DASHBOARD_BANNER_SECONDARY_ICON_CLASS =
  'w-4 h-4 text-teal-300 group-hover:text-slate-950 transition-colors duration-150 shrink-0';

export const DASHBOARD_KPI_CARD_CLASS =
  'p-4 bg-white rounded-xl border border-slate-200 shadow-2xs hover:border-teal-300 hover:shadow-sm transition-all duration-150 cursor-pointer group';

export const DASHBOARD_KPI_ICON_CLASS =
  'w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center group-hover:bg-teal-600 group-hover:text-white transition-colors duration-150';

export const DASHBOARD_LINK_BTN_CLASS =
  'text-xs font-semibold text-teal-700 hover:text-teal-900 flex items-center gap-1 shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 rounded cursor-pointer';

export const MODAL_CANCEL_BTN_CLASS =
  'w-full sm:w-auto px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors duration-150 disabled:opacity-50 cursor-pointer text-center';

export const MODAL_SUBMIT_BTN_CLASS =
  'w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 active:bg-teal-800 rounded-lg transition-colors duration-150 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
