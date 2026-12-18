import React, { useState, useEffect } from 'react';
import { Stethoscope } from 'lucide-react';
import { resolveDoctorProfileImage } from '../../portals/superadmin/utils/doctorFormValidation.js';

/**
 * Shared avatar renderer for doctors across Super Admin, Admin, and shared dropdown screens.
 * Uses the backend-saved profile picture when present and safely falls back on missing or broken URLs.
 */
export const DoctorAvatar = ({
  doctor,
  src,
  alt,
  className = 'w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-700 to-teal-500 text-white',
  fallbackType = 'initials', // 'initials' | 'icon' | 'asset'
  fallbackAsset = '/assets/doctor-profile.png',
  fallbackText = 'Dr',
  iconClassName = 'w-4 h-4',
}) => {
  const resolvedSrc = src || resolveDoctorProfileImage(doctor);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc]);

  const displayName = alt || doctor?.name || doctor?.DoctorName || 'Doctor';

  if (resolvedSrc && !imgFailed) {
    return (
      <div className={`${className} overflow-hidden shrink-0`}>
        <img
          src={resolvedSrc}
          alt={displayName}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  if (fallbackType === 'asset') {
    return (
      <div className={`${className} overflow-hidden shrink-0`}>
        <img
          src={fallbackAsset}
          alt={displayName}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  if (fallbackType === 'icon') {
    return (
      <div className={`${className} flex items-center justify-center shrink-0`}>
        <Stethoscope className={iconClassName} />
      </div>
    );
  }

  return (
    <div className={`${className} flex items-center justify-center font-bold shrink-0`}>
      {fallbackText}
    </div>
  );
};

export default DoctorAvatar;
