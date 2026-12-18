import React from 'react';
export const LunarLogo = ({ className = 'w-7 h-7', variant = 'color' }) => {
    return (<div className={`relative flex items-center justify-center shrink-0 ${className}`}>
      <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full transition-transform duration-300 group-hover:scale-105">
        <defs>
          <linearGradient id="lunarTealGlow" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F766E"/>
            <stop offset="50%" stopColor="#0D9488"/>
            <stop offset="100%" stopColor="#0284C7"/>
          </linearGradient>
          <linearGradient id="lunarCrossGlow" x1="16" y1="10" x2="28" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#06B6D4"/>
            <stop offset="100%" stopColor="#0284C7"/>
          </linearGradient>
        </defs>

        {/* Outer Circular Subtle Pulse Ring */}
        <circle cx="18" cy="18" r="16" stroke={variant === 'white' ? 'rgba(255,255,255,0.15)' : 'rgba(13,148,136,0.18)'} strokeWidth="1.2" strokeDasharray="2 2"/>

        {/* Elegant Half Moon / Crescent Path */}
        <path d="M21 4.5C12.44 4.5 5.5 11.44 5.5 20C5.5 28.56 12.44 35.5 21 35.5C18.2 35.5 15.5 34.4 13.4 32.4C10.2 29.3 8.5 24.8 8.8 20.2C9.2 15.6 11.8 11.5 15.8 9.3C17.4 8.4 19.2 7.8 21 7.8V4.5Z" fill={variant === 'white' ? '#FFFFFF' : 'url(#lunarTealGlow)'}/>

        {/* Precision Medical Cross nestled in the lunar orbit */}
        <path d="M22 12.5H25.5V16H29V19.5H25.5V23H22V19.5H18.5V16H22V12.5Z" fill={variant === 'white' ? 'rgba(255,255,255,0.85)' : 'url(#lunarCrossGlow)'}/>

        {/* Center Glow Micro-Star / Vital Spark */}
        <circle cx="29" cy="9" r="1.5" fill={variant === 'white' ? '#38BDF8' : '#14B8A6'}/>
      </svg>
    </div>);
};
