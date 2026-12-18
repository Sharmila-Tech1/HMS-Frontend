import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useUIStore } from '../../../stores/uiStore';
import { ScrollBackgroundText } from '../../../components/motion/ScrollBackgroundText';
import { ScrollSlideIn } from '../../../components/motion/ScrollSlideIn';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Sparkles, Bed, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
const CARE_ROOMS = [
    {
        number: '01',
        name: 'HEART ROOM',
        title: 'Cardiology & Cardiac Sciences',
        specialityId: 'cardiology',
        description: 'Equipped with hybrid electro-physiology labs, 3D echocardiography, and sub-millimeter coronary surgical suites.',
        image: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=800&q=80',
        capacity: '40 Cardiac Beds',
        feature: 'Hybrid Cath Lab',
        badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
        accentBorder: 'hover:border-rose-300',
    },
    {
        number: '02',
        name: 'MIND ROOM',
        title: 'Neurology & Neurosciences',
        specialityId: 'neurology',
        description: 'Featuring 3.0T functional intraoperative MRI, neuro-vascular intervention, and continuous video EEG telemetry.',
        image: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=800&q=80',
        capacity: '35 Neuro Beds',
        feature: '3.0T Intraop MRI',
        badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        accentBorder: 'hover:border-indigo-300',
    },
    {
        number: '03',
        name: 'MOTION ROOM',
        title: 'Orthopaedics & Sports Medicine',
        specialityId: 'orthopaedics',
        description: 'Robotic arm navigation systems for joint reconstruction, sports ligament restoration, and minimally invasive spine fusion.',
        image: 'https://images.unsplash.com/photo-1551076805-e1869033e561?auto=format&fit=crop&w=800&q=80',
        capacity: '50 Joint Beds',
        feature: 'Robotic Navigation',
        badgeColor: 'bg-teal-50 text-teal-700 border-teal-200',
        accentBorder: 'hover:border-teal-300',
    },
    {
        number: '04',
        name: 'BEGINNING ROOM',
        title: "Women's & Children's Health",
        specialityId: 'obstetrics',
        description: 'Acoustic-insulated private LDR birthing suites, 4D fetal ultrasonography, and 24/7 Level-III neonatal intensive care.',
        image: 'https://images.unsplash.com/photo-1512678080530-7760d81faba6?auto=format&fit=crop&w=800&q=80',
        capacity: '35 Maternity Suites',
        feature: 'Private LDR Suites',
        badgeColor: 'bg-pink-50 text-pink-700 border-pink-200',
        accentBorder: 'hover:border-pink-300',
    },
    {
        number: '05',
        name: 'VISION ROOM',
        title: 'Ophthalmology & Refractive Care',
        specialityId: 'oncology',
        description: 'Precision femtosecond laser suites, micro-incisional cataract surgery, and wide-field retinal angiography.',
        image: 'https://images.unsplash.com/photo-1583912267550-d44d9c953c82?auto=format&fit=crop&w=800&q=80',
        capacity: 'Laser Surgery Suite',
        feature: 'Femtosecond Laser',
        badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
        accentBorder: 'hover:border-purple-300',
    },
    {
        number: '06',
        name: 'RECOVERY ROOM',
        title: 'Rehabilitation & Inpatient Suites',
        specialityId: 'gastroenterology',
        description: 'Sunlit healing suites with private garden views, dedicated clinical nutritionists, and robotic physiotherapy.',
        image: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=800&q=80',
        capacity: 'Private Inpatient Suites',
        feature: 'Garden View Suites',
        badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        accentBorder: 'hover:border-emerald-300',
    },
];
const AUTO_PLAY_INTERVAL = 3600;
export const CareRoomsSection = () => {
    const [startIndex, setStartIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const { openAppointmentModal } = useUIStore();
    const timerRef = useRef(null);
    const totalRooms = CARE_ROOMS.length;
    const nextSlide = useCallback(() => {
        setStartIndex((prev) => (prev + 1) % totalRooms);
    }, [totalRooms]);
    const prevSlide = useCallback(() => {
        setStartIndex((prev) => (prev - 1 + totalRooms) % totalRooms);
    }, [totalRooms]);
    useEffect(() => {
        if (isPaused || isHovered) {
            if (timerRef.current)
                clearInterval(timerRef.current);
            return;
        }
        timerRef.current = setInterval(() => {
            nextSlide();
        }, AUTO_PLAY_INTERVAL);
        return () => {
            if (timerRef.current)
                clearInterval(timerRef.current);
        };
    }, [isPaused, isHovered, nextSlide]);
    const visibleRooms = [
        CARE_ROOMS[startIndex % totalRooms],
        CARE_ROOMS[(startIndex + 1) % totalRooms],
        CARE_ROOMS[(startIndex + 2) % totalRooms],
        CARE_ROOMS[(startIndex + 3) % totalRooms],
    ];
    return (<section id="care-rooms" className="py-16 sm:py-20 bg-gradient-to-b from-[#FAFBF8] via-[#F4FAF6] to-[#FAFBF8] text-slate-900 relative z-10 border-t border-teal-500/20 overflow-hidden">
      <ScrollBackgroundText text="SPACES OF HEALING • RECOVERY SUITES • ADVANCED CLINICAL CARE" direction="right" topOffset="top-3"/>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <ScrollSlideIn from="left" className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-10 gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono tracking-widest text-teal-800 font-bold uppercase mb-2 px-3 py-1 bg-teal-100/90 rounded-full border border-teal-300">
              <Sparkles className="w-3.5 h-3.5 text-teal-700"/>
              <span>02 / CARE ROOMS & HEALING SPACES</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 uppercase font-sans leading-tight">
              SPACES OF{' '}
              <span className="bg-gradient-to-r from-teal-600 to-emerald-600 bg-clip-text text-transparent">
                HEALING.
              </span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-1 max-w-xl">
              Purpose-engineered clinical environments blending acoustic tranquility, HEPA air purity, and advanced medical technology.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={() => setIsPaused(!isPaused)} className="flex items-center gap-2 px-3.5 py-1.5 bg-white/95 rounded-full border border-slate-200/90 text-xs font-mono font-bold text-slate-700 hover:border-teal-400 hover:text-teal-700 shadow-xs transition-all cursor-pointer group active:scale-95">
              {!isPaused && !isHovered ? (<span className="flex items-center gap-1.5 text-teal-700">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"/>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-600"/>
                  </span>
                  <Pause className="w-3 h-3 text-teal-600"/>
                  <span>AUTOPLAY</span>
                </span>) : (<span className="flex items-center gap-1.5 text-slate-500">
                  <Play className="w-3 h-3 text-slate-600 fill-slate-600"/>
                  <span>{isHovered ? 'HOVER PAUSED' : 'RESUME'}</span>
                </span>)}
            </button>

            <div className="text-xs font-mono text-slate-700 font-bold bg-white/95 px-3 py-1.5 rounded-full border border-slate-200/90 shadow-xs">
              <span className="text-teal-700 font-black">0{startIndex + 1}</span>
              <span className="text-slate-400"> / 0{totalRooms}</span>
            </div>

            <div className="flex items-center gap-1">
              <button onClick={prevSlide} aria-label="Previous Room" className="p-2 bg-white/95 border border-slate-200 text-slate-700 hover:bg-teal-600 hover:text-white hover:border-teal-600 rounded-full transition-all cursor-pointer shadow-xs active:scale-90">
                <ChevronLeft className="w-4 h-4"/>
              </button>

              <button onClick={nextSlide} aria-label="Next Room" className="p-2 bg-white/95 border border-slate-200 text-slate-700 hover:bg-teal-600 hover:text-white hover:border-teal-600 rounded-full transition-all cursor-pointer shadow-xs active:scale-90">
                <ChevronRight className="w-4 h-4"/>
              </button>
            </div>
          </div>
        </ScrollSlideIn>

        <div onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <AnimatePresence mode="popLayout" initial={false}>
            {visibleRooms.map((room, idx) => (<motion.div key={`${room.number}-${startIndex}-${idx}`} layout initial={{ opacity: 0, x: 25, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: -25, scale: 0.96 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} whileHover={{ y: -6 }} className={`group relative bg-white text-slate-900 rounded-2xl overflow-hidden flex flex-col justify-between shadow-md hover:shadow-xl border border-slate-200/90 ${room.accentBorder} transition-all duration-300 min-h-[420px]`}>
                <div className="relative h-44 w-full overflow-hidden bg-slate-100 flex-shrink-0">
                  <img src={room.image} alt={room.name} className="w-full h-full object-cover object-center group-hover:scale-108 transition-transform duration-700"/>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20"/>
                  <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md text-white px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border border-white/20">
                    {room.number} / 0{totalRooms}
                  </div>
                  <div className="absolute top-3 right-3 bg-white/95 backdrop-blur-md text-slate-800 px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold border border-slate-200 shadow-xs flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-teal-600"/>
                    <span>{room.feature}</span>
                  </div>
                  <div className="absolute bottom-3 left-3 flex items-center gap-1 bg-black/60 backdrop-blur-md text-white px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium">
                    <Bed className="w-3 h-3 text-teal-300"/>
                    <span>{room.capacity}</span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <span className={`inline-block text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${room.badgeColor}`}>
                      {room.title.split('&')[0].trim()}
                    </span>
                    <h3 className="text-lg font-extrabold tracking-tight uppercase font-sans text-slate-900 group-hover:text-teal-700 transition-colors">
                      {room.name}
                    </h3>
                    <p className="text-xs text-slate-600 font-sans leading-relaxed line-clamp-3">
                      {room.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <button onClick={() => openAppointmentModal({ specialityId: room.specialityId })} className="text-xs font-mono font-bold uppercase text-teal-700 hover:text-teal-900 flex items-center gap-1.5 cursor-pointer group/btn transition-colors">
                      <span>Explore Suite</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-1"/>
                    </button>
                  </div>
                </div>
              </motion.div>))}
          </AnimatePresence>
        </div>

        <div className="mt-10 flex items-center justify-center gap-2">
          {CARE_ROOMS.map((r, idx) => {
            const isActive = idx === startIndex;
            return (<button key={r.number} onClick={() => setStartIndex(idx)} className="cursor-pointer p-1" aria-label={`Go to room ${r.number}`}>
                <motion.div animate={{
                    width: isActive ? 24 : 8,
                    backgroundColor: isActive ? '#0D9488' : '#CBD5E1',
                }} transition={{ duration: 0.3 }} className="h-2 rounded-full"/>
              </button>);
        })}
        </div>
      </div>
    </section>);
};
