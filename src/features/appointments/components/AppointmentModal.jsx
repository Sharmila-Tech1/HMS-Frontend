import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUIStore } from '../../../stores/uiStore';
import { AppointmentWizard } from './AppointmentWizard';
export const AppointmentModal = () => {
    const { isAppointmentModalOpen, closeAppointmentModal } = useUIStore();
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                closeAppointmentModal();
            }
        };
        if (isAppointmentModalOpen) {
            window.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden';
        }
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'unset';
        };
    }, [isAppointmentModalOpen, closeAppointmentModal]);
    return (<AnimatePresence>
        {isAppointmentModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto print:static print:p-0">
            {/* Backdrop */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeAppointmentModal} className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm cursor-pointer no-print" />

            {/* Modal Card */}
            <motion.div initial={{ opacity: 0, scale: 0.96, y: 15 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 15 }} transition={{ type: 'spring', damping: 28, stiffness: 350 }} className="relative w-full max-w-3xl my-auto z-10 max-h-[92vh] print:max-h-none flex flex-col bg-white rounded-2xl sm:rounded-3xl border border-teal-500/25 shadow-2xl print:shadow-none print:border-none overflow-hidden print:overflow-visible">
                <AppointmentWizard isModal onCloseModal={closeAppointmentModal} />
            </motion.div>
        </div>)}
    </AnimatePresence>);
};
