import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  Heart,
  Thermometer,
  Wind,
  Weight,
  Droplets,
  Edit3,
  Check,
  RotateCcw,
} from 'lucide-react';

export const VitalsGrid = ({ vitals = {}, onUpdateVitals }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [localVitals, setLocalVitals] = useState(vitals || {});

  const handleChange = (key, val) => {
    const updated = { ...localVitals, [key]: val };
    setLocalVitals(updated);
    if (onUpdateVitals) onUpdateVitals(updated);
  };

  // Determine if BP or Pulse are elevated
  const bpVal = localVitals.bp || '120/80 mmHg';
  const systolic = parseInt(bpVal.split('/')[0], 10);
  const isHighBp = systolic >= 140;
  const isOptimalBp = systolic <= 120;

  const spo2Val = parseInt(localVitals.spo2 || '98', 10);
  const isLowSpo2 = spo2Val < 95;

  const pulseVal = parseInt(localVitals.pulse || '74', 10);
  const isHighPulse = pulseVal > 100;
  const isLowPulse = pulseVal < 55;

  const vitalsCards = [
    {
      id: 'bp',
      label: 'Blood Pressure',
      value: localVitals.bp || '120/80',
      unit: 'mmHg',
      icon: Activity,
      flag: isHighBp ? 'Elevated' : isOptimalBp ? 'Optimal' : 'Normal',
      flagColor: isHighBp
        ? 'bg-rose-50 text-rose-800 border-rose-200'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200',
      glowColor: isHighBp ? 'text-rose-600' : 'text-teal-700',
    },
    {
      id: 'pulse',
      label: 'Heart Rate',
      value: localVitals.pulse || '74',
      unit: 'bpm',
      icon: Heart,
      flag: isHighPulse ? 'Tachycardia' : isLowPulse ? 'Bradycardia' : 'Normal Sinus',
      flagColor: isHighPulse || isLowPulse
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200',
      glowColor: 'text-rose-500',
      isPulseAnimated: true,
    },
    {
      id: 'spo2',
      label: 'SpO2 Oxygen',
      value: localVitals.spo2 || '98',
      unit: '%',
      icon: Wind,
      flag: isLowSpo2 ? 'Desaturating' : 'Room Air',
      flagColor: isLowSpo2
        ? 'bg-rose-50 text-rose-800 border-rose-200 animate-pulse'
        : 'bg-sky-50 text-sky-800 border-sky-200',
      glowColor: 'text-sky-600',
    },
    {
      id: 'temp',
      label: 'Body Temp',
      value: localVitals.temp || '98.4',
      unit: '°F',
      icon: Thermometer,
      flag: parseFloat(localVitals.temp || '98.4') > 100 ? 'Febrile' : 'Afebrile',
      flagColor: parseFloat(localVitals.temp || '98.4') > 100
        ? 'bg-rose-50 text-rose-800 border-rose-200'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200',
      glowColor: 'text-amber-600',
    },
    {
      id: 'rbs',
      label: 'Random Blood Sugar',
      value: localVitals.rbs || '110',
      unit: 'mg/dL',
      icon: Droplets,
      flag: parseInt(localVitals.rbs || '110', 10) > 140 ? 'High' : 'Euglycemic',
      flagColor: parseInt(localVitals.rbs || '110', 10) > 140
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200',
      glowColor: 'text-indigo-600',
    },
    {
      id: 'weight',
      label: 'Weight & BMI',
      value: localVitals.weight ? `${localVitals.weight}` : '72 kg',
      unit: `BMI ${localVitals.bmi || '24.2'}`,
      icon: Weight,
      flag: 'Normoweight',
      flagColor: 'bg-slate-100 text-slate-700 border-slate-200',
      glowColor: 'text-slate-600',
    },
  ];

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-3xl p-5 border border-slate-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-3.5 relative overflow-hidden">
      {/* Background Accent */}
      <div className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 bg-teal-500/5 rounded-full blur-xl" />

      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100 relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-800 shadow-2xs">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              Triage Vitals & Clinical Baseline
            </h4>
            <span className="text-[10px] text-slate-400 font-mono">
              RECORDED AT TRIAGE DESK • REAL-TIME HUD
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsEditing(!isEditing)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-2xs ${
            isEditing
              ? 'bg-teal-800 text-white border-teal-800'
              : 'bg-slate-50 hover:bg-teal-50 text-teal-800 border-slate-200/80'
          }`}
        >
          {isEditing ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Save Vitals</span>
            </>
          ) : (
            <>
              <Edit3 className="w-3.5 h-3.5" />
              <span>Adjust Vitals</span>
            </>
          )}
        </button>
      </div>

      {/* Vitals Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 relative z-10">
        {vitalsCards.map((item) => {
          const Icon = item.icon;

          return (
            <motion.div
              key={item.id}
              whileHover={{ y: -3, transition: { duration: 0.15 } }}
              className="p-3.5 bg-gradient-to-b from-slate-50/70 to-white rounded-2xl border border-slate-200/80 shadow-2xs hover:border-teal-300 hover:shadow-xs transition-all space-y-1.5 relative overflow-hidden"
            >
              {/* Card Header */}
              <div className="flex items-center justify-between">
                <div className={`p-1.5 rounded-lg bg-white border border-slate-200/60 shadow-2xs ${item.glowColor}`}>
                  <Icon className={`w-3.5 h-3.5 ${item.isPulseAnimated ? 'animate-pulse' : ''}`} />
                </div>
                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border ${item.flagColor}`}>
                  {item.flag}
                </span>
              </div>

              {/* Label */}
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block truncate">
                {item.label}
              </span>

              {/* Value & Unit */}
              {isEditing ? (
                <input
                  type="text"
                  value={localVitals[item.id] || ''}
                  onChange={(e) => handleChange(item.id, e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-teal-500 rounded-lg bg-white font-mono font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-700"
                />
              ) : (
                <div className="flex items-baseline gap-1">
                  <span className="text-base sm:text-lg font-black font-mono text-slate-900 tracking-tight">
                    {item.value}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 font-mono">
                    {item.unit}
                  </span>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
