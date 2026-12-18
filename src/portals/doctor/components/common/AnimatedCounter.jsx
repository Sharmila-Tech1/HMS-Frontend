import React, { useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';

/**
 * AnimatedCounter: Automatically animates number counting when scrolled into view.
 * Handles numbers, decimals (e.g. 98.4%), units (e.g. 18m), prefixes (+14%), and fractions (12/24).
 */
export const AnimatedCounter = ({
  value,
  duration = 1100,
  className = '',
}) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: false, amount: 0.2 });
  const [currentNum, setCurrentNum] = useState(0);

  // Check fraction format like "12/24"
  const fractionMatch = String(value).match(/^(\d+)\/(\d+)$/);
  // General number match: prefix + number + suffix
  const match = String(value).match(/^([^0-9.]*)([0-9]+(?:\.[0-9]+)?)(.*)$/);

  const isFraction = Boolean(fractionMatch);
  const targetNum = isFraction
    ? parseFloat(fractionMatch[1])
    : match
    ? parseFloat(match[2])
    : null;

  const prefix = !isFraction && match ? match[1] : '';
  const suffix = isFraction ? `/${fractionMatch[2]}` : match ? match[3] : '';
  const isDecimal = !isFraction && match && match[2].includes('.');
  const decimals = isDecimal ? match[2].split('.')[1].length : 0;

  useEffect(() => {
    if (!isInView || targetNum === null || isNaN(targetNum)) {
      setCurrentNum(0);
      return;
    }

    let startTime = null;
    let animationFrame;

    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Smooth ease-out cubic curve
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      setCurrentNum(easeProgress * targetNum);

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      } else {
        setCurrentNum(targetNum);
      }
    };

    animationFrame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrame);
  }, [isInView, targetNum, duration]);

  if (targetNum === null || isNaN(targetNum)) {
    return <span className={className}>{value}</span>;
  }

  const formatted =
    decimals > 0
      ? currentNum.toFixed(decimals)
      : Math.round(currentNum).toString();

  return (
    <span ref={ref} className={`inline-block tabular-nums ${className}`}>
      {prefix}{formatted}{suffix}
    </span>
  );
};

export default AnimatedCounter;
