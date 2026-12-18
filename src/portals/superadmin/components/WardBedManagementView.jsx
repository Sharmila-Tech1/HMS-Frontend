import React, { useState, useMemo } from 'react';
import {
  BedDouble,
  User,
  Clock,
  Sparkles,
  CheckCircle,
  RefreshCw,
  LogOut,
  Search,
  Activity
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';

const DEFAULT_WARD_FILTERS = [
  'All',
  'ICU',
  'Emergency',
  'General Ward A',
  'General Ward B',
  'Pediatrics',
];

const STATUS_FILTERS = ['All', 'Available', 'Occupied', 'Cleaning'];

/**
 * UI-only Bed & Ward Occupancy Management view.
 * Displays zeroed occupancy counts and empty states without mock data or API calls,
 * while keeping layout, cards, filters, tables, and action controls ready for future API integration.
 */
export const WardBedManagementView = ({
  beds: bedsProp,
  onAssignPatient,
  onReleaseBed,
  onMarkClean,
  onRefresh,
} = {}) => {
  const { wardBeds: contextWardBeds = [] } = useHMS();
  const wardBeds = Array.isArray(bedsProp) ? bedsProp : contextWardBeds;

  const [selectedWard, setSelectedWard] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Derive ward filters cleanly; keep standard tabs visible with 0 counts when no data is present
  const wards = useMemo(() => {
    const dataWards = (wardBeds || []).map((b) => b?.ward).filter(Boolean);
    return Array.from(new Set([...DEFAULT_WARD_FILTERS, ...dataWards]));
  }, [wardBeds]);

  const filteredBeds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (wardBeds || []).filter((bed) => {
      const matchesWard = selectedWard === 'All' || bed.ward === selectedWard;
      const matchesStatus = selectedStatus === 'All' || bed.status === selectedStatus;
      const matchesSearch =
        !q ||
        String(bed.bedNumber || '').toLowerCase().includes(q) ||
        String(bed.ward || '').toLowerCase().includes(q) ||
        String(bed.patientName || '').toLowerCase().includes(q);
      return matchesWard && matchesStatus && matchesSearch;
    });
  }, [wardBeds, selectedWard, selectedStatus, searchQuery]);

  // Occupancy counts (all evaluate to 0 when wardBeds is empty)
  const totalBeds = wardBeds.length;
  const occupiedBeds = wardBeds.filter((b) => b.status === 'Occupied').length;
  const availableBeds = wardBeds.filter((b) => b.status === 'Available').length;
  const cleaningBeds = wardBeds.filter((b) => b.status === 'Cleaning').length;
  const occupancyPercentage = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  // UI-only handlers (no API calls or data mutations)
  const handleRefreshClick = () => {
    if (typeof onRefresh === 'function') {
      onRefresh();
    }
  };

  const handleAssignClick = (bed) => {
    if (typeof onAssignPatient === 'function') {
      onAssignPatient(bed);
    }
  };

  const handleReleaseClick = (bed) => {
    if (typeof onReleaseBed === 'function') {
      onReleaseBed(bed);
    }
  };

  const handleMarkCleanClick = (bed) => {
    if (typeof onMarkClean === 'function') {
      onMarkClean(bed);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 break-words">
              Ward & Bed Occupancy Management
            </h1>
            <span className="text-[11px] sm:text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 shrink-0">
              {occupiedBeds}/{totalBeds} Occupied · {occupancyPercentage}%
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Inpatient facility overview across ICU suites, emergency triage bays, and general clinical wards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs bg-white p-2 sm:px-3 sm:py-2 rounded-xl border border-slate-200 shadow-2xs">
            <span className="flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span> Available ({availableBeds})
            </span>
            <span className="flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"></span> Occupied ({occupiedBeds})
            </span>
            <span className="flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span> Cleaning ({cleaningBeds})
            </span>
          </div>

          <button
            type="button"
            onClick={handleRefreshClick}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-700 bg-white border border-teal-200 rounded-xl hover:bg-teal-50 transition-colors shadow-2xs cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Occupancy Metric Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Total Beds</span>
            <BedDouble className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
            {totalBeds}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Configured ward capacity</div>
        </div>

        <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Occupied</span>
            <User className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-rose-700 mt-1 font-mono tabular-nums">
            {occupiedBeds}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Active inpatient beds</div>
        </div>

        <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Available</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1 font-mono tabular-nums">
            {availableBeds}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Ready for assignment</div>
        </div>

        <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Cleaning</span>
            <Sparkles className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-amber-700 mt-1 font-mono tabular-nums">
            {cleaningBeds}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Sanitization queue</div>
        </div>

        <div className="col-span-2 lg:col-span-1 p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Occupancy Rate</span>
            <Activity className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
            {occupancyPercentage}%
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-2">
            <div
              className="bg-teal-600 h-full rounded-full transition-all duration-300"
              style={{ width: `${occupancyPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filters & Action Bar */}
      <div className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ward, bed number, or patient..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by bed status"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 cursor-pointer"
            >
              {STATUS_FILTERS.map((status) => (
                <option key={status} value={status}>
                  {status === 'All' ? 'All Statuses' : status}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => handleAssignClick(null)}
              className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
            >
              + Assign Patient
            </button>

            <button
              type="button"
              onClick={() => handleReleaseClick(null)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span>Release Bed</span>
            </button>

            <button
              type="button"
              onClick={() => handleMarkCleanClick(null)}
              className="px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
            >
              Mark Clean & Ready
            </button>
          </div>
        </div>

        {/* Ward Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-1">
          {wards.map((w) => {
            const isSelected = selectedWard === w;
            const count = w === 'All' ? wardBeds.length : wardBeds.filter((b) => b.ward === w).length;
            return (
              <button
                key={w}
                type="button"
                onClick={() => setSelectedWard(w)}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {w} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Bed Cards Grid / Empty State */}
      {filteredBeds.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center shadow-2xs">
          <BedDouble className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-800">No occupancy data available</h3>
          <p className="text-xs text-slate-500 mt-1">
            Bed cards and ward assignments will display here once occupancy records are available.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {filteredBeds.map((bed) => {
            const isOccupied = bed.status === 'Occupied';
            const isAvailable = bed.status === 'Available';
            const isCleaning = bed.status === 'Cleaning';

            return (
              <div
                key={bed.id}
                className={`p-4 rounded-xl border transition-all ${
                  isOccupied
                    ? 'bg-rose-50/40 border-rose-200'
                    : isAvailable
                    ? 'bg-white border-slate-200 hover:border-emerald-300'
                    : 'bg-amber-50/40 border-amber-200'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      {bed.ward}
                    </span>
                    <div className="text-base font-bold font-mono text-slate-900 flex items-center gap-1.5 mt-0.5">
                      <BedDouble className="w-4 h-4 text-teal-700" />
                      <span>{bed.bedNumber}</span>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      isOccupied
                        ? 'bg-rose-100 text-rose-800'
                        : isAvailable
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {bed.status}
                  </span>
                </div>

                {/* Patient / Occupancy Information */}
                <div className="mt-4 pt-3 border-t border-slate-200/60 min-h-[56px] text-xs">
                  {isOccupied ? (
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900 flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5 truncate">
                          <User className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          <span className="truncate">{bed.patientName || 'Occupied'}</span>
                        </span>
                        {bed.patientMrn && (
                          <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                            {bed.patientMrn}
                          </span>
                        )}
                      </div>
                      {bed.admittedAt && (
                        <div className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>Admitted: {bed.admittedAt}</span>
                        </div>
                      )}
                    </div>
                  ) : isCleaning ? (
                    <div className="text-[11px] text-amber-800 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Sanitization & linen change in progress</span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Bed sanitized & ready for patient</span>
                    </div>
                  )}
                </div>

                {/* Bed Actions */}
                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between gap-1 text-xs">
                  {isAvailable && (
                    <button
                      type="button"
                      onClick={() => handleAssignClick(bed)}
                      className="w-full py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer"
                    >
                      + Assign Patient
                    </button>
                  )}

                  {isOccupied && (
                    <button
                      type="button"
                      onClick={() => handleReleaseClick(bed)}
                      className="w-full py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Release Bed</span>
                    </button>
                  )}

                  {isCleaning && (
                    <button
                      type="button"
                      onClick={() => handleMarkCleanClick(bed)}
                      className="w-full py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                    >
                      Mark Clean & Ready
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Ward Occupancy Summary Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Ward Occupancy Summary
          </h2>
          <span className="text-[11px] font-mono text-slate-500">
            {wards.filter((w) => w !== 'All' && wardBeds.some((b) => b.ward === w)).length} wards active · {occupancyPercentage}% occupancy
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-4">Ward</th>
                <th className="py-2.5 px-4">Total Beds</th>
                <th className="py-2.5 px-4">Occupied</th>
                <th className="py-2.5 px-4">Available</th>
                <th className="py-2.5 px-4">Cleaning</th>
                <th className="py-2.5 px-4">Occupancy %</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {wardBeds.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No occupancy data available
                  </td>
                </tr>
              ) : (
                wards
                  .filter((w) => w !== 'All')
                  .filter((w) => wardBeds.some((b) => b.ward === w))
                  .map((wardName) => {
                    const bedsInWard = wardBeds.filter((b) => b.ward === wardName);
                    const occ = bedsInWard.filter((b) => b.status === 'Occupied').length;
                    const avail = bedsInWard.filter((b) => b.status === 'Available').length;
                    const clean = bedsInWard.filter((b) => b.status === 'Cleaning').length;
                    const pct = bedsInWard.length > 0 ? Math.round((occ / bedsInWard.length) * 100) : 0;
                    return (
                      <tr key={wardName} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-semibold text-slate-900">{wardName}</td>
                        <td className="py-3 px-4 font-mono">{bedsInWard.length}</td>
                        <td className="py-3 px-4 font-mono text-rose-700">{occ}</td>
                        <td className="py-3 px-4 font-mono text-emerald-700">{avail}</td>
                        <td className="py-3 px-4 font-mono text-amber-700">{clean}</td>
                        <td className="py-3 px-4 font-mono">{pct}%</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedWard(wardName)}
                            className="px-2.5 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                          >
                            Filter Ward
                          </button>
                        </td>
                      </tr>
                    );
                  })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
