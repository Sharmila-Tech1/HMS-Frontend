/**
 * Utility for generating, printing, and downloading 1-page official medical consultation passes.
 * Completely isolates the pass from the host webpage so that:
 * 1. Exactly 1 page is printed (no 11 pages of landing page clutter).
 * 2. Unwanted UI controls (buttons, modals, headers, footers) are never included.
 * 3. The document looks official, crisp, and ready for hospital reception check-in.
 */

import {
  buildAppointmentSlipData,
  generateConsultationPassPdfBlob,
  downloadConsultationPassPdf,
} from './consultationSlipPdf';

export {
  buildAppointmentSlipData,
  generateConsultationPassPdfBlob,
  downloadConsultationPassPdf,
};

export const generatePassHTML = (data) => {
  const {
    tokenRef = 'AN-2026-9977',
    patientName = 'Patient',
    patientEmail = 'patient@example.com',
    patientPhone = '+91 00000 00000',
    patientAge = 32,
    gender = 'male',
    reasonForVisit = 'General clinical evaluation and specialist consultation',
    doctorName = 'Dr. Arjun Mehra',
    doctorTitle = 'Chief Cardiologist & Chair of Heart Institute',
    doctorSpecialty = 'Cardiology & Cardiac Sciences',
    consultationFee = null,
    appointmentDate = new Date().toISOString().split('T')[0],
    timeSlot = '10:00 AM',
    venue = 'Outpatient Pavilion • Floor 2 • Suite 204',
  } = data;

  const parsedFee =
    consultationFee !== null &&
      consultationFee !== undefined &&
      String(consultationFee).trim() !== '' &&
      Number.isFinite(Number(consultationFee)) &&
      Number(consultationFee) >= 0
      ? Number(consultationFee)
      : null;

  const formattedGender =
    gender === 'male' ? 'Male' : gender === 'female' ? 'Female' : 'Other';
  const printedAt = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Lunar Hospitals - Consultation Pass ${tokenRef}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 14mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background: #ffffff;
      color: #0f172a;
      line-height: 1.4;
      font-size: 13px;
      padding: 0;
      margin: 0;
    }
    .pass-container {
      max-width: 780px;
      margin: 0 auto;
      border: 2px solid #0d9488;
      border-radius: 16px;
      padding: 24px 28px;
      background: #ffffff;
      box-shadow: none;
      position: relative;
    }
    /* Header */
    .hospital-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 16px;
      margin-bottom: 18px;
    }
    .brand-section {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand-logo {
      width: 48px;
      height: 48px;
      background: linear-gradient(135deg, #0d9488 0%, #0f766e 100%);
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      font-size: 24px;
      font-weight: 800;
    }
    .brand-text h1 {
      font-size: 20px;
      font-weight: 900;
      letter-spacing: 0.05em;
      color: #042f2e;
      text-transform: uppercase;
      line-height: 1.1;
    }
    .brand-text p {
      font-size: 11px;
      color: #0d9488;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin-top: 2px;
    }
    .brand-text .accreditation {
      font-size: 10px;
      color: #64748b;
      margin-top: 2px;
    }
    .token-badge-box {
      text-align: right;
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-radius: 10px;
      padding: 8px 14px;
    }
    .token-label {
      font-size: 9px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, monospace;
      text-transform: uppercase;
      color: #0d9488;
      font-weight: 700;
      letter-spacing: 0.05em;
    }
    .token-value {
      font-size: 17px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, monospace;
      font-weight: 800;
      color: #115e59;
      letter-spacing: 0.05em;
    }
    /* Banner */
    .status-banner {
      background: linear-gradient(90deg, #ecfdf5 0%, #f0fdfa 100%);
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      padding: 8px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
    }
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 800;
      color: #065f46;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #10b981;
    }
    .issue-time {
      font-size: 11px;
      color: #64748b;
      font-family: ui-monospace, monospace;
    }
    /* Main Grid */
    .details-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 18px;
    }
    .card-panel {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 16px;
    }
    .card-title {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      font-weight: 800;
      color: #64748b;
      margin-bottom: 10px;
      padding-bottom: 6px;
      border-bottom: 1px solid #e2e8f0;
    }
    .info-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      padding: 4px 0;
      font-size: 12px;
    }
    .info-label {
      color: #64748b;
      font-size: 11px;
    }
    .info-value {
      font-weight: 700;
      color: #0f172a;
      text-align: right;
    }
    .doctor-highlight {
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
    }
    .specialty-highlight {
      font-size: 12px;
      color: #0d9488;
      font-weight: 700;
    }
    .schedule-badge-box {
      margin-top: 10px;
      padding: 8px;
      background: #ffffff;
      border: 1px dashed #0d9488;
      border-radius: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .schedule-date {
      font-size: 12px;
      font-weight: 700;
      color: #1e293b;
    }
    .schedule-time {
      font-size: 12px;
      font-weight: 800;
      color: #0d9488;
      background: #f0fdfa;
      padding: 2px 8px;
      border-radius: 6px;
      border: 1px solid #99f6e4;
    }
    /* QR & Checkin Section */
    .checkin-section {
      background: #f0fdfa;
      border: 1px solid #ccfbf1;
      border-radius: 12px;
      padding: 14px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      margin-bottom: 18px;
    }
    .qr-visual {
      width: 72px;
      height: 72px;
      background: #ffffff;
      padding: 6px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .checkin-info h4 {
      font-size: 13px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 2px;
    }
    .checkin-info p {
      font-size: 11px;
      color: #475569;
      line-height: 1.4;
    }
    .venue-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: #ffffff;
      border: 1px solid #99f6e4;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 10.5px;
      font-weight: 700;
      color: #0f766e;
      margin-top: 6px;
    }
    /* Instructions */
    .instructions-box {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 10px 14px;
      margin-bottom: 16px;
      background: #f8fafc;
    }
    .instructions-title {
      font-size: 10px;
      text-transform: uppercase;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: #475569;
      margin-bottom: 6px;
    }
    .instructions-list {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px 14px;
      font-size: 10.5px;
      color: #475569;
      list-style-position: inside;
    }
    /* Footer */
    .pass-footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10px;
      color: #94a3b8;
    }
    .barcode-lines {
      display: flex;
      gap: 2px;
      align-items: center;
      height: 24px;
    }
    .bar {
      height: 100%;
      background: #1e293b;
    }
  </style>
</head>
<body>
  <div class="pass-container">
    <!-- Header -->
    <div class="hospital-header">
      <div class="brand-section">
        <div class="brand-logo">✚</div>
        <div class="brand-text">
          <h1>LUNAR HOSPITALS</h1>
          <p>Institute of Advanced Multispeciality Medicine</p>
          <div class="accreditation">NABH & JCI Accredited • Centre of Clinical Excellence</div>
        </div>
      </div>

      <div class="token-badge-box">
        <div class="token-label">Token Reference</div>
        <div class="token-value">${tokenRef}</div>
      </div>
    </div>

    <!-- Status Banner -->
    <div class="status-banner">
      <div class="status-badge">
        <div class="status-dot"></div>
        <span>Digital Consultation Pass • Priority Appointment Confirmed</span>
      </div>
      <div class="issue-time">Generated: ${printedAt}</div>
    </div>

    <!-- Main Details Grid -->
    <div class="details-grid">
      <!-- Specialist & Schedule -->
      <div class="card-panel">
        <div class="card-title">Attending Specialist & Consultation</div>
        <div class="doctor-highlight">${doctorName}</div>
        <div class="specialty-highlight">${doctorSpecialty}</div>
        <div style="font-size: 11px; color: #64748b; margin-top: 2px;">${doctorTitle}</div>
        ${parsedFee !== null ? `
        <div class="info-row" style="margin-top: 8px; padding-top: 6px; border-top: 1px dashed #e2e8f0;">
          <span class="info-label">Consultation Fee:</span>
          <span class="info-value" style="color: #047857; font-family: ui-monospace, monospace;">₹${parsedFee.toLocaleString('en-IN')}</span>
        </div>` : ''}

        <div class="schedule-badge-box">
          <div>
            <div style="font-size: 9px; color: #64748b; text-transform: uppercase;">Scheduled Date</div>
            <div class="schedule-date">${appointmentDate}</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 9px; color: #64748b; text-transform: uppercase;">Time Slot</div>
            <div class="schedule-time">${timeSlot}</div>
          </div>
        </div>
      </div>

      <!-- Patient & Clinic Venue -->
      <div class="card-panel">
        <div class="card-title">Patient Profile & Location</div>
        <div class="info-row">
          <span class="info-label">Patient Name:</span>
          <span class="info-value">${patientName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Age / Gender:</span>
          <span class="info-value">${patientAge} Yrs • ${formattedGender}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Contact:</span>
          <span class="info-value">${patientPhone}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Email:</span>
          <span class="info-value" style="font-size: 11px;">${patientEmail}</span>
        </div>
        <div class="info-row" style="margin-top: 4px; padding-top: 4px; border-top: 1px dashed #e2e8f0;">
          <span class="info-label">Consultation Reason:</span>
          <span class="info-value" style="font-weight: 500; font-size: 11px; max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${reasonForVisit}</span>
        </div>
      </div>
    </div>

    <!-- QR & Fast-Track Checkin -->
    <div class="checkin-section">
      <div class="qr-visual">
        <svg viewBox="0 0 100 100" width="100%" height="100%">
          <rect x="0" y="0" width="100" height="100" fill="white" />
          <!-- Top Left Square -->
          <rect x="10" y="10" width="28" height="28" fill="#0f766e" rx="4" />
          <rect x="16" y="16" width="16" height="16" fill="white" rx="2" />
          <rect x="20" y="20" width="8" height="8" fill="#0f766e" rx="1" />
          <!-- Top Right Square -->
          <rect x="62" y="10" width="28" height="28" fill="#0f766e" rx="4" />
          <rect x="68" y="16" width="16" height="16" fill="white" rx="2" />
          <rect x="72" y="20" width="8" height="8" fill="#0f766e" rx="1" />
          <!-- Bottom Left Square -->
          <rect x="10" y="62" width="28" height="28" fill="#0f766e" rx="4" />
          <rect x="16" y="68" width="16" height="16" fill="white" rx="2" />
          <rect x="20" y="72" width="8" height="8" fill="#0f766e" rx="1" />
          <!-- Data points -->
          <rect x="44" y="14" width="8" height="8" fill="#0f766e" />
          <rect x="48" y="28" width="8" height="8" fill="#0f766e" />
          <rect x="44" y="44" width="12" height="12" fill="#0f766e" />
          <rect x="64" y="48" width="8" height="12" fill="#0f766e" />
          <rect x="78" y="64" width="10" height="10" fill="#0f766e" />
          <rect x="48" y="68" width="10" height="8" fill="#0f766e" />
          <rect x="62" y="80" width="12" height="8" fill="#0f766e" />
        </svg>
      </div>

      <div class="checkin-info" style="flex: 1;">
        <h4>Fast-Track Reception Check-In</h4>
        <p>Present this digital QR pass or token number at the reception kiosk for automatic queue routing and vitals triage.</p>
        <div class="venue-pill">
          <span>📍</span>
          <span>Venue: ${venue}</span>
        </div>
      </div>
    </div>

    <!-- Patient Guidelines -->
    <div class="instructions-box">
      <div class="instructions-title">Important Patient Guidelines</div>
      <div class="instructions-list">
        <div>• Please arrive 15 minutes before your scheduled slot.</div>
        <div>• Carry previous medical records, prescriptions, and valid ID.</div>
        <div>• Free parking available at Outpatient North Pavilion.</div>
        <div>• For rescheduling or queries, call desk 2 hours in advance.</div>
      </div>
    </div>

    <!-- Footer -->
    <div class="pass-footer">
      <div>
        <strong>LUNAR HOSPITALS</strong> • 24/7 Outpatient Desk: +91 (0) 80 4920 8800 • Emergency: 1066
      </div>
      <div style="font-family: ui-monospace, monospace; font-size: 9px; color: #64748b;">
        PASS REF: ${tokenRef} • OFFICIAL PASS
      </div>
    </div>
  </div>
</body>
</html>`;
};

/**
 * Triggers clean 1-page printing via an isolated hidden iframe.
 * The browser print dialog (e.g. Save as PDF) will display Total: 1 page.
 */
export const printConsultationPass = (data) => {
  // Remove any previously appended print iframe
  const existingIframe = document.getElementById('lunar-print-pass-iframe');
  if (existingIframe) {
    existingIframe.remove();
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'lunar-print-pass-iframe';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    // Fallback if iframe fails
    window.print();
    return;
  }

  const html = generatePassHTML(data);
  doc.open();
  doc.write(html);
  doc.close();

  // Wait briefly for content to render, then print
  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.print();
    }

    // Clean up iframe after 2 minutes
    setTimeout(() => {
      const el = document.getElementById('lunar-print-pass-iframe');
      if (el) el.remove();
    }, 120000);
  }, 250);
};

/**
 * Directly downloads the 1-page PDF consultation pass / appointment slip for offline use.
 */
export const downloadConsultationPass = (data) => {
  downloadConsultationPassPdf(data);
};
