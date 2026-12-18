import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../../stores/useDoctorStore';
import { calcQuantity } from '../../../../services/prescriptionService';
import {
  Pill,
  Plus,
  Trash2,
  Check,
  Sparkles,
  AlertCircle,
  Search,
  PackageCheck,
} from 'lucide-react';

const QUICK_SEARCH_CHIPS = [
  'Paracetamol',
  'Amoxicillin',
  'Azithromycin',
  'Cetirizine',
  'Ibuprofen',
  'Montelukast',
  'Dolo',
  'Crocin',
];

const BROWSE_SEED_TERMS = ['mg', 'ta', 'in', 'am'];

const isAbortError = (err) =>
  err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError';

export const RxQuickAdd = ({ medicines = [], onChange, category = 'Cardiology', onApplyPreset }) => {
  const { prescriptionOptions, searchMedicines, fetchPresets, prescriptionPresets } = useDoctorStore();

  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [dosage, setDosage] = useState('20mg');
  const [frequency, setFrequency] = useState('1-0-0 (Morning)');
  const [duration, setDuration] = useState('5 Days');
  const [instructions, setInstructions] = useState('Take after food');
  const [quantity, setQuantity] = useState(() => calcQuantity('1-0-0 (Morning)', '5 Days') || '');

  // Autocomplete & Browse state
  const [searchResults, setSearchResults] = useState([]);
  const [browseResults, setBrowseResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);
  const medicineInputRef = useRef(null);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const skipNextFocusRef = useRef(false);
  const justFocusedRef = useRef(false);
  const [medError, setMedError] = useState('');

  // Available options from store or fallback
  const frequencyOptions = prescriptionOptions?.frequencies || [
    '1-0-0 (Morning)',
    '1-0-1 (Twice daily)',
    '1-1-1 (Thrice daily)',
    '0-0-1 (Night)',
    'SOS (As needed)',
    'Stat (Immediate single dose)',
  ];

  const durationOptions = prescriptionOptions?.durations || [
    '3 Days',
    '5 Days',
    '7 Days',
    '14 Days',
    '30 Days',
    '60 Days',
    '90 Days',
    'Continuous',
  ];

  // Ensure default frequency/duration match allowed options when options load
  useEffect(() => {
    if (frequencyOptions.length > 0 && !frequencyOptions.includes(frequency)) {
      setFrequency(frequencyOptions[0]);
    }
    if (durationOptions.length > 0 && !durationOptions.includes(duration)) {
      setDuration(durationOptions[0]);
    }
  }, [frequencyOptions, durationOptions]);

  // Quantity = doses per day x days. Doctor can still edit it; SOS / Continuous must be entered.
  useEffect(() => {
    setQuantity(calcQuantity(frequency, duration) || '');
  }, [frequency, duration]);

  // Fetch presets for this category from backend
  useEffect(() => {
    if (category) {
      fetchPresets(category);
    }
  }, [category, fetchPresets]);

  const apiPresets = prescriptionPresets[category] || [];

  const startNewRequest = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const reqId = ++requestIdRef.current;
    return { reqId, signal: controller.signal };
  };

  // Cleanup any in-flight search on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  // Load formulary browse list from GET /doctor-prescriptions/medicines
  const loadBrowseMedicines = async (forceInStock = inStockOnly) => {
    const { reqId, signal } = startNewRequest();
    setIsSearching(true);
    setSearchError('');
    try {
      // The whole formulary in one call (GET /doctor-prescriptions/medicines with no q).
      // Until the backend/SP accept a blank search this fails or comes back empty, and the
      // list falls back to the old seed-term searches below (which can miss medicines).
      const all = await searchMedicines('', 500, {
        browse: true,
        ...(forceInStock ? { inStockOnly: true } : {}),
        throwOnError: true,
        signal,
      }).catch((err) => {
        if (isAbortError(err)) throw err;
        return [];
      });
      if (reqId !== requestIdRef.current) return [];
      // Use it only when it carries real stock; a list without stock figures would show "Stock: 0" for everything.
      if (all.length > 0 && all.every((m) => m.stockKnown)) {
        const sorted = [...all].sort((a, b) => String(a.drugName || '').localeCompare(String(b.drugName || '')));
        setBrowseResults(sorted);
        setHasSearched(true);
        return sorted;
      }

      const settled = await Promise.allSettled(
        BROWSE_SEED_TERMS.map((term) =>
          searchMedicines(term, 50, {
            ...(forceInStock ? { inStockOnly: true } : {}),
            throwOnError: true,
            signal,
          })
        )
      );
      if (reqId !== requestIdRef.current) return [];

      const byId = new Map();
      let successCount = 0;
      let firstError = '';
      settled.forEach((res) => {
        if (res.status === 'fulfilled') {
          successCount += 1;
          if (Array.isArray(res.value)) {
            res.value.forEach((item) => {
              if (item?.medicineId && !byId.has(item.medicineId)) {
                byId.set(item.medicineId, item);
              }
            });
          }
        } else if (!isAbortError(res.reason) && !firstError) {
          firstError = res.reason?.message || 'Unable to load pharmacy inventory.';
        }
      });

      if (successCount === 0 && firstError) {
        setSearchError(firstError);
        setBrowseResults([]);
        setHasSearched(true);
        return [];
      }

      const combined = Array.from(byId.values()).sort((a, b) =>
        String(a.drugName || '').localeCompare(String(b.drugName || ''))
      );
      setBrowseResults(combined);
      setHasSearched(true);
      return combined;
    } catch (err) {
      if (reqId === requestIdRef.current && !isAbortError(err)) {
        setSearchError(err?.message || 'Unable to load pharmacy inventory.');
        setHasSearched(true);
      }
      return [];
    } finally {
      if (reqId === requestIdRef.current) {
        setIsSearching(false);
      }
    }
  };

  // Execute live query search against GET /doctor-prescriptions/medicines?q=...
  const executeQuerySearch = async (queryStr, forceInStock = inStockOnly) => {
    const q = String(queryStr || '').trim();
    if (q.length < 2) return [];
    const { reqId, signal } = startNewRequest();
    setIsSearching(true);
    setSearchError('');
    try {
      const results = await searchMedicines(q, 20, {
        ...(forceInStock ? { inStockOnly: true } : {}),
        throwOnError: true,
        signal,
      });
      if (reqId !== requestIdRef.current) return [];
      const list = Array.isArray(results) ? results : [];
      setSearchResults(list);
      setHasSearched(true);
      return list;
    } catch (err) {
      if (reqId === requestIdRef.current && !isAbortError(err)) {
        setSearchResults([]);
        setSearchError(err?.message || 'Failed to search pharmacy inventory.');
        setHasSearched(true);
      }
      return [];
    } finally {
      if (reqId === requestIdRef.current) {
        setIsSearching(false);
      }
    }
  };

  // Triggered when clicking Search button or focusing the search bar
  const handleTriggerSearch = async (overrideInStock = inStockOnly) => {
    const useInStock = typeof overrideInStock === 'boolean' ? overrideInStock : inStockOnly;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setShowDropdown(true);
    setMedError('');
    setSearchError('');
    const q = searchText.trim();
    if (q.length >= 2) {
      await executeQuerySearch(q, useInStock);
    } else {
      await loadBrowseMedicines(useInStock);
    }
  };

  // Handle "In stock only" toggle cleanly
  const handleToggleInStock = (checked) => {
    setInStockOnly(checked);
    setBrowseResults([]);
    setSearchError('');
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (showDropdown) {
      const q = searchText.trim();
      if (q.length >= 2) {
        executeQuerySearch(q, checked);
      } else {
        loadBrowseMedicines(checked);
      }
    }
  };

  // Debounced live search against GET /doctor-prescriptions/medicines?q=...
  useEffect(() => {
    const q = searchText.trim();
    if (selectedMedicine && (selectedMedicine.drugName || selectedMedicine.name) === q) {
      return;
    }

    if (!q || q.length < 2) {
      setSearchResults([]);
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      setShowDropdown(true);
      executeQuerySearch(q, inStockOnly);
    }, 250);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [searchText, selectedMedicine]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
        }
        setIsSearching(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleApplyApiPreset = (preset) => {
    const drugsToAdd = Array.isArray(preset.medicines)
      ? preset.medicines
      : Array.isArray(preset.drugs)
        ? preset.drugs
        : [];

    if (drugsToAdd.length > 0) {
      const existingIds = new Set(medicines.map((m) => Number(m.medicineId)));
      const validItems = drugsToAdd
        .filter((d) => {
          const id = Number(d.MedicineId ?? d.medicineId ?? d.id);
          return Number.isInteger(id) && id > 0 && !existingIds.has(id);
        })
        .map((d) => {
          const id = Number(d.MedicineId ?? d.medicineId ?? d.id);
          const freq = d.frequency || frequencyOptions[0] || '1-0-0 (Morning)';
          const dur = d.duration || durationOptions[1] || '5 Days';
          const qty = Number(d.quantity ?? d.prescribedQuantity) || calcQuantity(freq, dur);
          return {
            medicineId: id,
            MedicineId: id,
            drugName: d.drugName || d.name || d.MedicineName || `Medicine #${id}`,
            dosage: d.dosage || d.strength || '1 tablet',
            frequency: freq,
            duration: dur,
            instructions: d.instructions || 'Take after food',
            quantity: qty,
            prescribedQuantity: qty,
          };
        });

      if (validItems.length > 0) {
        onChange([...medicines, ...validItems]);
      }
    }

    if (typeof onApplyPreset === 'function') {
      onApplyPreset(preset);
    }
  };

  const handleSelectSearchResult = (result) => {
    const medId = Number(result.MedicineId ?? result.medicineId ?? result.id);
    if (!Number.isInteger(medId) || medId <= 0) {
      setMedError('Selected item does not have a valid database MedicineId.');
      return;
    }

    const name = result.drugName || result.name || result.MedicineName || '';
    setSelectedMedicine({ ...result, medicineId: medId, MedicineId: medId, drugName: name });
    setSearchText(name);
    setDosage(result.dosage || result.strength || '1 tablet');
    if (result.frequency) setFrequency(result.frequency);
    if (result.duration) setDuration(result.duration);
    if (result.instructions) setInstructions(result.instructions);
    if (result.quantity) setQuantity(Number(result.quantity));
    setMedError('');
    setShowDropdown(false);
  };

  const handleQuickSearchChip = (term) => {
    setSelectedMedicine(null);
    setSearchText(term);
    setMedError('');
    setSearchError('');
    setShowDropdown(true);
    skipNextFocusRef.current = true;
    if (medicineInputRef.current) {
      medicineInputRef.current.focus();
    }
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    executeQuerySearch(term, inStockOnly);
  };

  const handleAddMedicine = (e) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
      e.stopPropagation();
    }

    if (!selectedMedicine || !Number.isInteger(Number(selectedMedicine.medicineId)) || Number(selectedMedicine.medicineId) <= 0) {
      setMedError(
        'Please search and pick a medicine from the live inventory dropdown so its database MedicineId is attached.'
      );
      setShowDropdown(true);
      if (medicineInputRef.current) {
        medicineInputRef.current.focus();
      }
      return;
    }

    if (!dosage.trim()) {
      setMedError('Please enter dosage / strength (e.g. 500mg, 1 tablet).');
      return;
    }

    const parsedQty = Number(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty < 1) {
      setMedError('Quantity must be at least 1.');
      return;
    }

    setMedError('');

    const medId = Number(selectedMedicine.medicineId);
    const newMed = {
      id: `med-${medId}-${Date.now()}`,
      medicineId: medId,
      MedicineId: medId,
      drugName: selectedMedicine.drugName || selectedMedicine.name || searchText.trim(),
      genericName: selectedMedicine.genericName || '',
      dosageForm: selectedMedicine.dosageForm || '',
      dosage: dosage.trim(),
      frequency: frequency || frequencyOptions[0] || '1-0-0 (Morning)',
      duration: duration || durationOptions[1] || '5 Days',
      instructions: (instructions || 'Take after food').trim(),
      quantity: Math.floor(parsedQty),
      prescribedQuantity: Math.floor(parsedQty),
    };

    onChange([...medicines, newMed]);
    setSelectedMedicine(null);
    setSearchText('');
    setSearchResults([]);
    setHasSearched(false);
    setDosage('20mg');
    setFrequency(frequencyOptions[0] || '1-0-0 (Morning)');
    setDuration(durationOptions[1] || '5 Days');
    setInstructions('Take after food');
    setQuantity(calcQuantity(frequencyOptions[0] || '1-0-0 (Morning)', durationOptions[1] || '5 Days') || '');
    setShowDropdown(false);
  };

  const handleRemove = (index) => {
    onChange(medicines.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      {/* 1. Category Presets & Quick Medicine Search */}
      <div className="space-y-2">
        {apiPresets.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-teal-700" />
                <span>{category} Clinical Presets (Database Verified)</span>
              </span>
              <span className="text-[10px] text-slate-400 font-normal">1-Click Regimens</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {apiPresets.map((preset, pIdx) => (
                <button
                  type="button"
                  key={preset.id || `preset-${pIdx}`}
                  onClick={() => handleApplyApiPreset(preset)}
                  className="px-2.5 py-1 bg-teal-100/70 hover:bg-teal-200/80 text-teal-950 border border-teal-300 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1.5"
                  title={`Preset template: ${preset.title || preset.name || category}`}
                >
                  <Plus className="w-3 h-3 text-teal-800" />
                  <span>{preset.title || preset.name || `${category} Pack #${pIdx + 1}`}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
            Quick Lookup:
          </label>
          <select
            value={QUICK_SEARCH_CHIPS.includes(searchText) ? searchText : ''}
            onChange={(e) => {
              if (e.target.value) {
                handleQuickSearchChip(e.target.value);
              }
            }}
            className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:ring-1 focus:ring-teal-700 focus:outline-none"
          >
            <option value="">Select quick medicine...</option>
            {QUICK_SEARCH_CHIPS.map((term) => (
              <option key={term} value={term}>
                {term}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 2. Prescribed Medications Table */}
      {medicines.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-2xs">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-400 font-mono uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3">#</th>
                <th className="py-2.5 px-3">Medicine & Strength</th>
                <th className="py-2.5 px-3">Frequency</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-3">Qty</th>
                <th className="py-2.5 px-3">Instructions</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white font-medium">
              <AnimatePresence>
                {medicines.map((m, idx) => {
                  const hasValidId = Number.isInteger(Number(m.medicineId)) && Number(m.medicineId) > 0;
                  return (
                    <motion.tr
                      key={m.id || `${m.medicineId}-${idx}`}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      className="hover:bg-teal-50/30 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono text-slate-400 font-bold">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold text-slate-900">{m.drugName || m.name || `Medicine #${m.medicineId}`}</span>
                          {hasValidId ? (
                            <span className="text-[9px] font-mono font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                              ID #{m.medicineId}
                            </span>
                          ) : (
                            <span className="text-[9px] font-mono font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                              Missing ID
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-100 inline-block mt-0.5">
                          {m.dosage}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 text-[11px] font-bold">
                        {m.frequency}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 text-[11px]">
                        {m.duration}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-teal-800 text-[11px] font-bold">
                        {m.quantity || m.prescribedQuantity || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 text-[11px] italic max-w-[140px] truncate">
                        {m.instructions}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemove(idx)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove drug"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      )}

      {/* 3. Live Medicine Search & Add Form */}
      <div className="p-4 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-3">

        {medError && (
          <div className="p-2.5 px-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="font-semibold">{medError}</span>
          </div>
        )}

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Medicine Search with Live GET /doctor-prescriptions/medicines?q=... Autocomplete */}
            <div className="relative" ref={dropdownRef}>
              <div className="flex items-center justify-between mb-1 gap-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase block">
                  Search & Pick Medicine *
                </label>
                <div className="flex items-center gap-2">
                  {isSearching && (
                    <span className="text-[9px] text-teal-700 font-mono animate-pulse">
                      Searching...
                    </span>
                  )}
                  <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => handleToggleInStock(e.target.checked)}
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-600 w-3 h-3"
                    />
                    <span>In stock only</span>
                  </label>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    ref={medicineInputRef}
                    type="text"
                    value={searchText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchText(val);
                      if (selectedMedicine) {
                        setSelectedMedicine(null);
                      }
                      if (medError) setMedError('');
                      if (searchError) setSearchError('');
                      setShowDropdown(true);
                    }}
                    onFocus={() => {
                      if (skipNextFocusRef.current) {
                        skipNextFocusRef.current = false;
                        return;
                      }
                      justFocusedRef.current = true;
                      setTimeout(() => {
                        justFocusedRef.current = false;
                      }, 150);
                      if (!showDropdown) {
                        handleTriggerSearch();
                      }
                    }}
                    onClick={() => {
                      if (justFocusedRef.current) {
                        justFocusedRef.current = false;
                        return;
                      }
                      if (!showDropdown) {
                        handleTriggerSearch();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (selectedMedicine) {
                          handleAddMedicine(e);
                        } else if (searchResults.length > 0 && searchText.trim().length >= 2) {
                          handleSelectSearchResult(searchResults[0]);
                        } else {
                          handleTriggerSearch();
                        }
                      }
                    }}
                    placeholder="Type medicine name (e.g. Para, Amox, Dolo)..."
                    className={`w-full pl-3 pr-8 py-1.5 bg-white border rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-1 ${selectedMedicine
                      ? 'border-emerald-400 focus:ring-emerald-600'
                      : 'border-slate-200 focus:ring-teal-700'
                      }`}
                  />
                  {selectedMedicine && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleTriggerSearch()}
                  className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1 shrink-0 cursor-pointer shadow-2xs"
                  title="Search hospital pharmacy medicines"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Search</span>
                </button>
              </div>

              {/* Autocomplete & Browse Dropdown */}
              {showDropdown && (() => {
                const trimmed = searchText.trim();
                const isQuerySearch = trimmed.length >= 2;
                const filteredBrowse =
                  trimmed.length === 1
                    ? browseResults.filter((item) => {
                        const qLower = trimmed.toLowerCase();
                        return (
                          String(item.drugName || item.name || '').toLowerCase().includes(qLower) ||
                          String(item.genericName || '').toLowerCase().includes(qLower) ||
                          String(item.categoryName || '').toLowerCase().includes(qLower)
                        );
                      })
                    : browseResults;
                const displayedResults = isQuerySearch ? searchResults : filteredBrowse;
                return (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-30 max-h-60 overflow-y-auto divide-y divide-slate-100">
                  <div className="px-3 py-1.5 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between sticky top-0 z-10 border-b border-slate-100">
                    <span>
                      {isQuerySearch
                        ? `Search Results (${displayedResults.length})`
                        : `Hospital Pharmacy Medicines (${displayedResults.length})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDropdown(false);
                        if (abortControllerRef.current) {
                          abortControllerRef.current.abort();
                        }
                        setIsSearching(false);
                      }}
                      className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {isSearching ? (
                    <div className="px-3 py-3 text-xs text-slate-500 text-center">
                      Loading hospital medicines...
                    </div>
                  ) : searchError ? (
                    <div className="px-3 py-3 text-xs text-rose-700 text-center space-y-2">
                      <p className="font-semibold">{searchError}</p>
                      <button
                        type="button"
                        onClick={() => handleTriggerSearch()}
                        className="px-3 py-1 bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                      >
                        Retry Search
                      </button>
                    </div>
                  ) : displayedResults.length > 0 ? (
                    displayedResults.map((item) => {
                      const itemName = item.drugName || item.name || '';
                      const isInactive = item.isActive === false;
                      const outOfStock = Number(item.availableStock) <= 0;
                      return (
                        <button
                          key={item.medicineId}
                          type="button"
                          disabled={isInactive}
                          onClick={() => handleSelectSearchResult(item)}
                          className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors ${isInactive
                            ? 'opacity-50 cursor-not-allowed bg-slate-50'
                            : 'hover:bg-teal-50 cursor-pointer'
                            }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 truncate">{itemName}</span>
                              {item.strength && (
                                <span className="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-1.5 rounded border border-teal-100">
                                  {item.strength}
                                </span>
                              )}
                              {item.dosageForm && (
                                <span className="text-[10px] text-slate-500">({item.dosageForm})</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono mt-0.5">
                              <span>ID #{item.medicineId}</span>
                              {item.genericName && <span>• {item.genericName}</span>}
                              {item.categoryName && <span>• {item.categoryName}</span>}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded border inline-flex items-center gap-1 ${isInactive
                                ? 'bg-slate-100 text-slate-500 border-slate-200'
                                : outOfStock
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                }`}
                            >
                              <PackageCheck className="w-2.5 h-2.5" />
                              {isInactive ? 'Inactive' : `Stock: ${item.availableStock ?? 0}`}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  ) : hasSearched ? (
                    <div className="px-3 py-3 text-xs text-slate-500 text-center space-y-2">
                      <p>
                        {inStockOnly
                          ? `No in-stock medicines found${isQuerySearch ? ` for "${trimmed}"` : ''} (matching inventory items currently have 0 stock).`
                          : isQuerySearch
                            ? `No medicines found in database for "${trimmed}".`
                            : 'No medicines returned from pharmacy inventory.'}
                      </p>
                      {inStockOnly ? (
                        <button
                          type="button"
                          onClick={() => handleToggleInStock(false)}
                          className="px-3 py-1 bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                        >
                          Show all medicines (including out of stock)
                        </button>
                      ) : isQuerySearch ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchText('');
                            setSelectedMedicine(null);
                            loadBrowseMedicines(false);
                          }}
                          className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded-lg cursor-pointer"
                        >
                          Browse all pharmacy medicines
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                );
              })()}
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                Strength / Dosage *
              </label>
              <input
                type="text"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddMedicine(e);
                  }
                }}
                placeholder="e.g. 40mg, 500mg, 1 tablet"
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-teal-700"
              >
                {frequencyOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                Duration
              </label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-teal-700"
              >
                {durationOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                Quantity *
              </label>
              <input
                type="number"
                min="1"
                max="500"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddMedicine(e);
                  }
                }}
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-700"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                Instructions
              </label>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddMedicine(e);
                  }
                }}
                placeholder="After food, with water..."
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-700"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleAddMedicine}
              className="px-4 py-2 bg-teal-800 hover:bg-teal-900 text-white text-xs font-bold rounded-xl transition-all shadow-2xs cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add to Prescription</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
