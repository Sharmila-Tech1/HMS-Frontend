import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
export const ScrollBackgroundText = ({ text, direction = 'left', className = '', topOffset = 'top-6', }) => {
    const containerRef = useRef(null);
    const { scrollYProgress } = useScroll({
        target: containerRef,
        offset: ['start end', 'end start'],
    });
    const xTransform = useTransform(scrollYProgress, [0, 1], direction === 'left' ? ['10%', '-30%'] : ['-30%', '10%']);
    return (<div ref={containerRef} className={`absolute left-0 right-0 ${topOffset} overflow-hidden pointer-events-none z-0 opacity-[0.045] select-none ${className}`}>
      <motion.div style={{ x: xTransform }} className="whitespace-nowrap font-sans font-extrabold text-[80px] sm:text-[110px] lg:text-[140px] uppercase tracking-wider text-slate-800 leading-none">
        {text} • {text}
      </motion.div>
    </div>);
};
