/**
 * Client-side 1-page A4 PDF generator for Lunar Hospitals Appointment / Consultation Slips.
 * Generates a valid, self-contained PDF 1.4 binary (no external libraries or popup dialogs)
 * so patients can directly download a crisp .pdf slip from the frontend.
 */

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;

const COLORS = {
  teal: [0.051, 0.580, 0.533],       // #0D9488
  tealDark: [0.059, 0.463, 0.431],   // #0F766E
  tealDeep: [0.016, 0.184, 0.180],   // #042F2E
  tealSoft: [0.941, 0.992, 0.980],   // #F0FDFA
  tealBorder: [0.600, 0.965, 0.894], // #99F6E4
  tealMint: [0.800, 0.984, 0.945],   // #CCFBF1
  emeraldBg: [0.925, 0.992, 0.961],  // #ECFDF5
  emeraldBd: [0.655, 0.953, 0.816],  // #A7F3D0
  emeraldTx: [0.024, 0.373, 0.275],  // #065F46
  emeraldDot: [0.063, 0.725, 0.506], // #10B981
  amberBg: [1.000, 0.984, 0.922],    // #FFFBEB
  amberBd: [0.992, 0.902, 0.541],    // #FDE68A
  amberTx: [0.573, 0.251, 0.055],    // #92400E
  slate50: [0.973, 0.980, 0.988],    // #F8FAFC
  slate200: [0.886, 0.910, 0.941],   // #E2E8F0
  slate300: [0.796, 0.835, 0.882],   // #CBD5E1
  slate500: [0.392, 0.455, 0.545],   // #64748B
  slate600: [0.278, 0.333, 0.412],   // #475569
  slate900: [0.059, 0.090, 0.165],   // #0F172A
  white: [1.0, 1.0, 1.0],
};

const fmt = (n) => Number(n).toFixed(2);
const rgb = (c) => `${fmt(c[0])} ${fmt(c[1])} ${fmt(c[2])}`;
const topY = (offset) => PAGE_HEIGHT - offset;

/**
 * Sanitizes arbitrary text into 7-bit ASCII safe for standard PDF Type1 WinAnsi fonts.
 */
export const sanitizePdfText = (value) => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\r?\n+/g, ' ')
    .replace(/\u20B9/g, 'Rs. ')
    .replace(/[\u2022\u25CF]/g, '-')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const escapePdfLiteral = (text) =>
  sanitizePdfText(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

const estimateCharWidth = (ch, font) => {
  if (font === 'F3' || font === 'F4') return 0.6;
  const boldBoost = font === 'F2' ? 1.05 : 1.0;
  if ('ilIjtfr.,:;|!\' '.includes(ch)) return 0.28 * boldBoost;
  if ('mwMW@%'.includes(ch)) return 0.84 * boldBoost;
  if (ch >= 'A' && ch <= 'Z') return 0.68 * boldBoost;
  if (ch >= '0' && ch <= '9') return 0.56 * boldBoost;
  if ('-_/()'.includes(ch)) return 0.38 * boldBoost;
  return 0.53 * boldBoost;
};

const estimateTextWidth = (text, fontSize, font = 'F1') => {
  const clean = sanitizePdfText(text);
  let units = 0;
  for (let i = 0; i < clean.length; i += 1) {
    units += estimateCharWidth(clean[i], font);
  }
  return units * fontSize;
};

const wrapText = (text, maxWidth, fontSize, font = 'F1', maxLines = 4) => {
  const clean = sanitizePdfText(text);
  if (!clean) return ['—'];
  const words = clean.split(' ');
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidth(candidate, fontSize, font) <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) break;
        current = word;
      } else {
        // Hard-split single long token (e.g., email address)
        let slice = '';
        for (const ch of word) {
          if (estimateTextWidth(slice + ch, fontSize, font) > maxWidth && slice) {
            lines.push(slice);
            if (lines.length >= maxLines) {
              slice = '';
              break;
            }
            slice = ch;
          } else {
            slice += ch;
          }
        }
        current = slice;
      }
      if (lines.length >= maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // Ellipsize if text was truncated at maxLines
  const joinedCount = lines.join(' ').length;
  if (lines.length === maxLines && joinedCount < clean.length) {
    let last = lines[maxLines - 1];
    while (last.length > 3 && estimateTextWidth(`${last}...`, fontSize, font) > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[maxLines - 1] = `${last}...`;
  }

  return lines;
};

const roundedRectPath = (x, y, w, h, r) => {
  const rad = Math.min(r, w / 2, h / 2);
  const k = rad * 0.55228475;
  return [
    `${fmt(x + rad)} ${fmt(y)} m`,
    `${fmt(x + w - rad)} ${fmt(y)} l`,
    `${fmt(x + w - rad + k)} ${fmt(y)} ${fmt(x + w)} ${fmt(y + rad - k)} ${fmt(x + w)} ${fmt(y + rad)} c`,
    `${fmt(x + w)} ${fmt(y + h - rad)} l`,
    `${fmt(x + w)} ${fmt(y + h - rad + k)} ${fmt(x + w - rad + k)} ${fmt(y + h)} ${fmt(x + w - rad)} ${fmt(y + h)} c`,
    `${fmt(x + rad)} ${fmt(y + h)} l`,
    `${fmt(x + rad - k)} ${fmt(y + h)} ${fmt(x)} ${fmt(y + h - rad + k)} ${fmt(x)} ${fmt(y + h - rad)} c`,
    `${fmt(x)} ${fmt(y + rad)} l`,
    `${fmt(x)} ${fmt(y + rad - k)} ${fmt(x + rad - k)} ${fmt(y)} ${fmt(x + rad)} ${fmt(y)} c`,
    'h',
  ].join('\n');
};

const circlePath = (cx, cy, r) => {
  const k = r * 0.55228475;
  return [
    `${fmt(cx + r)} ${fmt(cy)} m`,
    `${fmt(cx + r)} ${fmt(cy + k)} ${fmt(cx + k)} ${fmt(cy + r)} ${fmt(cx)} ${fmt(cy + r)} c`,
    `${fmt(cx - k)} ${fmt(cy + r)} ${fmt(cx - r)} ${fmt(cy + k)} ${fmt(cx - r)} ${fmt(cy)} c`,
    `${fmt(cx - r)} ${fmt(cy - k)} ${fmt(cx - k)} ${fmt(cy - r)} ${fmt(cx)} ${fmt(cy - r)} c`,
    `${fmt(cx + k)} ${fmt(cy - r)} ${fmt(cx + r)} ${fmt(cy - k)} ${fmt(cx + r)} ${fmt(cy)} c`,
    'h',
  ].join('\n');
};

const computeAgeFromDob = (dob) => {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - parsed.getFullYear();
  const mDiff = now.getMonth() - parsed.getMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
};

/**
 * Normalizes appointment + doctor + patient objects into a unified slip payload.
 */
export const buildAppointmentSlipData = ({ appointment = {}, doctor = null, patient = null } = {}) => {
  const rawFee =
    appointment.consultationFee ??
    appointment.ConsultationFee ??
    appointment.fee ??
    doctor?.consultationFee ??
    doctor?.ConsultationFee ??
    doctor?.fee ??
    null;

  const numericFee =
    typeof rawFee === 'number'
      ? rawFee
      : (() => {
          const stripped = String(rawFee ?? '').replace(/[^0-9.]/g, '');
          if (!stripped) return null;
          const n = Number(stripped);
          return Number.isFinite(n) && n >= 0 ? n : null;
        })();

  const tokenRef =
    appointment.appointmentNumber ||
    appointment.AppointmentNumber ||
    appointment.tokenRef ||
    appointment.id ||
    (appointment.rawId || appointment.appointmentId
      ? `APT-${appointment.rawId || appointment.appointmentId}`
      : 'APT-2026');

  const patientAge =
    appointment.patientAge ??
    appointment.age ??
    computeAgeFromDob(patient?.dob || patient?.dateOfBirth) ??
    null;

  const patientMRN =
    patient?.patientMRN ||
    appointment.patientMRN ||
    appointment.PatientMRN ||
    (patient?.patientId ? `PAT-${patient.patientId}` : '');

  const mode = appointment.mode || (appointment.appointmentType === 'Video Consultation' ? 'Video Call' : 'In-Person');

  return {
    tokenRef: String(tokenRef),
    appointmentId: String(appointment.id || tokenRef),
    patientName: patient?.fullName || appointment.patientName || 'Patient',
    patientMRN,
    patientEmail: patient?.email || appointment.patientEmail || '',
    patientPhone: patient?.phone || appointment.patientPhone || '',
    patientAge,
    gender: patient?.gender || appointment.patientGender || appointment.gender || '',
    reasonForVisit: appointment.reason || appointment.reasonForVisit || 'General clinical evaluation and specialist consultation',
    doctorName: appointment.doctorName || doctor?.name || 'Attending Specialist',
    doctorTitle: doctor?.qualification || doctor?.title || appointment.doctorQualification || 'Attending Specialist',
    doctorSpecialty:
      appointment.doctorSpecialty ||
      appointment.departmentName ||
      appointment.DepartmentName ||
      doctor?.DepartmentName ||
      doctor?.departmentName ||
      doctor?.specialty ||
      'General Medicine',
    consultationFee: numericFee,
    appointmentDate: appointment.date || appointment.appointmentDate || '',
    timeSlot: appointment.time || appointment.timeSlot || '',
    mode,
    venue:
      appointment.location ||
      doctor?.opdCabin ||
      doctor?.location ||
      (mode === 'Video Call' ? 'Telehealth Virtual Suite' : 'Outpatient Pavilion - Suite 201'),
    status: appointment.displayStatus || appointment.status || 'Confirmed',
  };
};

const drawQrMatrix = (ops, x, y, size, seedStr) => {
  // White QR frame
  ops.push(`q ${rgb(COLORS.white)} rg ${rgb(COLORS.slate300)} RG 0.8 w`);
  ops.push(roundedRectPath(x, y, size, size, 6));
  ops.push('B Q');

  const pad = 6;
  const inner = size - pad * 2;
  const cells = 11;
  const cell = inner / cells;

  const drawFinder = (col, row) => {
    const fx = x + pad + col * cell;
    const fy = y + size - pad - (row + 3) * cell;
    ops.push(`q ${rgb(COLORS.tealDark)} rg ${fmt(fx)} ${fmt(fy)} ${fmt(cell * 3)} ${fmt(cell * 3)} re f Q`);
    ops.push(`q ${rgb(COLORS.white)} rg ${fmt(fx + cell * 0.55)} ${fmt(fy + cell * 0.55)} ${fmt(cell * 1.9)} ${fmt(cell * 1.9)} re f Q`);
    ops.push(`q ${rgb(COLORS.tealDark)} rg ${fmt(fx + cell * 1.05)} ${fmt(fy + cell * 1.05)} ${fmt(cell * 0.9)} ${fmt(cell * 0.9)} re f Q`);
  };

  drawFinder(0, 0);
  drawFinder(cells - 3, 0);
  drawFinder(0, cells - 3);

  // Deterministic data modules from tokenRef
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  ops.push(`q ${rgb(COLORS.tealDark)} rg`);
  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      const inTL = r < 4 && c < 4;
      const inTR = r < 4 && c >= cells - 4;
      const inBL = r >= cells - 4 && c < 4;
      if (inTL || inTR || inBL) continue;

      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      if ((hash >>> 0) % 2 === 0) {
        const mx = x + pad + c * cell + 0.3;
        const my = y + size - pad - (r + 1) * cell + 0.3;
        ops.push(`${fmt(mx)} ${fmt(my)} ${fmt(cell - 0.6)} ${fmt(cell - 0.6)} re f`);
      }
    }
  }
  ops.push('Q');
};

const buildPageContentStream = (data) => {
  const slip = data && data.tokenRef ? data : buildAppointmentSlipData({ appointment: data || {} });
  const ops = [];

  const drawText = (text, x, y, fontSize, font = 'F1', color = COLORS.slate900) => {
    ops.push(`BT /${font} ${fmt(fontSize)} Tf ${rgb(color)} rg ${fmt(x)} ${fmt(y)} Td (${escapePdfLiteral(text)}) Tj ET`);
  };

  const drawTextRight = (text, rightX, y, fontSize, font = 'F1', color = COLORS.slate900) => {
    const w = estimateTextWidth(text, fontSize, font);
    drawText(text, rightX - w, y, fontSize, font, color);
  };

  const drawBox = (x, yBottom, w, h, fillColor, strokeColor, lineWidth = 1, radius = 8, dashed = false) => {
    ops.push('q');
    if (fillColor) ops.push(`${rgb(fillColor)} rg`);
    if (strokeColor) ops.push(`${rgb(strokeColor)} RG ${fmt(lineWidth)} w`);
    if (dashed) ops.push('[3 3] 0 d');
    ops.push(roundedRectPath(x, yBottom, w, h, radius));
    if (fillColor && strokeColor) ops.push('B');
    else if (fillColor) ops.push('f');
    else if (strokeColor) ops.push('S');
    ops.push('Q');
  };

  // Outer card frame
  const outerX = 34;
  const outerW = PAGE_WIDTH - outerX * 2; // 527.28
  const outerTop = 34;
  const outerH = 740;
  drawBox(outerX, topY(outerTop + outerH), outerW, outerH, COLORS.white, COLORS.teal, 1.8, 12);

  const innerX = outerX + 22; // 56
  const innerRight = outerX + outerW - 22; // 539.28
  const innerW = innerRight - innerX; // 483.28

  // 1. Hospital Header
  const logoSize = 42;
  const logoY = topY(56 + logoSize);
  drawBox(innerX, logoY, logoSize, logoSize, COLORS.teal, null, 0, 9);
  // Crisp white medical cross inside logo
  ops.push(`q ${rgb(COLORS.white)} rg`);
  ops.push(`${fmt(innerX + 17.5)} ${fmt(logoY + 9)} 7 24 re f`);
  ops.push(`${fmt(innerX + 9)} ${fmt(logoY + 17.5)} 24 7 re f`);
  ops.push('Q');

  drawText('LUNAR HOSPITALS', innerX + 54, topY(72), 16.5, 'F2', COLORS.tealDeep);
  drawText('INSTITUTE OF ADVANCED MULTISPECIALITY MEDICINE', innerX + 54, topY(85), 8.2, 'F2', COLORS.teal);
  drawText('NABH & JCI Accredited  |  Centre of Clinical Excellence', innerX + 54, topY(97), 7.8, 'F1', COLORS.slate500);

  // Token Reference Badge (Top Right)
  const tokenBoxW = 160;
  const tokenBoxH = 42;
  const tokenBoxX = innerRight - tokenBoxW;
  const tokenBoxY = topY(56 + tokenBoxH);
  drawBox(tokenBoxX, tokenBoxY, tokenBoxW, tokenBoxH, COLORS.tealSoft, COLORS.tealBorder, 1, 8);
  drawTextRight('TOKEN / SLIP REF', innerRight - 12, topY(70), 7.5, 'F4', COLORS.teal);
  drawTextRight(slip.tokenRef, innerRight - 12, topY(88), 12.5, 'F4', COLORS.tealDark);

  // Header divider
  ops.push(`q ${rgb(COLORS.slate200)} RG 1.2 w ${fmt(innerX)} ${fmt(topY(112))} m ${fmt(innerRight)} ${fmt(topY(112))} l S Q`);

  // 2. Status Banner
  const statusStr = String(slip.status || 'Confirmed').trim();
  const isRescheduled = statusStr.toLowerCase() === 'rescheduled';
  const bannerBg = isRescheduled ? COLORS.amberBg : COLORS.emeraldBg;
  const bannerBd = isRescheduled ? COLORS.amberBd : COLORS.emeraldBd;
  const bannerTx = isRescheduled ? COLORS.amberTx : COLORS.emeraldTx;
  const dotColor = isRescheduled ? [0.851, 0.467, 0.024] : COLORS.emeraldDot;

  drawBox(innerX, topY(152), innerW, 28, bannerBg, bannerBd, 1, 7);
  ops.push(`q ${rgb(dotColor)} rg`);
  ops.push(circlePath(innerX + 14, topY(138), 3.6));
  ops.push('f Q');

  const statusHeadline = `DIGITAL CONSULTATION PASS  |  ${statusStr.toUpperCase()}`;
  drawText(statusHeadline, innerX + 24, topY(141), 8.5, 'F2', bannerTx);

  const generatedAt = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  drawTextRight(`Generated: ${generatedAt}`, innerRight - 12, topY(141), 8, 'F3', COLORS.slate500);

  // 3. Main Details Two-Column Panels
  const colGap = 14;
  const colW = (innerW - colGap) / 2; // ~234.64
  const leftX = innerX;
  const rightX = innerX + colW + colGap;
  const panelTop = 166;
  const panelH = 212;
  const panelBottomY = topY(panelTop + panelH);

  // Left Panel: Specialist & Consultation
  drawBox(leftX, panelBottomY, colW, panelH, COLORS.slate50, COLORS.slate200, 1, 10);
  drawText('ATTENDING SPECIALIST & CONSULTATION', leftX + 14, topY(panelTop + 18), 7.8, 'F2', COLORS.slate500);
  ops.push(`q ${rgb(COLORS.slate200)} RG 0.8 w ${fmt(leftX + 14)} ${fmt(topY(panelTop + 26))} m ${fmt(leftX + colW - 14)} ${fmt(topY(panelTop + 26))} l S Q`);

  const docLines = wrapText(slip.doctorName, colW - 28, 12, 'F2', 2);
  let cursorY = panelTop + 44;
  docLines.forEach((line) => {
    drawText(line, leftX + 14, topY(cursorY), 12, 'F2', COLORS.slate900);
    cursorY += 14;
  });

  drawText(
    wrapText(slip.doctorSpecialty, colW - 28, 9.5, 'F2', 1)[0],
    leftX + 14,
    topY(cursorY + 1),
    9.5,
    'F2',
    COLORS.teal
  );
  cursorY += 15;

  const titleLines = wrapText(slip.doctorTitle || 'Attending Specialist', colW - 28, 8.2, 'F1', 2);
  titleLines.forEach((line) => {
    drawText(line, leftX + 14, topY(cursorY), 8.2, 'F1', COLORS.slate500);
    cursorY += 11;
  });

  // Consultation Mode & Fee rows
  const infoStart = Math.max(cursorY + 6, panelTop + 104);
  ops.push(`q ${rgb(COLORS.slate200)} RG 0.7 w [2 2] 0 d ${fmt(leftX + 14)} ${fmt(topY(infoStart - 4))} m ${fmt(leftX + colW - 14)} ${fmt(topY(infoStart - 4))} l S Q`);

  drawText('Mode:', leftX + 14, topY(infoStart + 9), 8.5, 'F1', COLORS.slate500);
  drawTextRight(slip.mode || 'In-Person', leftX + colW - 14, topY(infoStart + 9), 8.8, 'F2', COLORS.slate900);

  if (slip.consultationFee !== null && slip.consultationFee !== undefined) {
    drawText('Consultation Fee:', leftX + 14, topY(infoStart + 25), 8.5, 'F1', COLORS.slate500);
    drawTextRight(
      `Rs. ${Number(slip.consultationFee).toLocaleString('en-IN')}`,
      leftX + colW - 14,
      topY(infoStart + 25),
      9.2,
      'F4',
      COLORS.emeraldTx
    );
  }

  // Inner Schedule Box
  const schedTop = panelTop + panelH - 54;
  drawBox(leftX + 12, topY(schedTop + 42), colW - 24, 42, COLORS.white, COLORS.teal, 0.9, 7, true);
  drawText('SCHEDULED DATE', leftX + 20, topY(schedTop + 14), 7, 'F1', COLORS.slate500);
  drawText(slip.appointmentDate || 'Scheduled', leftX + 20, topY(schedTop + 29), 9.8, 'F2', COLORS.slate900);

  drawTextRight('TIME SLOT', leftX + colW - 22, topY(schedTop + 14), 7, 'F1', COLORS.slate500);
  const slotPillW = Math.min(92, Math.max(66, estimateTextWidth(slip.timeSlot || 'TBD', 8.8, 'F2') + 16));
  drawBox(leftX + colW - 20 - slotPillW, topY(schedTop + 34), slotPillW, 18, COLORS.tealSoft, COLORS.tealBorder, 0.8, 5);
  drawTextRight(slip.timeSlot || 'TBD', leftX + colW - 28, topY(schedTop + 28), 8.8, 'F2', COLORS.teal);

  // Right Panel: Patient Profile & Visit Reason
  drawBox(rightX, panelBottomY, colW, panelH, COLORS.slate50, COLORS.slate200, 1, 10);
  drawText('PATIENT PROFILE & VISIT DETAILS', rightX + 14, topY(panelTop + 18), 7.8, 'F2', COLORS.slate500);
  ops.push(`q ${rgb(COLORS.slate200)} RG 0.8 w ${fmt(rightX + 14)} ${fmt(topY(panelTop + 26))} m ${fmt(rightX + colW - 14)} ${fmt(topY(panelTop + 26))} l S Q`);

  const formattedGender = slip.gender
    ? `${String(slip.gender).charAt(0).toUpperCase()}${String(slip.gender).slice(1).toLowerCase()}`
    : 'Not specified';
  const ageGenderText =
    slip.patientAge !== null && slip.patientAge !== undefined && slip.patientAge !== ''
      ? `${slip.patientAge} Yrs  |  ${formattedGender}`
      : formattedGender;

  const profileRows = [
    { label: 'Patient Name:', value: slip.patientName || 'Patient' },
    ...(slip.patientMRN ? [{ label: 'Patient MRN:', value: slip.patientMRN }] : []),
    { label: 'Age / Gender:', value: ageGenderText },
    { label: 'Contact:', value: slip.patientPhone || 'On file' },
    { label: 'Email:', value: slip.patientEmail || 'On file' },
  ];

  let pY = panelTop + 44;
  profileRows.forEach((row) => {
    drawText(row.label, rightX + 14, topY(pY), 8.5, 'F1', COLORS.slate500);
    const valText = wrapText(row.value, colW - 96, 8.5, 'F2', 1)[0];
    drawTextRight(valText, rightX + colW - 14, topY(pY), 8.5, 'F2', COLORS.slate900);
    pY += 18;
  });

  // Reason for visit (wrapped up to 3 lines)
  ops.push(`q ${rgb(COLORS.slate200)} RG 0.7 w [2 2] 0 d ${fmt(rightX + 14)} ${fmt(topY(pY - 5))} m ${fmt(rightX + colW - 14)} ${fmt(topY(pY - 5))} l S Q`);
  drawText('Reason for Visit:', rightX + 14, topY(pY + 8), 8.2, 'F2', COLORS.slate500);
  const reasonLines = wrapText(slip.reasonForVisit, colW - 28, 8.3, 'F1', 3);
  let rY = pY + 21;
  reasonLines.forEach((line) => {
    drawText(line, rightX + 14, topY(rY), 8.3, 'F1', COLORS.slate900);
    rY += 11.5;
  });

  // 4. Fast-Track Check-In & Venue Banner
  const checkinTop = 394;
  const checkinH = 86;
  drawBox(innerX, topY(checkinTop + checkinH), innerW, checkinH, COLORS.tealSoft, COLORS.tealMint, 1, 10);

  const qrSize = 62;
  drawQrMatrix(ops, innerX + 14, topY(checkinTop + 12 + qrSize), qrSize, slip.tokenRef);

  const infoX = innerX + 90;
  const infoMaxW = innerW - 104;
  drawText('Fast-Track Reception Check-In', infoX, topY(checkinTop + 22), 10.5, 'F2', COLORS.slate900);
  const checkinDesc = wrapText(
    'Present this consultation slip or token reference at the outpatient reception kiosk for priority check-in, queue routing, and vitals triage.',
    infoMaxW,
    8.5,
    'F1',
    2
  );
  checkinDesc.forEach((line, idx) => {
    drawText(line, infoX, topY(checkinTop + 36 + idx * 11), 8.5, 'F1', COLORS.slate600);
  });

  // Venue Pill
  const venueLabel = `Venue: ${slip.venue || 'Outpatient Pavilion'}`;
  const venueText = wrapText(venueLabel, infoMaxW - 20, 8.5, 'F2', 1)[0];
  const venuePillW = Math.min(infoMaxW, Math.max(150, estimateTextWidth(venueText, 8.5, 'F2') + 20));
  drawBox(infoX, topY(checkinTop + 76), venuePillW, 18, COLORS.white, COLORS.tealBorder, 0.9, 5);
  drawText(venueText, infoX + 10, topY(checkinTop + 70), 8.5, 'F2', COLORS.tealDark);

  // 5. Important Patient Guidelines
  const guideTop = 496;
  const guideH = 84;
  drawBox(innerX, topY(guideTop + guideH), innerW, guideH, COLORS.slate50, COLORS.slate200, 1, 9);
  drawText('IMPORTANT PATIENT GUIDELINES', innerX + 14, topY(guideTop + 18), 8, 'F2', COLORS.slate600);

  const guidelines = [
    '- Please arrive 15 minutes before your scheduled slot.',
    '- Carry previous medical records, prescriptions, and valid ID.',
    '- Free parking available at Outpatient North Pavilion.',
    '- For rescheduling or queries, contact desk 2 hours in advance.',
  ];
  const halfW = (innerW - 34) / 2;
  guidelines.forEach((item, idx) => {
    const gCol = idx % 2;
    const gRow = Math.floor(idx / 2);
    const gx = innerX + 14 + gCol * (halfW + 10);
    const gy = guideTop + 36 + gRow * 24;
    const gLines = wrapText(item, halfW, 8.2, 'F1', 2);
    gLines.forEach((line, lIdx) => {
      drawText(line, gx, topY(gy + lIdx * 10), 8.2, 'F1', COLORS.slate600);
    });
  });

  // 6. Official Slip Stamp & Verification Bar
  const stampTop = 598;
  const stampH = 56;
  drawBox(innerX, topY(stampTop + stampH), innerW, stampH, COLORS.white, COLORS.slate200, 1, 9);
  drawText('ELECTRONIC HEALTH RECORD (EHR) VERIFICATION', innerX + 14, topY(stampTop + 17), 7.5, 'F4', COLORS.teal);
  drawText(
    `Appointment ID: ${slip.appointmentId}   |   Status: ${statusStr}   |   Mode: ${slip.mode}`,
    innerX + 14,
    topY(stampTop + 32),
    8.6,
    'F2',
    COLORS.slate900
  );
  drawText(
    'This computer-generated appointment slip is valid for hospital entry and OPD registration.',
    innerX + 14,
    topY(stampTop + 45),
    7.8,
    'F1',
    COLORS.slate500
  );

  // Decorative barcode on right side of verification card
  const barBaseX = innerRight - 96;
  const barBaseY = topY(stampTop + 44);
  const barPattern = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2];
  let bx = barBaseX;
  ops.push(`q ${rgb(COLORS.slate900)} rg`);
  barPattern.forEach((w, idx) => {
    if (idx % 2 === 0) {
      ops.push(`${fmt(bx)} ${fmt(barBaseY)} ${fmt(w * 1.4)} 28 re f`);
    }
    bx += w * 2.1;
  });
  ops.push('Q');

  // 7. Footer
  ops.push(`q ${rgb(COLORS.slate200)} RG 1 w ${fmt(innerX)} ${fmt(topY(726))} m ${fmt(innerRight)} ${fmt(topY(726))} l S Q`);
  drawText(
    'LUNAR HOSPITALS  |  24/7 Outpatient Desk: +91 (0) 80 4920 8800  |  Emergency: 1066',
    innerX,
    topY(744),
    8,
    'F1',
    COLORS.slate500
  );
  drawTextRight(`PASS REF: ${slip.tokenRef}  |  OFFICIAL SLIP`, innerRight, topY(744), 7.8, 'F3', COLORS.slate500);
  drawText('PEOPLE  |  SCIENCE  |  A HEALTHIER TOMORROW', innerX, topY(758), 7.2, 'F4', COLORS.teal);

  return ops.join('\n');
};

/**
 * Builds raw PDF 1.4 bytes as a Uint8Array.
 */
export const generateConsultationPassPdfBytes = (data) => {
  const contentStream = buildPageContentStream(data);

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fmt(PAGE_WIDTH)} ${fmt(PAGE_HEIGHT)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> >> /Contents 8 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n',
    '7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    `8 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  // Header (%PDF-1.4 + 4 high-bit binary bytes per PDF spec)
  const headerBytes = [
    0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, // %PDF-1.4\n
    0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,                   // %....\n
  ];

  const chunks = [new Uint8Array(headerBytes)];
  let byteOffset = headerBytes.length;
  const offsets = [0]; // Object 0 is free

  const encodeAscii = (str) => {
    const arr = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i += 1) {
      arr[i] = str.charCodeAt(i) & 0x7f;
    }
    return arr;
  };

  objects.forEach((objStr) => {
    offsets.push(byteOffset);
    const bytes = encodeAscii(objStr);
    chunks.push(bytes);
    byteOffset += bytes.length;
  });

  const xrefOffset = byteOffset;
  const xrefLines = [
    `xref\n0 ${objects.length + 1}\n`,
    '0000000000 65535 f \n',
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n \n`),
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`,
    `startxref\n${xrefOffset}\n%%EOF\n`,
  ];

  const tailBytes = encodeAscii(xrefLines.join(''));
  chunks.push(tailBytes);

  const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
  const output = new Uint8Array(totalLength);
  let pos = 0;
  chunks.forEach((chunk) => {
    output.set(chunk, pos);
    pos += chunk.length;
  });

  return output;
};

export const generateConsultationPassPdfBlob = (data) => {
  const bytes = generateConsultationPassPdfBytes(data);
  return new Blob([bytes], { type: 'application/pdf' });
};

export const downloadConsultationPassPdf = (data) => {
  const slip = data && data.tokenRef ? data : buildAppointmentSlipData({ appointment: data || {} });
  const blob = generateConsultationPassPdfBlob(slip);
  const url = URL.createObjectURL(blob);
  const safeRef = String(slip.tokenRef || 'AN-2026').replace(/[^a-zA-Z0-9_-]/g, '_');

  const a = document.createElement('a');
  a.href = url;
  a.download = `Lunar_Appointment_Slip_${safeRef}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
};
