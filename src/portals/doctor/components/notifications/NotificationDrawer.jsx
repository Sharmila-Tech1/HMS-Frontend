import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../../stores/useDoctorStore';
import {
  Bell,
  X,
  AlertOctagon,
  TestTube2,
  Calendar,
  HeartPulse,
  Info,
  Check,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';

export const NotificationDrawer = () => {
  const {
    isNotificationDrawerOpen,
    setNotificationDrawerOpen,
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    dismissNotification,
    setActiveTab,
    setSelectedPatientId,
    startConsultationForPatient,
  } = useDoctorStore();

  const [filter, setFilter] = useState('all');

  if (!isNotificationDrawerOpen) return null;

  const filteredNotifications = notifications.filter((n) => {
    if (filter === 'emergency') return n.type === 'emergency';
    if (filter === 'labs') return n.type === 'lab_ready';
    if (filter === 'appointments') return n.type === 'appointment';
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleActionClick = (notif) => {
    markNotificationAsRead(notif.id);
    setNotificationDrawerOpen(false);

    if (notif.actionType === 'emergency_view' && notif.patientId) {
      startConsultationForPatient(notif.patientId);
    } else if (notif.actionType === 'lab_view') {
      setSelectedPatientId('p-101');
      setActiveTab('emr');
    } else if (notif.actionType === 'appointment_view') {
      setActiveTab('schedule');
    } else if (notif.actionType === 'ipd_view') {
      setActiveTab('ipd');
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'emergency':
        return <AlertOctagon className="w-4 h-4 text-rose-600" />;
      case 'lab_ready':
        return <TestTube2 className="w-4 h-4 text-purple-600" />;
      case 'appointment':
        return <Calendar className="w-4 h-4 text-sky-600" />;
      case 'nursing':
        return <HeartPulse className="w-4 h-4 text-teal-600" />;
      default:
        return <Info className="w-4 h-4 text-gray-500" />;
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setNotificationDrawerOpen(false)}
          className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs"
        />

        {/* Drawer Panel */}
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10"
        >
          {/* Header */}
          <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-[#fafcfb]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-700">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-gray-900 text-base">
                    Clinical Alerts
                  </h3>
                  {unreadCount > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                      {unreadCount} New
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500">
                  Hospital emergency & patient priority events
                </p>
              </div>
            </div>
            <button
              onClick={() => setNotificationDrawerOpen(false)}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Action bar */}
          <div className="px-5 py-2.5 bg-gray-50/70 border-b border-gray-100 flex items-center justify-between">
            <div className="flex gap-1">
              {['all', 'emergency', 'labs', 'appointments'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-lg capitalize transition-colors ${filter === f
                      ? 'bg-white text-teal-800 shadow-sm border border-gray-200'
                      : 'text-gray-500 hover:text-gray-800'
                    }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {unreadCount > 0 && (
              <button
                onClick={markAllNotificationsAsRead}
                className="text-[11px] font-bold text-teal-700 hover:text-teal-800 flex items-center gap-1"
              >
                <Check className="w-3 h-3" /> Mark all read
              </button>
            )}
          </div>

          {/* Notifications List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 divide-y divide-gray-50">
            {filteredNotifications.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-gray-400">
                <ShieldAlert className="w-12 h-12 stroke-[1.2] mb-3 text-gray-300" />
                <p className="font-semibold text-sm text-gray-700">All clear</p>
                <p className="text-xs text-gray-400 mt-1">No alerts under selected filter.</p>
              </div>
            ) : (
              filteredNotifications.map((n) => {
                const isEmergency = n.type === 'emergency';
                return (
                  <div
                    key={n.id}
                    className={`pt-3 first:pt-0 p-3 rounded-2xl transition-all border ${!n.read
                        ? isEmergency
                          ? 'bg-rose-50/70 border-rose-200 shadow-sm'
                          : 'bg-teal-50/40 border-teal-100'
                        : 'bg-white border-transparent hover:border-gray-200'
                      }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center ${isEmergency ? 'bg-rose-100' : 'bg-gray-100'
                          }`}
                      >
                        {getIcon(n.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1 mb-1">
                          <h4
                            className={`text-xs font-bold leading-snug ${isEmergency ? 'text-rose-950 font-black' : 'text-gray-900'
                              }`}
                          >
                            {n.title}
                          </h4>
                          <span className="text-[10px] text-gray-400 shrink-0">
                            {n.time}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-600 leading-relaxed mb-2.5">
                          {n.message}
                        </p>

                        <div className="flex items-center justify-between pt-1">
                          {n.actionType && (
                            <button
                              onClick={() => handleActionClick(n)}
                              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors ${isEmergency
                                  ? 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm'
                                  : 'bg-teal-700 text-white hover:bg-teal-800'
                                }`}
                            >
                              <span>Respond</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            onClick={() => dismissNotification(n.id)}
                            className="text-[10px] text-gray-400 hover:text-gray-600 px-2 py-0.5 rounded hover:bg-gray-100"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-gray-100 bg-[#fafcfb] text-center">
            <p className="text-[11px] text-gray-400">
              Emergency Hotline: <span className="font-mono font-bold text-rose-600">Ext 2222 (Code Blue)</span>
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
