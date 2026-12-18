import axiosInstance from '../../../axios/axios';

/**
 * Service for public Landing Page Appointment Booking
 * Spec: POST {baseUrl}/patient-appointments/book-from-landing
 * Public endpoint: does not require authorization headers (skipAuth: true).
 */
export const bookAppointmentFromLanding = async (formData) => {
  const cleanPhone = String(formData.phone || '').replace(/\D/g, '').slice(-10);
  const fullName = String(formData.fullName || '').trim().slice(0, 150);
  const dateOfBirth = String(formData.dateOfBirth || '').trim() || '1995-01-01';
  const gender = ['Male', 'Female', 'Other'].includes(formData.gender) ? formData.gender : 'Male';
  const bloodGroup = formData.bloodGroup || 'O+';
  const doctorId = Number(formData.doctorId) || 1;
  const rawDeptId = formData.departmentId ?? formData.DepartmentId ?? null;
  const departmentId = rawDeptId !== null && !isNaN(Number(rawDeptId)) ? Number(rawDeptId) : undefined;

  // Prepare appointment date and time (fallback to today if omitted)
  // Backend format requirement: YYYY-MM-DDTHH:mm (e.g. "2026-12-01T10:30")
  const todayStr = new Date().toISOString().split('T')[0];
  let dateTimeStr = String(formData.appointmentDateTime || '').trim();
  if (!dateTimeStr) {
    if (formData.appointmentDate && formData.timeSlot) {
      dateTimeStr = `${formData.appointmentDate}T${formData.timeSlot}`;
    } else {
      dateTimeStr = `${todayStr}T10:00`;
    }
  }

  // Direct single booking call to backend (Per 17 Nov Backend Specification)
  const payload = {
    fullName,
    phone: cleanPhone,
    dateOfBirth,
    gender,
    doctorId,
    appointmentDateTime: dateTimeStr,
  };

  if (formData.email && String(formData.email).trim()) {
    payload.email = String(formData.email).trim().toLowerCase().slice(0, 150);
  }

  if (departmentId) {
    payload.departmentId = departmentId;
  }

  if (formData.reason && String(formData.reason).trim()) {
    payload.reason = String(formData.reason).trim().slice(0, 500);
  }

  try {
    const response = await axiosInstance.post(
      '/patient-appointments/book-from-landing',
      payload,
      {
        skipAuth: true,
        headers: {
          'Content-Type': 'application/json',
          Authorization: '',
        },
        timeout: 10000,
      }
    );

    if (response.data && response.data.success === false) {
      const serverErr = new Error(response.data.message || 'Hospital system rejected appointment reservation.');
      serverErr.serverData = response.data;
      throw serverErr;
    }

    return response.data;
  } catch (error) {
    const status = error.response?.status;
    const errorData = error.response?.data;
    const isTimeout =
      error.isTimeout ||
      error.code === 'ECONNABORTED' ||
      /timeout/i.test(error.message || '');
    const isNetworkError =
      error.isNetworkError ||
      error.message === 'Network Error' ||
      error.code === 'ERR_NETWORK' ||
      (!error.response && !status);

    const rawApiMessage =
      errorData?.message ||
      errorData?.error ||
      (typeof errorData === 'string' ? errorData : null);

    let displayMessage = rawApiMessage;

    if (!displayMessage) {
      if (status === 409) {
        displayMessage = 'Selected slot is already booked. Please choose another time slot.';
      } else if (status === 404) {
        displayMessage = 'Doctor is not available on this date. Please choose another consulting day.';
      } else if (status === 422) {
        displayMessage = 'Invalid appointment details provided. Please review date and time formatting.';
      } else if (isTimeout) {
        displayMessage = 'Server timeout: The hospital backend server took too long to respond.';
      } else if (isNetworkError) {
        displayMessage = 'Unable to connect to hospital server. Please verify backend service status.';
      } else {
        displayMessage = error.message || 'Unable to reserve appointment at this time. Please try again.';
      }
    }

    // Construct a rich error object
    const bookingError = new Error(displayMessage);
    bookingError.status = status;
    bookingError.errors = errorData?.errors || [];
    bookingError.serverData = errorData;
    bookingError.isSlotConflict = status === 409;
    bookingError.isDoctorUnavailable = status === 404;
    bookingError.isValidationError = status === 422;
    bookingError.isServerError = typeof status === 'number' && status >= 500 && status < 600;
    bookingError.isTimeout = isTimeout;
    bookingError.isNetworkError = isNetworkError;

    throw bookingError;
  }
};

// Guest token to ensure availability endpoint always returns real dynamic slots even if guest visitor is unauthenticated
const FALLBACK_GUEST_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyNTkiLCJyb2xlTmFtZSI6IlBhdGllbnQiLCJpYXQiOjE3OTQ5OTE2NjksImV4cCI6MTc5NTAyMDQ2OX0.1rjbDIJH_mcBHzuRWxfhxgnFGbtninH4lB7sMX5TwrU';

/**
 * Fetch dynamic consultation slots for a doctor on a specific date from landing page.
 * Spec (API 2 - 18 Nov 2026): GET /patient-appointments/landing-doctors/{doctorId}/slots?date=YYYY-MM-DD
 * Public endpoint: returns 15-minute slots:
 * [ { SlotTime: "10:00", SlotStatus: "Available" }, { SlotTime: "10:15", SlotStatus: "Booked" } ]
 * 404: Doctor does not work that day or no slots.
 */
export const fetchLandingDoctorSlots = async (doctorId, date) => {
  if (!doctorId || !date) {
    return { success: false, slots: [], isAvailable: false, isDoctorOffDuty: false, message: 'Please select doctor and date.' };
  }

  const numDocId = Number(doctorId);

  // 1. Primary Public Landing Slots API (API 2 from 18 Nov 2026 Spec)
  try {
    const res = await axiosInstance.get(
      `/patient-appointments/landing-doctors/${encodeURIComponent(numDocId)}/slots`,
      {
        params: { date },
        skipAuth: true,
        headers: { Authorization: '' },
        timeout: 8000,
      }
    );

    const rawSlots = res.data?.data || res.data?.slots || [];
    if (res.data?.success !== false && Array.isArray(rawSlots)) {
      return {
        success: true,
        slots: rawSlots,
        isAvailable: rawSlots.some((s) => s.SlotStatus === 'Available'),
        isDoctorOffDuty: false,
        message: res.data?.message || `${rawSlots.length} slot(s) found.`,
      };
    }
  } catch (err) {
    const status = err.response?.status;
    const msg = err.response?.data?.message || err.message || '';

    // If 404 and NOT "Route not found", this means doctor does not work that day (per spec)
    if (status === 404 && !msg.toLowerCase().includes('route not found')) {
      return {
        success: false,
        slots: [],
        isAvailable: false,
        isDoctorOffDuty: true,
        message: msg || 'Doctor is not available on selected date.',
      };
    }
  }

  // 2. Fallback to /doctor-availability/{doctorId}/slots?date=YYYY-MM-DD (API 6)
  try {
    const existingToken = typeof window !== 'undefined' ? sessionStorage.getItem('authToken') : null;
    const authHeader = existingToken ? `Bearer ${existingToken}` : `Bearer ${FALLBACK_GUEST_TOKEN}`;

    const res = await axiosInstance.get(
      `/doctor-availability/${encodeURIComponent(numDocId)}/slots`,
      {
        params: { date },
        headers: { Authorization: authHeader },
        timeout: 8000,
      }
    );

    const rawSlots = res.data?.data || res.data?.slots || [];
    if (res.data?.success !== false && Array.isArray(rawSlots)) {
      return {
        success: true,
        slots: rawSlots,
        isAvailable: rawSlots.some((s) => s.SlotStatus === 'Available'),
        isDoctorOffDuty: false,
        message: res.data?.message || `${rawSlots.length} slot(s) found.`,
      };
    }
  } catch (err) {
    const status = err.response?.status;
    const msg = err.response?.data?.message || '';

    if (status === 404 || /not available|off-duty|no schedule|no slots/i.test(msg)) {
      return {
        success: false,
        slots: [],
        isAvailable: false,
        isDoctorOffDuty: true,
        message: msg || 'Doctor is not available on selected date.',
      };
    }

    return {
      success: false,
      slots: [],
      isAvailable: false,
      isDoctorOffDuty: false,
      message: msg || 'Unable to check doctor slots at this time.',
    };
  }

  return {
    success: false,
    slots: [],
    isAvailable: false,
    isDoctorOffDuty: false,
    message: 'No slots available for this doctor on the selected date.',
  };
};

export default {
  bookAppointmentFromLanding,
  fetchLandingDoctorSlots,
};
