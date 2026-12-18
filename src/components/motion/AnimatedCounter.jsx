import React, { useEffect, useState, useRef } from 'react';
import { useInView } from 'framer-motion';
export const AnimatedCounter = ({ from = 0, to, duration = 2, decimals = 0, prefix = '', suffix = '', className = '', }) => {
    const [count, setCount] = useState(from);
    const ref = useRef(null);
    const isInView = useInView(ref, { once: true, margin: '-10% 0px' });
    useEffect(() => {
        if (!isInView)
            return;
        let startTime = null;
        let animationFrameId;
        const step = (timestamp) => {
            if (!startTime)
                startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / (duration * 1000), 1);
            // EaseOutQuart easing formula for ultra smooth animation
            const easedProgress = 1 - Math.pow(1 - progress, 4);
            const current = from + (to - from) * easedProgress;
            setCount(current);
            if (progress < 1) {
                animationFrameId = requestAnimationFrame(step);
            }
        };
        animationFrameId = requestAnimationFrame(step);
        return () => cancelAnimationFrame(animationFrameId);
    }, [isInView, from, to, duration]);
    return (<span ref={ref} className={className}>
      {prefix}
      {count.toFixed(decimals)}
      {suffix}
    </span>);
};
