import React from 'react';
import { AppointmentWizard } from '../components/AppointmentWizard';
import { ScrollBackgroundText } from '../../../components/motion/ScrollBackgroundText';
import { ScrollSlideIn } from '../../../components/motion/ScrollSlideIn';
import { CalendarCheck2 } from 'lucide-react';
export const AppointmentSection = () => {
    return (<section id="appointment" className="scroll-mt-20 py-10 sm:py-12 bg-gradient-to-b from-[#FAFBF8] via-[#F3F8F5] to-[#FAFBF8] text-slate-900 relative z-10 border-t border-teal-500/20 overflow-hidden">
      <ScrollBackgroundText text="ONLINE APPOINTMENT SCHEDULER • INSTANT RESERVATION" direction="right" topOffset="top-3"/>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Section Title */}
        <ScrollSlideIn from="left" className="mb-6 text-center">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono tracking-widest text-teal-800 font-bold uppercase mb-3 px-3 py-1 bg-teal-100/90 rounded-full border border-teal-300">
            <CalendarCheck2 className="w-3.5 h-3.5 text-teal-700"/>
            <span>08 / ONLINE SCHEDULER</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 uppercase font-sans leading-tight">
            LET'S TAKE THE{' '}
            <span className="bg-gradient-to-r from-teal-600 to-emerald-600 bg-clip-text text-transparent">
              NEXT STEP.
            </span>
          </h2>

          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-xl mx-auto">
            Reserve priority outpatient consultation with chief faculty specialists in two simple steps.
          </p>
        </ScrollSlideIn>

        {/* 2-Screen Appointment Booking Wizard */}
        <AppointmentWizard />

      </div>
    </section>);
};
export default AppointmentSection;
