import React from 'react';
import { motion } from 'framer-motion';
import { EVENT_TYPES } from '../../data/mockScheduleData';
import { Clock, MapPin, CheckCircle2, XCircle } from 'lucide-react';

export const EventChip = ({
  event,
  onClick,
  isCompact = false,
  className = '',
  style = {},
}) => {
  const typeConfig = EVENT_TYPES[event.type] || EVENT_TYPES.consultation;
  const isCancelled = event.status === 'Cancelled';
  const isCompleted = event.status === 'Completed';

  if (isCompact) {
    return (
      <motion.div
        whileHover={{ scale: 1.02, y: -0.5 }}
        whileTap={{ scale: 0.98 }}
        onClick={(e) => {
          e.stopPropagation();
          onClick && onClick(event);
        }}
        title={`${event.title}${event.startTime ? ` (${event.startTime} - ${event.endTime})` : ''}\nLocation: ${event.location || 'Suite'}${event.patientName ? `\nPatient: ${event.patientName}` : ''}`}
        style={{
          backgroundColor: typeConfig.chipBg,
          color: typeConfig.chipText,
          borderColor: typeConfig.chipBorder,
          borderLeftColor: typeConfig.swatch,
          borderLeftWidth: '3px',
        }}
        className={`px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md border text-[11px] font-bold cursor-pointer transition-all hover:brightness-95 hover:shadow-xs flex items-center gap-1.5 shadow-2xs group relative overflow-hidden ${
          isCancelled ? 'line-through opacity-50' : ''
        } ${className}`}
      >
        <span
          className="w-2 h-2 rounded-full shrink-0 shadow-2xs"
          style={{ backgroundColor: typeConfig.swatch }}
        />
        {event.startTime && !event.allDay && (
          <span className="font-mono text-[10px] font-bold opacity-85 shrink-0">
            {event.startTime}
          </span>
        )}
        <span className="truncate flex-1 font-semibold tracking-tight leading-tight">
          {event.title}
        </span>
        {isCompleted && (
          <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />
        )}
      </motion.div>
    );
  }

  return (
    <motion.div
      whileHover={{ scale: 1.015, y: -1 }}
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.15 }}
      onClick={(e) => {
        e.stopPropagation();
        onClick && onClick(event);
      }}
      title={`${event.title}\n${event.startTime} – ${event.endTime} · ${event.location || 'Hospital'}`}
      style={{
        backgroundColor: typeConfig.chipBg,
        color: typeConfig.chipText,
        borderColor: typeConfig.chipBorder,
        borderLeftColor: typeConfig.swatch,
        borderLeftWidth: '3.5px',
        ...style,
      }}
      className={`rounded-lg border p-1.5 sm:p-2 select-none cursor-pointer shadow-2xs transition-shadow hover:shadow-md flex flex-col justify-between overflow-hidden group ${
        isCancelled ? 'opacity-60 bg-gray-100 text-gray-500 border-gray-300' : ''
      } ${className}`}
    >
      <div>
        <div className="flex items-start justify-between gap-1">
          <h5 className={`text-[12px] font-bold leading-snug line-clamp-2 ${isCancelled ? 'line-through' : ''}`}>
            {event.title}
          </h5>
          {isCompleted && (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
          )}
          {isCancelled && (
            <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
          )}
        </div>

        {/* Second Line: Timing & Room where space allows */}
        {!event.allDay && (
          <div className="flex items-center gap-1.5 text-[10px] font-semibold mt-1 opacity-90 truncate">
            <span className="inline-flex items-center gap-0.5 shrink-0">
              <Clock className="w-2.5 h-2.5" />
              <span>{event.startTime}–{event.endTime}</span>
            </span>
            {event.location && (
              <span className="truncate hidden sm:inline-flex items-center gap-0.5">
                • <MapPin className="w-2.5 h-2.5 inline" /> {event.location}
              </span>
            )}
          </div>
        )}
      </div>

      {event.patientName && (
        <div className="text-[10px] font-medium opacity-80 truncate pt-0.5">
          Pt: {event.patientName}
        </div>
      )}
    </motion.div>
  );
};
