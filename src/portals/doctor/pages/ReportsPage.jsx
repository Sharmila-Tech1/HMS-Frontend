import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../stores/useDoctorStore';
import { AnimatedCounter } from '../components/common/AnimatedCounter';
import {
  Users,
  Building2,
  Calendar,
  MoreVertical,
  TrendingUp,
  Search,
  Bell,
  MessageSquare,
  ChevronDown,
  CalendarCheck,
  Check,
  Zap,
} from 'lucide-react';

export const ReportsPage = () => {
  const { clinicalStats, activeDoctor, toggleNotificationDrawer } = useDoctorStore();

  const [activeRange, setActiveRange] = useState('Monthly');
  const [showRangeDropdown, setShowRangeDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredBar, setHoveredBar] = useState(null);
  const [hoveredGender, setHoveredGender] = useState(null);
  const [selectedRows, setSelectedRows] = useState([]);

  // Reading Meter Gauge State & Calculations
  const [selectedGenderMeter, setSelectedGenderMeter] = useState('total'); // 'total' | 'man' | 'woman'
  const [isMeterSweeping, setIsMeterSweeping] = useState(false);

  const targetPercent =
    selectedGenderMeter === 'man' ? 35 : selectedGenderMeter === 'woman' ? 15 : 70;
  // Semi-circle arc: 0% = -90deg, 50% = 0deg, 100% = +90deg
  const targetAngle = -90 + (targetPercent / 100) * 180;
  const arcLength = 370.7; // PI * 118 radius
  const strokeDashoffset = arcLength * (1 - targetPercent / 100);

  const handleTriggerSweep = () => {
    setIsMeterSweeping(true);
    setTimeout(() => {
      setIsMeterSweeping(false);
    }, 1400);
  };

  // Stacked Bar Data (Sunday to Saturday) matching the reference design
  const weeklyAnalyticsData = [
    { day: 'Sun', totalHeight: 120, dottedHeight: 24, solidHeight: 52, stripedHeight: 44, totalCases: 45 },
    { day: 'Mon', totalHeight: 106, dottedHeight: 24, solidHeight: 46, stripedHeight: 36, totalCases: 38 },
    { day: 'Tue', totalHeight: 122, dottedHeight: 24, solidHeight: 48, stripedHeight: 50, totalCases: 44 },
    { day: 'Wed', totalHeight: 156, dottedHeight: 24, solidHeight: 74, stripedHeight: 58, totalCases: 65 },
    { day: 'Thu', totalHeight: 96,  dottedHeight: 24, solidHeight: 38, stripedHeight: 34, totalCases: 36 },
    { day: 'Fri', totalHeight: 128, dottedHeight: 24, solidHeight: 56, stripedHeight: 48, totalCases: 46 },
    { day: 'Sat', totalHeight: 108, dottedHeight: 24, solidHeight: 42, stripedHeight: 42, totalCases: 39 },
  ];

  // Patient Table Data directly mapped to reference design and clinical records
  const allPatients = [
    {
      id: 'H00001',
      room: 'H00001',
      name: 'Ahmad Lipshutz',
      email: 'ahmadlipshutz@gmail.com',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
      age: '21 yo',
      diagnosis: 'Stroke',
      status: 'Hospital',
      statusColor: 'orange',
    },
    {
      id: 'H000012',
      room: 'H000012',
      name: 'Charlie Botosh',
      email: 'charliebotosh@gmail.com',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      age: '21 yo',
      diagnosis: 'Liver Failure',
      status: 'Consultation',
      statusColor: 'blue',
    },
    {
      id: 'H000045',
      room: 'H000045',
      name: 'Rajesh Kumar',
      email: 'rajesh.k@lunarhospitals.com',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80',
      age: '54 yo',
      diagnosis: 'Angina Pectoris',
      status: 'Consultation',
      statusColor: 'blue',
    },
    {
      id: 'H000088',
      room: 'H000088',
      name: 'Vikramaditya Sen',
      email: 'vikram.sen@lunarhospitals.com',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
      age: '61 yo',
      diagnosis: 'Acute STEMI Post-PCI',
      status: 'Hospital',
      statusColor: 'orange',
    },
    {
      id: 'H000095',
      room: 'H000095',
      name: 'Sunita Patel',
      email: 'sunita.patel@lunarhospitals.com',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
      age: '46 yo',
      diagnosis: 'Hypertensive Heart Disease',
      status: 'Consultation',
      statusColor: 'blue',
    },
    {
      id: 'H000104',
      room: 'H000104',
      name: 'Meera Nambiar',
      email: 'meera.nambiar@lunarhospitals.com',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80',
      age: '38 yo',
      diagnosis: 'Arrhythmia & Palpitations',
      status: 'Hospital',
      statusColor: 'orange',
    },
  ];

  const filteredPatients = useMemo(() => {
    if (!searchQuery.trim()) return allPatients;
    const q = searchQuery.toLowerCase();
    return allPatients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.room.toLowerCase().includes(q) ||
        p.diagnosis.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const toggleSelectAll = () => {
    if (selectedRows.length === filteredPatients.length) {
      setSelectedRows([]);
    } else {
      setSelectedRows(filteredPatients.map((p) => p.id));
    }
  };

  const toggleSelectRow = (id) => {
    setSelectedRows((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]
    );
  };

  const doctorDisplayName =
    activeDoctor?.firstName ||
    activeDoctor?.name?.replace(/^Dr\.?\s*/i, '').split(' ')[0] ||
    'Physician';

  return (
    <div className="relative overflow-hidden p-3 sm:p-4 lg:p-4.5 bg-gradient-to-br from-[#E2F2E7] via-[#EDF8F1] to-[#DBEFE1] rounded-2xl sm:rounded-3xl border border-white/90 ring-1 ring-emerald-200/50 shadow-[0_8px_30px_rgba(20,75,45,0.05)] space-y-2.5 font-sans text-slate-800 select-none">
      {/* ========================================================================= */}
      {/* AMBIENT LIGHT GREEN PASTEL MESH                                           */}
      {/* ========================================================================= */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-emerald-300/30 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 -right-32 w-96 h-96 bg-teal-300/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 left-1/4 w-96 h-96 bg-green-200/25 rounded-full blur-3xl pointer-events-none" />

      {/* ========================================================================= */}
      {/* 1. TOP HEADER & GREETING BAR (SNUG & PROFESSIONAL)                        */}
      {/* ========================================================================= */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-1.5 leading-snug">
            <span>Good Morning, Dr. {doctorDisplayName}</span>
            <span className="text-lg animate-pulse">👋</span>
          </h1>
          <p className="text-[11px] text-slate-500 font-medium">
            Your progress this week is Awesome.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          {/* Pill Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="pl-8.5 pr-3 py-1.5 bg-white/95 border border-slate-200/80 rounded-full text-xs font-medium text-slate-700 placeholder:text-slate-400 shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/25 w-40 sm:w-52 transition-all"
            />
          </div>

          {/* Notification Button */}
          <button
            type="button"
            onClick={toggleNotificationDrawer}
            className="w-7.5 h-7.5 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 hover:text-emerald-600 hover:bg-slate-50 shadow-2xs transition-colors relative cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-3.5 h-3.5" />
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 absolute top-1 right-1 ring-2 ring-white" />
          </button>

          {/* Message Button */}
          <button
            type="button"
            className="w-7.5 h-7.5 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 hover:text-emerald-600 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer"
            aria-label="Messages"
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>

          {/* Doctor Avatar Thumbnail */}
          <div className="w-7.5 h-7.5 rounded-full overflow-hidden border-2 border-white shadow-2xs shrink-0 ring-1 ring-emerald-200/60">
            <img
              src={activeDoctor?.avatar || '/assets/doctor-profile.png'}
              alt={activeDoctor?.name || 'Doctor'}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/assets/doctor-profile.png';
              }}
              className="w-full h-full object-cover object-top"
            />
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. TOP ROW: 3 SUMMARY KPI CARDS (TIGHT & CLEAN)                           */}
      {/* ========================================================================= */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
        {/* Card 1: Total Patient */}
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2 }}
          className="bg-white/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-white/90 ring-1 ring-emerald-100/70 shadow-[0_4px_16px_rgba(25,70,45,0.03)] space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-emerald-50/90 border border-emerald-100/80 flex items-center justify-center text-emerald-600 shadow-2xs">
                <Users className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-xs sm:text-[13px] font-bold text-slate-700">Total Patient</h3>
            </div>
            <button type="button" className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer">
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-[28px] font-black text-slate-900 tracking-tight font-sans leading-none">
              <AnimatedCounter value="102" />
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[9.5px] font-bold leading-none">
              <TrendingUp className="w-2.5 h-2.5" />
              <span>12.8% the last month</span>
            </span>
          </div>

          <div className="pt-0.5 flex items-center gap-3 text-[11.5px] text-slate-500 font-medium">
            <span>New patient <strong className="text-slate-900 font-bold ml-0.5">48</strong></span>
            <span>Old patient <strong className="text-slate-900 font-bold ml-0.5">54</strong></span>
          </div>
        </motion.div>

        {/* Card 2: Overall Room */}
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2 }}
          className="bg-white/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-white/90 ring-1 ring-emerald-100/70 shadow-[0_4px_16px_rgba(25,70,45,0.03)] space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-emerald-50/90 border border-emerald-100/80 flex items-center justify-center text-emerald-600 shadow-2xs">
                <Building2 className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-xs sm:text-[13px] font-bold text-slate-700">Overall Room</h3>
            </div>
            <button type="button" className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer">
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-[28px] font-black text-slate-900 tracking-tight font-sans leading-none">
              <AnimatedCounter value="128" />
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[9.5px] font-bold leading-none">
              <TrendingUp className="w-2.5 h-2.5" />
              <span>0.8% the last month</span>
            </span>
          </div>

          <div className="pt-0.5 flex items-center gap-3 text-[11.5px] text-slate-500 font-medium">
            <span>General Room <strong className="text-slate-900 font-bold ml-0.5">98</strong></span>
            <span>Private Room <strong className="text-slate-900 font-bold ml-0.5">30</strong></span>
          </div>
        </motion.div>

        {/* Card 3: Appointment */}
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2 }}
          className="bg-white/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-white/90 ring-1 ring-emerald-100/70 shadow-[0_4px_16px_rgba(25,70,45,0.03)] space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-emerald-50/90 border border-emerald-100/80 flex items-center justify-center text-emerald-600 shadow-2xs">
                <CalendarCheck className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-xs sm:text-[13px] font-bold text-slate-700">Appointment</h3>
            </div>
            <button type="button" className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer">
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-[28px] font-black text-slate-900 tracking-tight font-sans leading-none">
              <AnimatedCounter value="254" />
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[9.5px] font-bold leading-none">
              <TrendingUp className="w-2.5 h-2.5" />
              <span>1.9% the last month</span>
            </span>
          </div>

          <div className="pt-0.5 flex items-center gap-3 text-[11.5px] text-slate-500 font-medium">
            <span>New patient <strong className="text-slate-900 font-bold ml-0.5">56</strong></span>
            <span>Old patient <strong className="text-slate-900 font-bold ml-0.5">43</strong></span>
          </div>
        </motion.div>
      </div>

      {/* ========================================================================= */}
      {/* 3. MIDDLE ROW: ANALYTICS BAR CHART & GENDER DOME GAUGE (COMPACT & PROPORTIONED) */}
      {/* ========================================================================= */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
        {/* Left Column: Stacked Patterned Bar Chart (7 Cols) */}
        <motion.div
          whileHover={{ y: -1 }}
          transition={{ duration: 0.2 }}
          className="lg:col-span-7 bg-white/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-white/90 ring-1 ring-emerald-100/70 shadow-[0_4px_16px_rgba(25,70,45,0.03)] flex flex-col space-y-1.5"
        >
          {/* Card Header with Range Selector */}
          <div className="flex items-center justify-between relative">
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">Analytics</h2>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowRangeDropdown(!showRangeDropdown)}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 text-[11px] font-semibold cursor-pointer transition-colors"
              >
                <Calendar className="w-2.5 h-2.5 text-slate-500" />
                <span>{activeRange}</span>
                <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
              </button>
              {showRangeDropdown && (
                <div className="absolute right-0 mt-1 w-24 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-30">
                  {['Weekly', 'Monthly', 'Yearly'].map((range) => (
                    <button
                      key={range}
                      type="button"
                      onClick={() => {
                        setActiveRange(range);
                        setShowRangeDropdown(false);
                      }}
                      className={`w-full text-left px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                        activeRange === range
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Metric Subtitle */}
          <div className="flex items-center gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-slate-900 tracking-tight leading-none">48</span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9.5px] font-bold leading-none">
              <TrendingUp className="w-2.5 h-2.5" />
              <span>0.8%</span>
            </span>
            <span className="text-[11px] text-slate-400 font-medium">vs previous month</span>
          </div>

          {/* Bar Chart Area */}
          <div className="relative pt-1.5 pb-0.5">
            {/* Horizontal Guide Lines with Y-Labels */}
            <div className="absolute inset-x-0 top-1.5 bottom-5 flex flex-col justify-between pointer-events-none text-[9.5px] font-mono text-slate-400">
              <div className="flex items-center gap-2 w-full">
                <span className="w-4 text-right">65</span>
                <div className="flex-1 border-b border-slate-100" />
              </div>
              <div className="flex items-center gap-2 w-full">
                <span className="w-4 text-right">45</span>
                <div className="flex-1 border-b border-slate-100" />
              </div>
              <div className="flex items-center gap-2 w-full">
                <span className="w-4 text-right">35</span>
                <div className="flex-1 border-b border-slate-100" />
              </div>
              <div className="flex items-center gap-2 w-full">
                <span className="w-4 text-right">25</span>
                <div className="flex-1 border-b border-slate-100" />
              </div>
              <div className="flex items-center gap-2 w-full">
                <span className="w-4 text-right">0</span>
                <div className="flex-1 border-b border-slate-200" />
              </div>
            </div>

            {/* Bars Track (7 Days) - Compact Height */}
            <div className="ml-7 mr-2 h-32 sm:h-36 flex items-end justify-between gap-1.5 sm:gap-2.5 relative z-10">
              {weeklyAnalyticsData.map((col, idx) => (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredBar(idx)}
                  onMouseLeave={() => setHoveredBar(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer relative"
                >
                  {/* Hover Tooltip */}
                  {hoveredBar === idx && (
                    <motion.div
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="absolute -top-7 px-2 py-0.5 bg-slate-900 text-white text-[9.5px] font-bold rounded shadow-md whitespace-nowrap z-30"
                    >
                      {col.totalCases} cases
                    </motion.div>
                  )}

                  {/* 3-Tier Patterned Stacked Bar Container */}
                  <div
                    className="w-full max-w-[36px] flex flex-col justify-end transition-transform duration-200 group-hover:scale-105"
                    style={{ height: `${col.totalHeight * 0.72}px` }}
                  >
                    {/* Top Tier: Diagonal Striped / Hatched Pattern with Pastel Green */}
                    <div
                      className="w-full rounded-t-md border-t border-x border-emerald-300/70"
                      style={{
                        height: `${col.stripedHeight * 0.72}px`,
                        backgroundImage: `repeating-linear-gradient(45deg, #10B981, #10B981 2px, transparent 2px, transparent 6px)`,
                        backgroundColor: 'rgba(209, 250, 229, 0.65)',
                      }}
                    />

                    {/* Middle Tier: Solid Vibrant Pastel Green Gradient */}
                    <div
                      className="w-full bg-gradient-to-t from-[#047857] via-[#059669] to-[#34D399]"
                      style={{ height: `${col.solidHeight * 0.72}px` }}
                    />

                    {/* Bottom Tier: Dotted / Stippled Pattern with Pastel Green */}
                    <div
                      className="w-full rounded-b-sm border-b border-x border-emerald-300/60"
                      style={{
                        height: `${col.dottedHeight * 0.72}px`,
                        backgroundImage: `radial-gradient(#10B981 1.5px, transparent 1.5px)`,
                        backgroundSize: '5px 5px',
                        backgroundColor: 'rgba(236, 253, 245, 0.9)',
                      }}
                    />
                  </div>

                  {/* Day Label */}
                  <span className="text-[10px] font-bold text-slate-500 mt-1 group-hover:text-emerald-700 transition-colors">
                    {col.day}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Right Column: Gender & Reading Meter Gauge with Animated Effect */}
        <motion.div
          whileHover={{ y: -1 }}
          transition={{ duration: 0.2 }}
          className="lg:col-span-5 bg-white/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-white/90 ring-1 ring-emerald-100/70 shadow-[0_4px_16px_rgba(25,70,45,0.03)] flex flex-col space-y-1.5"
        >
          {/* Card Header with Reading Effect Trigger */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">Gender</h2>
              <span className="text-[9.5px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Reading Meter
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTriggerSweep}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 hover:bg-emerald-100/90 text-emerald-800 border border-emerald-200/90 text-[10px] font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                title="Click to trigger reading meter calibration sweep effect"
              >
                <Zap className="w-2.5 h-2.5 text-emerald-600 animate-pulse" />
                <span>Reading Effect</span>
              </button>

              <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-slate-600 text-[11px] font-semibold">
                <Calendar className="w-2.5 h-2.5 text-slate-500" />
                <span>{activeRange}</span>
              </div>
            </div>
          </div>

          {/* Subheader */}
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-slate-900 tracking-tight leading-none">
              {selectedGenderMeter === 'man' ? '357' : selectedGenderMeter === 'woman' ? '153' : '102'}
            </span>
            <span className="text-xs text-slate-400 font-medium">
              {selectedGenderMeter === 'man' ? 'Male Patients' : selectedGenderMeter === 'woman' ? 'Female Patients' : 'Patient Sampling'}
            </span>
          </div>

          {/* Interactive Legend Row */}
          <div className="flex items-center justify-between pt-0.5">
            <div className="flex items-center gap-2 text-xs font-bold">
              {/* Man 35% Button */}
              <button
                type="button"
                onClick={() => setSelectedGenderMeter(selectedGenderMeter === 'man' ? 'total' : 'man')}
                onMouseEnter={() => setSelectedGenderMeter('man')}
                onMouseLeave={() => setSelectedGenderMeter('total')}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${
                  selectedGenderMeter === 'man'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950 shadow-2xs ring-1 ring-emerald-200'
                    : 'bg-transparent border-transparent text-slate-600 hover:bg-slate-50'
                }`}
                title="Hover or click to show Man 35% meter reading"
              >
                <span className="w-2 h-2 rounded-full bg-[#059669]" />
                <span>Man</span>
                <span className="text-slate-900 font-extrabold ml-0.5">35%</span>
              </button>

              {/* Woman 15% Button */}
              <button
                type="button"
                onClick={() => setSelectedGenderMeter(selectedGenderMeter === 'woman' ? 'total' : 'woman')}
                onMouseEnter={() => setSelectedGenderMeter('woman')}
                onMouseLeave={() => setSelectedGenderMeter('total')}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${
                  selectedGenderMeter === 'woman'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950 shadow-2xs ring-1 ring-emerald-200'
                    : 'bg-transparent border-transparent text-slate-600 hover:bg-slate-50'
                }`}
                title="Hover or click to show Woman 15% meter reading"
              >
                <span className="w-2 h-2 rounded-full bg-[#34D399]" />
                <span>Woman</span>
                <span className="text-slate-900 font-extrabold ml-0.5">15%</span>
              </button>
            </div>

            {/* Live Reading Indicator */}
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-800 bg-emerald-50/90 px-2 py-0.5 rounded-full border border-emerald-200/80">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              <span>Live Meter</span>
            </div>
          </div>

          {/* Dynamic Animated Reading Meter Gauge */}
          <div className="relative flex items-center justify-center pt-0.5 pb-0 overflow-hidden">
            {/* Ambient Radial Soft Glow in Pastel Green */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-28 rounded-full bg-emerald-400/20 blur-2xl pointer-events-none" />

            <div className="relative w-full max-w-[240px] h-[116px] flex items-end justify-center">
              <svg viewBox="0 0 280 145" className="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="domeOuterGradient" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.85" />
                    <stop offset="45%" stopColor="#10B981" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#047857" stopOpacity="0.95" />
                  </linearGradient>
                  <linearGradient id="domeInnerGradient" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#A7F3D0" stopOpacity="0.65" />
                    <stop offset="60%" stopColor="#34D399" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#059669" stopOpacity="0.85" />
                  </linearGradient>
                  <radialGradient id="domeBgGradient" cx="50%" cy="100%" r="90%">
                    <stop offset="0%" stopColor="#ECFDF5" stopOpacity="0.95" />
                    <stop offset="70%" stopColor="#D1FAE5" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="needleGradient" x1="0%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#047857" />
                    <stop offset="40%" stopColor="#059669" />
                    <stop offset="100%" stopColor="#34D399" />
                  </linearGradient>
                  <radialGradient id="hubGradient" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#34D399" />
                    <stop offset="60%" stopColor="#059669" />
                    <stop offset="100%" stopColor="#064E3B" />
                  </radialGradient>
                </defs>

                {/* Background Soft Dome Fill */}
                <path
                  d="M 25,140 A 115,115 0 0,1 255,140 Z"
                  fill="url(#domeBgGradient)"
                />

                {/* Inner Accent Arc Stroke / Precision Radial Gauge Ticks */}
                <path
                  d="M 46,140 A 94,94 0 0,1 234,140"
                  fill="none"
                  stroke="url(#domeInnerGradient)"
                  strokeWidth="12"
                  strokeDasharray="2.5 4.5"
                  opacity="0.85"
                />

                {/* Outer Base Track (Background) */}
                <path
                  d="M 22,140 A 118,118 0 0,1 258,140"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="19"
                  strokeLinecap="round"
                  opacity="0.35"
                />

                {/* Outer Active Gradient Arc Stroke with Reading Fill Effect */}
                <motion.path
                  d="M 22,140 A 118,118 0 0,1 258,140"
                  fill="none"
                  stroke="url(#domeOuterGradient)"
                  strokeWidth="19"
                  strokeLinecap="round"
                  strokeDasharray={arcLength}
                  initial={{ strokeDashoffset: arcLength }}
                  animate={{ strokeDashoffset }}
                  transition={{
                    duration: 0.9,
                    ease: [0.34, 1.25, 0.64, 1],
                  }}
                  className="filter drop-shadow-[0_4px_16px_rgba(16,185,129,0.45)]"
                />

                {/* Soft Radial Center Divider Line at 50% */}
                <line
                  x1="140"
                  y1="140"
                  x2="140"
                  y2="24"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeDasharray="3 3"
                  opacity="0.75"
                />

                {/* Reading Scale Markers */}
                <text x="24" y="142" fontSize="9" fontWeight="800" fill="#059669" textAnchor="middle" className="select-none font-sans">
                  0%
                </text>
                <text x="140" y="15" fontSize="9" fontWeight="800" fill="#047857" textAnchor="middle" className="select-none font-sans">
                  50%
                </text>
                <text x="256" y="142" fontSize="9" fontWeight="800" fill="#065F46" textAnchor="middle" className="select-none font-sans">
                  100%
                </text>

                {/* Reading Meter Animated Pointer Needle */}
                <motion.g
                  animate={{
                    rotate: isMeterSweeping
                      ? [-90, 85, -35, targetAngle]
                      : [targetAngle - 0.75, targetAngle + 0.75, targetAngle],
                  }}
                  transition={
                    isMeterSweeping
                      ? { duration: 1.4, ease: [0.34, 1.35, 0.64, 1] }
                      : {
                          rotate: {
                            repeat: Infinity,
                            repeatType: 'reverse',
                            duration: 2.4,
                            ease: 'easeInOut',
                          },
                        }
                  }
                  style={{
                    originX: '140px',
                    originY: '140px',
                    transformOrigin: '140px 140px',
                  }}
                >
                  {/* Needle Shadow */}
                  <path
                    d="M 137,140 L 139,36 L 140,28 L 141,36 L 143,140 Z"
                    fill="rgba(4, 120, 87, 0.28)"
                    transform="translate(1.5, 2.5)"
                  />

                  {/* Needle Blade with Gradient */}
                  <path
                    d="M 136.5,140 L 139,36 L 140,28 L 141,36 L 143.5,140 Z"
                    fill="url(#needleGradient)"
                  />

                  {/* Needle Centerline Shimmer */}
                  <line
                    x1="140"
                    y1="140"
                    x2="140"
                    y2="30"
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                    opacity="0.85"
                  />

                  {/* Glowing Needle Tip Pointer Bead */}
                  <circle
                    cx="140"
                    cy="28"
                    r="3.5"
                    fill="#10B981"
                    className="filter drop-shadow-[0_0_8px_#10B981]"
                  />
                  <circle cx="140" cy="28" r="1.5" fill="#FFFFFF" />

                  {/* Needle Counterbalance Tail */}
                  <path d="M 137.5,140 L 140,149 L 142.5,140 Z" fill="#047857" />
                </motion.g>

                {/* Center Hub Bezel */}
                <circle
                  cx="140"
                  cy="140"
                  r="11"
                  fill="#064E3B"
                  className="filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
                />
                <circle cx="140" cy="140" r="9" fill="url(#hubGradient)" />
                <circle cx="140" cy="140" r="4.5" fill="#10B981" />
                <circle cx="140" cy="140" r="2" fill="#FFFFFF" />
              </svg>

              {/* Center Readout Card with Dynamic Reading Effect */}
              <div className="absolute bottom-1 z-10 text-center px-4 py-2 bg-white/95 rounded-t-xl shadow-[0_-4px_18px_rgba(16,185,129,0.08)] border-t border-x border-emerald-100/90 backdrop-blur-xs min-w-[124px]">
                <span className="text-[9px] font-bold text-slate-400 block tracking-wider uppercase">
                  {selectedGenderMeter === 'man'
                    ? 'Man Ratio'
                    : selectedGenderMeter === 'woman'
                    ? 'Woman Ratio'
                    : 'Total Patient'}
                </span>
                <span className="text-lg sm:text-xl font-black text-slate-900 tracking-tight font-sans leading-none block mt-0.5">
                  {selectedGenderMeter === 'man'
                    ? '35% (357)'
                    : selectedGenderMeter === 'woman'
                    ? '15% (153)'
                    : '1000+'}
                </span>
                <span className="text-[9px] font-bold text-emerald-700 block mt-0.5">
                  {selectedGenderMeter === 'total' ? '70% Reading Level' : 'Segment Selected'}
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* ========================================================================= */}
      {/* 4. BOTTOM ROW: ANALYTICS PATIENT AUDIT TABLE (FULL WIDTH)                 */}
      {/* ========================================================================= */}
      <div className="relative z-10 w-full">
        {/* Analytics Patient Audit Table with Distinct Border Effects */}
        <motion.div
          whileHover={{ y: -1 }}
          transition={{ duration: 0.2 }}
          className="w-full bg-white/95 backdrop-blur-md rounded-2xl p-3 sm:p-3.5 border border-white/90 ring-1 ring-emerald-100/70 shadow-[0_4px_16px_rgba(25,70,45,0.03)] flex flex-col space-y-1.5"
        >
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">Analytics</h2>
              <p className="text-[10px] text-slate-400 font-medium">Verified active cases and admission status</p>
            </div>
            <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-slate-600 text-[11px] font-semibold">
              <Calendar className="w-2.5 h-2.5 text-slate-500" />
              <span>{activeRange}</span>
            </div>
          </div>

          {/* Styled Table Frame with Decent Border Effect */}
          <div className="rounded-xl border-2 border-emerald-100/90 bg-white shadow-[0_4px_18px_rgba(16,185,129,0.04)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gradient-to-r from-emerald-50/80 via-teal-50/40 to-emerald-50/80 border-b-2 border-emerald-200/80 text-[9px] font-black uppercase tracking-wider text-slate-500">
                    <th className="py-2 pl-3 pr-2 w-9 border-r border-emerald-100/80 text-center">
                      <input
                        type="checkbox"
                        checked={selectedRows.length === filteredPatients.length && filteredPatients.length > 0}
                        onChange={toggleSelectAll}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-0 cursor-pointer"
                      />
                    </th>
                    <th className="py-2 px-3 border-r border-emerald-100/80 font-mono text-slate-600">NO. ROOM</th>
                    <th className="py-2 px-3 border-r border-emerald-100/80 text-slate-600">PATIENT NAME</th>
                    <th className="py-2 px-3 border-r border-emerald-100/80 text-slate-600">AGE</th>
                    <th className="py-2 px-3 border-r border-emerald-100/80 text-slate-600">DIAGNOSIS</th>
                    <th className="py-2 px-3 text-right pr-3.5 text-slate-600">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100/70">
                  {filteredPatients.map((p) => {
                    const isChecked = selectedRows.includes(p.id);

                    return (
                      <tr
                        key={p.id}
                        className={`transition-all duration-150 group border-b border-emerald-100/60 last:border-b-0 ${
                          isChecked
                            ? 'bg-emerald-50/50 border-l-3 border-l-emerald-600'
                            : 'hover:bg-gradient-to-r hover:from-emerald-50/60 hover:via-teal-50/30 hover:to-transparent hover:border-l-3 hover:border-l-emerald-400'
                        }`}
                      >
                        {/* Checkbox */}
                        <td className="py-2 pl-3 pr-2 border-r border-emerald-50/80 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectRow(p.id)}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-0 cursor-pointer"
                          />
                        </td>

                        {/* Room */}
                        <td className="py-2 px-3 border-r border-emerald-50/80">
                          <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100/80 border border-slate-200/80 font-mono text-[10px] font-bold text-slate-700">
                            {p.room}
                          </span>
                        </td>

                        {/* Patient with Avatar */}
                        <td className="py-2 px-3 border-r border-emerald-50/80">
                          <div className="flex items-center gap-2">
                            <img
                              src={p.avatar}
                              alt={p.name}
                              onError={(e) => {
                                e.currentTarget.src = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80';
                              }}
                              className="w-6 h-6 rounded-full object-cover border-2 border-white shadow-2xs shrink-0 ring-1 ring-emerald-100"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-slate-900 truncate group-hover:text-emerald-700 transition-colors">
                                {p.name}
                              </p>
                              <p className="text-[9.5px] text-slate-400 truncate font-mono">{p.email}</p>
                            </div>
                          </div>
                        </td>

                        {/* Age */}
                        <td className="py-2 px-3 border-r border-emerald-50/80 text-slate-600 font-semibold text-xs">
                          {p.age}
                        </td>

                        {/* Diagnosis */}
                        <td className="py-2 px-3 border-r border-emerald-50/80 text-slate-800 font-semibold text-xs truncate max-w-[140px]">
                          {p.diagnosis}
                        </td>

                        {/* Status Pill with Glowing Border Effect */}
                        <td className="py-2 px-3 text-right pr-3.5">
                          {p.statusColor === 'orange' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-50 border border-orange-300/80 text-orange-700 font-bold text-[9.5px] shadow-[0_0_10px_rgba(249,115,22,0.12)] ring-1 ring-orange-200/50">
                              <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                              <span>Hospital</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-300/80 text-emerald-800 font-bold text-[9.5px] shadow-[0_0_10px_rgba(16,185,129,0.12)] ring-1 ring-emerald-200/50">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              <span>Consultation</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Table Footer with Summary & Border */}
            <div className="border-t-2 border-emerald-100 px-3.5 py-1.5 bg-gradient-to-r from-slate-50 via-emerald-50/30 to-slate-50 flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium text-[10px]">
                Showing <strong className="text-slate-800">{filteredPatients.length}</strong> patient records
              </span>
              <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                  {filteredPatients.filter((p) => p.status === 'Hospital').length} Hospitalized
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {filteredPatients.filter((p) => p.status === 'Consultation').length} Consultation
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};


