import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../stores/useDoctorStore';
import { PrescriptionPreviewModal } from '../components/prescriptions/PrescriptionPreviewModal';
import { PrescriptionFormModal } from '../components/prescriptions/PrescriptionFormModal';
import { OPEN_STATUSES } from '../../../services/prescriptionService';
import {
  Pill,
  Search,
  Printer,
  FileText,
  Calendar,
  User,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Clock,
  RotateCcw,
  Edit3,
  Trash2,
  Eye,
  Filter,
  LayoutGrid,
  List,
  AlertCircle,
  Activity,
  Heart,
  ChevronRight,
  Phone,
  ShieldCheck,
  RefreshCw,
  Ban,
  ChevronLeft,
  ChevronDown,
  Check,
  X,
} from 'lucide-react';

export const PrescriptionsPage = () => {
  const {
    prescriptions,
    prescriptionsLoading,
    prescriptionsError,
    prescriptionsMeta,
    prescriptionOptions,
    fetchPrescriptions,
    fetchPrescriptionOptions,
    fetchPrescriptionById,
    refillPrescription,
    cancelPrescription,
    deletePrescription,
    addToast,
  } = useDoctorStore();

  const [search, setSearch] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterDropdownRef = useRef(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'
  const [selectedRxForPreview, setSelectedRxForPreview] = useState(null);
  const [editingRx, setEditingRx] = useState(null);
  const [loadingEditId, setLoadingEditId] = useState(null);

  // Delete & Cancel Confirmation State with Reason
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [deleteReason, setDeleteReason] = useState('Prescription removed by physician');
  const [cancelConfirmId, setCancelConfirmId] = useState(null);
  const [cancelReason, setCancelReason] = useState('Prescription course cancelled by physician');
  const [isActionLoading, setIsActionLoading] = useState(false);

  const statusFilterValues = useMemo(() => {
    const fromApi = Array.isArray(prescriptionOptions?.statuses) && prescriptionOptions.statuses.length > 0
      ? prescriptionOptions.statuses
      : ['New', 'Pending Review', 'On Hold', 'Partially Dispensed', 'Dispensed', 'Cancelled'];
    return fromApi;
  }, [prescriptionOptions?.statuses]);

  const buildListParams = (pageOverride = page) => {
    const params = { page: pageOverride, pageSize: 12, sort: sortOrder };
    if (search.trim()) params.search = search.trim();
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    if (statusFilterValues.includes(selectedFilter)) {
      params.status = selectedFilter;
    } else if (selectedFilter !== 'All') {
      params.category = selectedFilter;
    }
    return params;
  };

  // Initial options load
  useEffect(() => {
    fetchPrescriptionOptions();
  }, [fetchPrescriptionOptions]);

  // Reset to page 1 when search or filter changes
  useEffect(() => {
    setPage(1);
  }, [search, selectedFilter, fromDate, toDate, sortOrder]);

  // Consolidated live fetch with debounce for search/filter/page
  const debounceTimerRef = useRef(null);
  const isFirstFetchRef = useRef(true);
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const runFetch = () => {
      fetchPrescriptions(buildListParams(page));
    };

    if (isFirstFetchRef.current) {
      isFirstFetchRef.current = false;
      runFetch();
      return undefined;
    }

    debounceTimerRef.current = setTimeout(runFetch, 300);
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [search, selectedFilter, fromDate, toDate, sortOrder, page, fetchPrescriptions, statusFilterValues]);

  // Close filter dropdown on outside click or Escape key
  useEffect(() => {
    if (!isFilterOpen) return undefined;
    const handleClickOutside = (event) => {
      if (filterDropdownRef.current && !filterDropdownRef.current.contains(event.target)) {
        setIsFilterOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsFilterOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFilterOpen]);

  // Dynamic filter categories based on API options
  const filterCategories = useMemo(() => {
    const categoriesFromApi = prescriptionOptions?.categories || [
      'Cardiology',
      'Endocrine & Diabetes',
      'General Medicine',
      'Nephrology',
      'Orthopedics',
      'Pulmonology',
    ];

    const baseFilters = [
      {
        id: 'All',
        label: 'All Records',
        group: 'all',
        count: prescriptionsMeta?.overallTotal ?? prescriptionsMeta?.summary?.Total ?? prescriptionsMeta?.total ?? prescriptions.length,
      },
      ...statusFilterValues.map((st) => ({
        id: st,
        label: st,
        group: 'status',
        count: prescriptions.filter((r) => r.status === st).length,
      })),
    ];

    const catFilters = categoriesFromApi.map((cat) => ({
      id: cat,
      label: cat,
      group: 'category',
      count: prescriptions.filter((r) => r.category === cat || r.speciality?.includes(cat)).length,
    }));

    return [...baseFilters, ...catFilters];
  }, [prescriptions, prescriptionOptions, prescriptionsMeta, statusFilterValues]);

  const activeFilterOption = useMemo(
    () => filterCategories.find((cat) => cat.id === selectedFilter) || filterCategories[0],
    [filterCategories, selectedFilter]
  );

  // KPI Metrics Calculation from Meta or List
  const stats = useMemo(() => {
    if (prescriptionsMeta?.summary) {
      const s = prescriptionsMeta.summary;
      return {
        total: s.Total ?? s.total ?? prescriptions.length,
        active: s.Active ?? s.active ?? prescriptions.filter((r) => OPEN_STATUSES.includes(r.status)).length,
        dispensed: s.Dispensed ?? s.dispensed ?? prescriptions.filter((r) => r.status === 'Dispensed').length,
        todayCount: s.TodayCount ?? s.todayCount ?? 0,
        totalMeds: s.TotalMeds ?? s.totalMeds ?? prescriptions.reduce((acc, curr) => acc + (curr.medicines?.length || 0), 0),
      };
    }

    const total = prescriptions.length;
    const active = prescriptions.filter((r) => OPEN_STATUSES.includes(r.status)).length;
    const dispensed = prescriptions.filter((r) => r.status === 'Dispensed').length;
    const todayStr = new Date().toISOString().split('T')[0];
    const todayCount = prescriptions.filter((r) => r.date === todayStr).length;
    const totalMeds = prescriptions.reduce((acc, curr) => acc + (curr.medicines?.length || 0), 0);

    return { total, active, dispensed, todayCount, totalMeds };
  }, [prescriptions, prescriptionsMeta]);

  // Filtered List (Client-side fast filter alongside server query)
  const filteredPrescriptions = useMemo(() => {
    return prescriptions.filter((rx) => {
      if (statusFilterValues.includes(selectedFilter)) {
        if (rx.status !== selectedFilter) return false;
      } else if (selectedFilter !== 'All') {
        if (rx.category !== selectedFilter && !rx.speciality?.toLowerCase().includes(selectedFilter.toLowerCase())) {
          return false;
        }
      }

      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        rx.patientName?.toLowerCase().includes(q) ||
        rx.uhid?.toLowerCase().includes(q) ||
        rx.rxNumber?.toLowerCase().includes(q) ||
        rx.diagnosis?.toLowerCase().includes(q) ||
        rx.firstThreeDrugNames?.toLowerCase().includes(q) ||
        rx.medicines?.some((m) => m.drugName?.toLowerCase().includes(q))
      );
    });
  }, [prescriptions, selectedFilter, search, statusFilterValues]);

  // 1-Click Refill Duplication via POST /doctor-prescriptions/{id}/refill
  const handleDuplicateRefill = async (rx) => {
    try {
      await refillPrescription(rx.id);
      fetchPrescriptions(buildListParams(page)).catch(() => { });
    } catch (err) {
      console.error('Refill failed:', err);
    }
  };

  // View and Print with full details fetched from GET /doctor-prescriptions/{id}
  const handleViewAndPrint = async (rx) => {
    setSelectedRxForPreview(rx);
    try {
      const fullRx = await fetchPrescriptionById(rx.id);
      if (fullRx) {
        setSelectedRxForPreview(fullRx);
      }
    } catch (err) {
      console.warn('Could not load fresh Rx from server, showing cached:', err);
    }
  };

  // Edit with full details fetched from GET /doctor-prescriptions/{id} (so MedicineId & full items are loaded)
  const handleOpenEdit = async (rx) => {
    setLoadingEditId(rx.id);
    try {
      const fullRx = await fetchPrescriptionById(rx.id);
      setEditingRx(fullRx || rx);
    } catch {
      setEditingRx(rx);
    } finally {
      setLoadingEditId(null);
    }
  };

  // Delete Prescription via DELETE /doctor-prescriptions/{id}
  const handleDeleteConfirm = async () => {
    if (!deleteConfirmId) return;
    setIsActionLoading(true);
    try {
      await deletePrescription(deleteConfirmId, deleteReason);
      setDeleteConfirmId(null);
      setDeleteReason('Prescription removed by physician');
      fetchPrescriptions(buildListParams(page)).catch(() => { });
    } catch {
      // Error toast already shown by store
    } finally {
      setIsActionLoading(false);
    }
  };

  // Cancel Prescription via POST /doctor-prescriptions/{id}/cancel
  const handleCancelConfirm = async () => {
    if (!cancelConfirmId) return;
    setIsActionLoading(true);
    try {
      await cancelPrescription(cancelConfirmId, cancelReason);
      setCancelConfirmId(null);
      setCancelReason('Prescription course cancelled by physician');
      fetchPrescriptions(buildListParams(page)).catch(() => { });
    } catch {
      // Error toast already shown by store
    } finally {
      setIsActionLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-800 shadow-2xs">
              <Pill className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  Prescription Management
                </h1>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                  {prescriptions.length} Records
                </span>
                {prescriptionsLoading && (
                  <RefreshCw className="w-3.5 h-3.5 text-teal-700 animate-spin" />
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Electronic clinical prescriptions with verified formulary dosage, digital signing, and institutional print letterheads
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchPrescriptions(buildListParams(page))}
            disabled={prescriptionsLoading}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors cursor-pointer border border-slate-200/80"
            title="Refresh Prescriptions"
          >
            <RefreshCw className={`w-4 h-4 ${prescriptionsLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Metric Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Prescriptions */}
        <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-xs flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
            <Pill className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Total Issued
            </span>
            <div className="text-2xl font-black text-slate-900 leading-none mt-1">
              {stats.total}
            </div>
            <span className="text-[10px] text-teal-700 font-medium">
              {stats.totalMeds} total prescribed items
            </span>
          </div>
        </div>

        {/* Active Regimens */}
        <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-xs flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Active Courses
            </span>
            <div className="text-2xl font-black text-slate-900 leading-none mt-1">
              {stats.active}
            </div>
            <span className="text-[10px] text-emerald-700 font-medium">
              Ongoing therapy regimens
            </span>
          </div>
        </div>

        {/* Dispensed by pharmacy */}
        <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-xs flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Dispensed
            </span>
            <div className="text-2xl font-black text-amber-700 leading-none mt-1">
              {stats.dispensed}
            </div>
            <span className="text-[10px] text-amber-700 font-medium">
              Given by pharmacy
            </span>
          </div>
        </div>

        {/* Today's Dispensation */}
        <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-xs flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Today's Orders
            </span>
            <div className="text-2xl font-black text-slate-900 leading-none mt-1">
              {stats.todayCount}
            </div>
            <span className="text-[10px] text-indigo-700 font-medium">
              Prescriptions today
            </span>
          </div>
        </div>
      </div>

      {/* Search Bar & Filter Controls */}
      <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by patient name, UHID, Rx #, diagnosis, drug name..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-2xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700 transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                Clear
              </button>
            )}
          </div>

          {/* Date Range, Sort & View Mode Switcher */}
          <div className="flex flex-wrap items-center gap-2 self-end md:self-center">
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                title="From Date"
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
              />
              <span className="text-slate-400 text-[10px]">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                title="To Date"
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
              />
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className="text-[10px] font-bold text-slate-500 hover:text-rose-600 px-1.5 cursor-pointer"
                >
                  Clear dates
                </button>
              )}
            </div>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              title="Sort order"
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-700 cursor-pointer"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>

            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200/80">
              <button
                onClick={() => setViewMode('grid')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${viewMode === 'grid'
                    ? 'bg-white text-teal-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                  }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grid View</span>
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${viewMode === 'table'
                    ? 'bg-white text-teal-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                  }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Clinical Table</span>
              </button>
            </div>
          </div>
        </div>

        {/* Filter Dropdown */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mr-1">
            <Filter className="w-3 h-3" /> Filter:
          </span>

          <div ref={filterDropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setIsFilterOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={isFilterOpen}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 border ${
                selectedFilter !== 'All'
                  ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/80'
              }`}
            >
              <span>{activeFilterOption?.label || 'All Records'}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full leading-none ${
                  selectedFilter !== 'All'
                    ? 'bg-teal-900/40 text-teal-100'
                    : 'bg-slate-200/80 text-slate-600'
                }`}
              >
                {activeFilterOption?.count ?? 0}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isFilterOpen ? 'rotate-180' : ''
                } ${selectedFilter !== 'All' ? 'text-teal-100' : 'text-slate-400'}`}
              />
            </button>

            <AnimatePresence>
              {isFilterOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  role="listbox"
                  aria-label="Filter prescriptions"
                  className="absolute left-0 top-full mt-2 z-30 w-64 sm:w-72 bg-white rounded-2xl border border-slate-200/90 shadow-xl py-1.5 max-h-80 overflow-y-auto"
                >
                  {[
                    { key: 'all', title: null },
                    { key: 'status', title: 'Status' },
                    { key: 'category', title: 'Specialty' },
                  ].map((section) => {
                    const items = filterCategories.filter((cat) => cat.group === section.key);
                    if (items.length === 0) return null;
                    return (
                      <div
                        key={section.key}
                        className={section.key !== 'all' ? 'mt-1 pt-1 border-t border-slate-100' : ''}
                      >
                        {section.title && (
                          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {section.title}
                          </div>
                        )}
                        {items.map((cat) => {
                          const isActive = selectedFilter === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              role="option"
                              aria-selected={isActive}
                              onClick={() => {
                                setSelectedFilter(cat.id);
                                setIsFilterOpen(false);
                              }}
                              className={`w-full px-3 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                isActive
                                  ? 'bg-teal-50 text-teal-800'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <span className="truncate">{cat.label}</span>
                              <span className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                                    isActive
                                      ? 'bg-teal-700 text-white'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {cat.count}
                                </span>
                                {isActive && <Check className="w-3.5 h-3.5 text-teal-700" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {selectedFilter !== 'All' && (
            <button
              type="button"
              onClick={() => {
                setSelectedFilter('All');
                setIsFilterOpen(false);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {prescriptionsError && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-900 text-xs flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{prescriptionsError}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchPrescriptions(buildListParams(page))}
            className="px-3 py-1 bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold rounded-lg border border-rose-300 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {filteredPrescriptions.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-100 shadow-xs space-y-3">
          <div className="w-16 h-16 rounded-3xl bg-slate-50 border border-slate-200 mx-auto flex items-center justify-center text-slate-400">
            <Pill className="w-8 h-8" />
          </div>
          <h3 className="text-base font-extrabold text-slate-800">
            No Prescriptions Found
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {search
              ? `No prescriptions match "${search}". Try adjusting your search query or filter.`
              : 'There are currently no prescriptions matching this category.'}
          </p>
          <button
            onClick={() => {
              setSearch('');
              setSelectedFilter('All');
              setFromDate('');
              setToDate('');
              setSortOrder('newest');
              setPage(1);
            }}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* Prescriptions Grid View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPrescriptions.map((rx) => {
            const isOnHold = rx.status === 'On Hold' || rx.status === 'Pending Review';
            const isCompleted = rx.status === 'Dispensed';
            const isCancelled = rx.status === 'Cancelled';
            const isDispensed = rx.status === 'Dispensed' || rx.status === 'Partially Dispensed';

            return (
              <motion.div
                key={rx.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="bg-white rounded-3xl p-5 border border-slate-200 hover:border-teal-400 hover:shadow-lg transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between pb-3.5 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-mono font-black text-teal-900 bg-teal-50 px-2.5 py-0.5 rounded-lg border border-teal-200">
                          {rx.rxNumber}
                        </span>
                        {rx.category && (
                          <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
                            {rx.category}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${isCancelled
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : isOnHold
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : isCompleted
                                  ? 'bg-slate-100 text-slate-600 border-slate-200'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}
                        >
                          {rx.status || 'New'}
                        </span>
                      </div>

                      <h3 className="font-black text-base text-slate-900 mt-2">
                        {rx.patientName}
                      </h3>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                        <span className="font-mono font-bold text-slate-600">{rx.uhid}</span>
                        {rx.age && (
                          <>
                            <span>•</span>
                            <span>{rx.age} Y / {rx.gender}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 flex items-center gap-1 font-mono justify-end">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {rx.date}
                      </span>
                      {rx.phone && (
                        <span className="text-[10px] text-slate-400 flex items-center gap-1 font-mono justify-end mt-1">
                          <Phone className="w-2.5 h-2.5" />
                          {rx.phone}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Diagnosis */}
                  <div className="my-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Clinical Indication / Diagnosis
                    </span>
                    <p className="text-xs font-bold text-slate-800 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100 line-clamp-2">
                      {rx.diagnosis}
                    </p>
                  </div>

                  {/* Prescribed Medicines Box */}
                  <div className="space-y-1.5 mb-3">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <span>Prescribed Drugs ({rx.medicinesCount || rx.medicines?.length || 0})</span>
                      <span className="text-teal-700 font-mono font-semibold">Database Verified</span>
                    </div>

                    <div className="space-y-1.5">
                      {rx.medicines?.length > 0 ? (
                        <>
                          {rx.medicines.slice(0, 3).map((m, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 bg-slate-50/90 rounded-2xl border border-slate-100 flex items-center justify-between text-xs hover:bg-teal-50/40 transition-colors"
                            >
                              <div className="min-w-0 pr-2">
                                <span className="font-extrabold text-slate-900 block truncate">
                                  {m.drugName}
                                </span>
                                <span className="text-[10px] text-slate-500 font-medium">
                                  {m.instructions || m.timing || 'After food'}
                                </span>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="text-[10px] font-mono font-bold text-teal-800 bg-white px-2 py-0.5 rounded-md border border-slate-200 inline-block">
                                  {m.dosage}
                                </span>
                                <span className="text-[10px] text-slate-500 block font-mono mt-0.5">
                                  {m.frequency}
                                </span>
                              </div>
                            </div>
                          ))}
                          {rx.medicines.length > 3 && (
                            <p className="text-[11px] text-slate-400 text-center font-bold py-1 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                              +{rx.medicines.length - 3} more prescribed medications
                            </p>
                          )}
                        </>
                      ) : rx.firstThreeDrugNames ? (
                        <div className="p-2.5 bg-slate-50/90 rounded-2xl border border-slate-100 text-xs text-slate-700 font-semibold">
                          {rx.firstThreeDrugNames}
                        </div>
                      ) : (
                        <div className="p-2.5 bg-slate-50/60 rounded-2xl border border-dashed border-slate-200 text-[11px] text-slate-400 text-center">
                          {rx.hasLabs ? 'Diagnostic lab requisition only' : 'Click View & Print for full items'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Instructions & Follow-up */}
                  <div className="p-2.5 bg-teal-50/40 rounded-2xl border border-teal-100/70 text-[11px] text-slate-700 space-y-1 mb-2">
                    {rx.generalAdvice && (
                      <p className="line-clamp-1">
                        <strong className="text-teal-900">Advice:</strong> {rx.generalAdvice}
                      </p>
                    )}
                    {rx.followUpDate && (
                      <p className="flex items-center gap-1 font-bold text-teal-950">
                        <Clock className="w-3 h-3 text-teal-700" />
                        <span>Review: {rx.followUpDate}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Action Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 mt-2">
                  <div className="flex items-center gap-1">
                    {/* Quick Refill */}
                    <button
                      onClick={() => handleDuplicateRefill(rx)}
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                      title="Duplicate prescription for follow-up refill"
                    >
                      <RotateCcw className="w-3 h-3 text-slate-600" />
                      <span>Refill</span>
                    </button>

                    {/* Edit */}
                    <button
                      onClick={() => handleOpenEdit(rx)}
                      disabled={loadingEditId === rx.id || isDispensed}
                      className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title={isDispensed ? 'Cannot edit after dispensing has started' : 'Edit Prescription'}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    {/* Cancel */}
                    <button
                      onClick={() => setCancelConfirmId(rx.id)}
                      disabled={isCancelled}
                      className="p-1.5 hover:bg-amber-50 text-slate-400 hover:text-amber-600 rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title={isCancelled ? 'Already cancelled' : 'Cancel Prescription Course'}
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => setDeleteConfirmId(rx.id)}
                      disabled={isDispensed}
                      className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title={isDispensed ? 'Cannot delete a Dispensed or Partially Dispensed prescription' : 'Delete Record'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* View & Print */}
                  <button
                    onClick={() => handleViewAndPrint(rx)}
                    className="px-3.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>View & Print</span>
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* Clinical Table View */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px] font-mono">
                  <th className="py-3.5 px-4 font-bold">Rx # & Date</th>
                  <th className="py-3.5 px-4 font-bold">Patient Details</th>
                  <th className="py-3.5 px-4 font-bold">Diagnosis / Indication</th>
                  <th className="py-3.5 px-4 font-bold">Prescribed Drugs</th>
                  <th className="py-3.5 px-4 font-bold">Follow-Up</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredPrescriptions.map((rx) => {
                  const isOnHold = rx.status === 'On Hold' || rx.status === 'Pending Review';
                  const isCompleted = rx.status === 'Dispensed';
                  const isCancelled = rx.status === 'Cancelled';
                  const isDispensed = rx.status === 'Dispensed' || rx.status === 'Partially Dispensed';

                  return (
                    <tr
                      key={rx.id}
                      className="hover:bg-teal-50/30 transition-colors group"
                    >
                      {/* Rx Ref & Date */}
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-black text-teal-900 bg-teal-50 px-2 py-0.5 rounded-lg border border-teal-200 block w-fit">
                          {rx.rxNumber}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono mt-1 block">
                          {rx.date}
                        </span>
                      </td>

                      {/* Patient Details */}
                      <td className="py-3.5 px-4">
                        <div className="font-black text-slate-900 text-xs">
                          {rx.patientName}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono mt-0.5">
                          <span>{rx.uhid}</span>
                          {rx.age && (
                            <>
                              <span>•</span>
                              <span>{rx.age}Y/{rx.gender?.[0]}</span>
                            </>
                          )}
                        </div>
                      </td>

                      {/* Diagnosis */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-bold text-slate-800 line-clamp-1">
                          {rx.diagnosis}
                        </p>
                        <span className="text-[10px] text-slate-400">
                          {rx.category || 'General Medicine'}
                        </span>
                      </td>

                      {/* Medicines */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1 flex-wrap max-w-xs">
                          {rx.medicines?.slice(0, 2).map((m, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200/80"
                            >
                              {m.drugName} ({m.dosage})
                            </span>
                          ))}
                          {rx.medicines?.length > 2 && (
                            <span className="text-[10px] text-teal-800 font-bold bg-teal-50 px-1.5 py-0.5 rounded">
                              +{rx.medicines.length - 2} more
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Follow-up */}
                      <td className="py-3.5 px-4 text-slate-600 text-[11px] font-mono">
                        {rx.followUpDate || 'SOS in 15 days'}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${isCancelled
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : isOnHold
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : isCompleted
                                  ? 'bg-slate-100 text-slate-600 border-slate-200'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}
                        >
                          {rx.status || 'New'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleViewAndPrint(rx)}
                            className="px-2.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1 cursor-pointer"
                            title="View & Print Official Letterhead"
                          >
                            <Printer className="w-3 h-3" />
                            <span>Print</span>
                          </button>
                          <button
                            onClick={() => handleDuplicateRefill(rx)}
                            className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            title="Quick Refill"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(rx)}
                            disabled={loadingEditId === rx.id || isDispensed}
                            className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={isDispensed ? 'Cannot edit after dispensing has started' : 'Edit'}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setCancelConfirmId(rx.id)}
                            disabled={isCancelled}
                            className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={isCancelled ? 'Already cancelled' : 'Cancel Prescription'}
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(rx.id)}
                            disabled={isDispensed}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={isDispensed ? 'Cannot delete a Dispensed or Partially Dispensed prescription' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Server Pagination Controls */}
      {(prescriptionsMeta?.totalPages || 1) > 1 && (
        <div className="flex items-center justify-between bg-white px-5 py-3 rounded-2xl border border-slate-200/80 shadow-2xs text-xs">
          <span className="text-slate-500 font-medium">
            Page <strong className="text-slate-900">{prescriptionsMeta?.page || page}</strong> of{' '}
            <strong className="text-slate-900">{prescriptionsMeta?.totalPages || 1}</strong> ({prescriptionsMeta?.total ?? prescriptions.length} total)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || prescriptionsLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={page >= (prescriptionsMeta?.totalPages || 1) || prescriptionsLoading}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Cancel Prescription Confirmation Dialog (POST /doctor-prescriptions/{id}/cancel with body: { reason }) */}
      <AnimatePresence>
        {cancelConfirmId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 max-w-sm w-full border border-slate-200 shadow-2xl text-left space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Ban className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Cancel Prescription?
                  </h3>
                  <p className="text-xs text-slate-500">
                    This will mark the prescription regimen as Cancelled in clinical records.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                  Reason for Cancellation *
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Patient allergic reaction / therapy discontinuation"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={() => setCancelConfirmId(null)}
                  disabled={isActionLoading}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Keep Active
                </button>
                <button
                  onClick={handleCancelConfirm}
                  disabled={isActionLoading || !cancelReason.trim()}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  {isActionLoading ? 'Cancelling...' : 'Confirm Cancellation'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Dialog (DELETE /doctor-prescriptions/{id} with body: { reason }) */}
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 max-w-sm w-full border border-slate-200 shadow-2xl text-left space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Delete Prescription?
                  </h3>
                  <p className="text-xs text-slate-500">
                    Are you sure you want to delete this prescription? This action cannot be undone.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                  Reason for Deletion *
                </label>
                <input
                  type="text"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="e.g. Created by mistake / duplicate entry"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  disabled={isActionLoading}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  disabled={isActionLoading || !deleteReason.trim()}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  {isActionLoading ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Prescription Preview & Print Modal */}
      {selectedRxForPreview && (
        <PrescriptionPreviewModal
          prescription={selectedRxForPreview}
          onClose={() => setSelectedRxForPreview(null)}
        />
      )}

      {/* Prescription Edit Modal */}
      {editingRx && (
        <PrescriptionFormModal
          editPrescription={editingRx}
          onClose={() => {
            setEditingRx(null);
            fetchPrescriptions(buildListParams(page)).catch(() => { });
          }}
        />
      )}
    </div>
  );
};
