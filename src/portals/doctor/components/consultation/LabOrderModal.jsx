import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LAB_INVESTIGATIONS } from '../../data/medicalDictionary';
import { TestTube2, Check, X, Search, Activity } from 'lucide-react';

export const LabOrderModal = ({
  currentOrders = [],
  initialPriority = 'Routine',
  initialNotes = '',
  onSave,
  onClose,
}) => {
  const [selectedTests, setSelectedTests] = useState(currentOrders || []);
  const [priority, setPriority] = useState(initialPriority || 'Routine');
  const [clinicalNotes, setClinicalNotes] = useState(initialNotes || '');
  const [search, setSearch] = useState('');

  const filteredTests = LAB_INVESTIGATIONS.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.department.toLowerCase().includes(search.toLowerCase())
  );

  const toggleTest = (testName) => {
    if (selectedTests.includes(testName)) {
      setSelectedTests(selectedTests.filter((t) => t !== testName));
    } else {
      setSelectedTests([...selectedTests, testName]);
    }
  };

  const handleConfirm = () => {
    onSave(selectedTests, priority, clinicalNotes);
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 16 }}
          transition={{ type: 'spring', damping: 26, stiffness: 320 }}
          className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-gray-100 p-6 z-10 max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-700">
                <TestTube2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-gray-900">
                  Order Diagnostic Investigations
                </h3>
                <p className="text-xs text-gray-500">
                  Pathology, Biochemistry & Advanced Cardiac Imaging
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Priority & Search */}
          <div className="py-3 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Priority:</span>
                {['Routine', 'Urgent', 'STAT'].map((p) => (
                  <button
                    type="button"
                    key={p}
                    onClick={() => setPriority(p)}
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                      priority === p
                        ? p === 'STAT'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-purple-700 text-white border-purple-700'
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <span className="text-xs font-semibold text-purple-700 font-mono">
                {selectedTests.length} selected
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tests (e.g. Troponin, Lipid, ECG, Echo)..."
                className="w-full pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-purple-600"
              />
            </div>
          </div>

          {/* Test List */}
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-64 my-2">
            {filteredTests.map((test) => {
              const isChecked = selectedTests.includes(test.name);
              return (
                <motion.div
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  key={test.id}
                  onClick={() => toggleTest(test.name)}
                  className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                    isChecked
                      ? 'bg-purple-50/70 border-purple-300 text-purple-950 font-semibold'
                      : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-4 h-4 rounded flex items-center justify-center border ${
                        isChecked
                          ? 'bg-purple-700 border-purple-700 text-white'
                          : 'border-gray-300 bg-white'
                      }`}
                    >
                      {isChecked && <Check className="w-3 h-3" />}
                    </div>
                    <div>
                      <span className="text-xs block leading-snug">{test.name}</span>
                      <span className="text-[10px] text-gray-400 block">{test.department}</span>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                    TAT: {test.turnAroundTime}
                  </span>
                </motion.div>
              );
            })}
          </div>

          {/* Clinical Note for Lab Technician */}
          <div className="mt-2">
            <label className="block text-[10px] font-bold text-gray-600 uppercase mb-1">
              Clinical Indication / Note for Laboratory:
            </label>
            <input
              type="text"
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              placeholder="e.g. Rule out acute coronary event, baseline pre-op assessment..."
              className="w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800"
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-gray-100 mt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={handleConfirm}
              className="px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Confirm Order ({selectedTests.length})</span>
            </motion.button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
