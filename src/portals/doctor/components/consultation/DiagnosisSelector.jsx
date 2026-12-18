import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ICD10_DIAGNOSES } from '../../data/medicalDictionary';
import { Search, Plus, X, Tag, Sparkles, Check, Bookmark } from 'lucide-react';

export const DiagnosisSelector = ({ selectedDiagnoses = [], onChange }) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [customInput, setCustomInput] = useState('');

  const categories = ['All', 'Cardiac', 'Vascular', 'Endocrine'];

  const filtered = ICD10_DIAGNOSES.filter((d) => {
    const matchesQuery =
      d.name.toLowerCase().includes(query.toLowerCase()) ||
      d.code.toLowerCase().includes(query.toLowerCase()) ||
      d.category.toLowerCase().includes(query.toLowerCase());

    const matchesCategory =
      activeCategory === 'All'
        ? true
        : activeCategory === 'Cardiac'
          ? d.category.includes('Cardio') || d.category.includes('Ischemic') || d.category.includes('Heart')
          : activeCategory === 'Vascular'
            ? d.category.includes('Vascular') || d.category.includes('Hypertension')
            : d.category.includes('Metabolic') || d.category.includes('Diabetes');

    return matchesQuery && matchesCategory;
  });

  const handleAdd = (diag) => {
    if (!selectedDiagnoses.some((d) => d.code === diag.code)) {
      onChange([...selectedDiagnoses, diag]);
    }
    setQuery('');
  };

  const handleRemove = (code) => {
    onChange(selectedDiagnoses.filter((d) => d.code !== code));
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    if (!customInput.trim()) return;
    const custom = {
      code: 'PROV-' + Math.floor(100 + Math.random() * 900),
      name: customInput.trim(),
      category: 'Provisional Clinical',
    };
    onChange([...selectedDiagnoses, custom]);
    setCustomInput('');
  };

  return (
    <div className="space-y-3">
      {/* 1. Selected Diagnoses Chips */}
      <div className="flex flex-wrap items-center gap-2 min-h-[38px] p-2 bg-slate-50/70 border border-slate-200/70 rounded-2xl">
        {selectedDiagnoses.length === 0 ? (
          <span className="text-xs text-slate-400 italic px-2 flex items-center gap-1.5">
            <Bookmark className="w-3.5 h-3.5 text-slate-300" />
            No diagnoses selected yet. Choose from quick clinical suggestions or search below.
          </span>
        ) : (
          <AnimatePresence>
            {selectedDiagnoses.map((d) => (
              <motion.span
                key={d.code}
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                className="inline-flex items-center gap-2 bg-white text-slate-900 border border-teal-200/80 px-3 py-1 rounded-xl text-xs font-semibold shadow-2xs group hover:border-teal-400 transition-all"
              >
                <span>{d.name}</span>
                <button
                  type="button"
                  onClick={() => handleRemove(d.code)}
                  className="p-0.5 hover:bg-rose-50 hover:text-rose-600 rounded-md transition-colors text-slate-400 cursor-pointer"
                  title="Remove diagnosis"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.span>
            ))}
          </AnimatePresence>
        )}
      </div>

      {/* 2. Search & Category Filters */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by ICD-10 code, disease name, or keyword (e.g. Angina, I20.9)..."
              className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 transition-all"
            />
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {categories.map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${activeCategory === cat
                  ? 'bg-teal-800 text-white border-teal-800 shadow-2xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/80'
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Quick Suggestions Grid */}
        <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-1 bg-slate-50/50 rounded-xl border border-slate-100">
          {filtered.slice(0, 8).map((d) => {
            const isSelected = selectedDiagnoses.some((s) => s.code === d.code);

            return (
              <button
                type="button"
                key={d.code}
                disabled={isSelected}
                onClick={() => handleAdd(d)}
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-all text-left flex items-center gap-1.5 cursor-pointer ${isSelected
                  ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                  : 'bg-white hover:bg-teal-50 hover:border-teal-300 text-slate-700 border-slate-200/80 shadow-2xs hover:shadow-xs'
                  }`}
              >
                <span className="font-mono font-bold text-slate-500 text-[10px]">{d.code}</span>
                <span className="truncate max-w-[200px]">{d.name}</span>
                {isSelected ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Plus className="w-3 h-3 text-teal-600" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Quick Custom Free-Text Diagnosis Input */}
      <form onSubmit={handleAddCustom} className="flex gap-2 pt-1">
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          placeholder="Or type custom provisional diagnosis..."
          className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-700"
        />
        <button
          type="submit"
          className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition-all shadow-2xs cursor-pointer flex items-center gap-1"
        >
          <Plus className="w-3 h-3" />
          <span>Add Custom</span>
        </button>
      </form>
    </div>
  );
};
