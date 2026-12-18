import { HOSPITAL_INFO } from '../../../constants/hospital';
import { formatDate } from './date';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STYLE = `
  *{box-sizing:border-box} body{font:12px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a;margin:0;padding:24px}
  h1{font-size:16px;margin:0} .muted{color:#64748b} .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f766e;padding-bottom:10px;margin-bottom:14px}
  .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:4px 24px;margin-bottom:14px} .label{font-size:10px;text-transform:uppercase;letter-spacing:.04em;color:#64748b}
  table{width:100%;border-collapse:collapse;margin-top:6px;font-size:inherit} th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e2e8f0;vertical-align:top} th{font-size:10px;text-transform:uppercase;color:#64748b}
  .right{text-align:right} .total{font-weight:700;font-size:13px} .warn{border:1px solid #f59e0b;background:#fffbeb;padding:6px 8px;border-radius:6px;margin-bottom:12px}
  .foot{margin-top:28px;display:flex;justify-content:space-between;color:#64748b;font-size:11px}
  .label-card{border:1px dashed #94a3b8;border-radius:8px;padding:10px 12px;margin-bottom:10px;page-break-inside:avoid}
  @page{margin:12mm}`;

// Print an HTML fragment through a hidden iframe (no popup window, so blockers don't interfere).
function printHtml(title, body) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${STYLE}</style></head><body>${body}</body></html>`);
  doc.close();
  // Remove the iframe after printing; the fallback timer covers browsers without afterprint.
  const cleanup = () => frame.remove();
  frame.contentWindow.addEventListener('afterprint', cleanup);
  setTimeout(cleanup, 60000);
  frame.contentWindow.focus();
  frame.contentWindow.print();
}

const header = (title, ref) => `
  <div class="head">
    <div><h1>${esc(HOSPITAL_INFO.name)}</h1><div class="muted">Main Pharmacy · ${esc(HOSPITAL_INFO.helplineNumber)}</div></div>
    <div class="right"><div style="font-weight:700">${esc(title)}</div><div class="muted">${esc(ref)}</div></div>
  </div>`;

const patientGrid = (rx, patient) => `
  <div class="grid">
    <div><div class="label">Patient</div>${esc(rx.patientName)} (${esc(rx.patientId)})${patient ? ` · ${esc(patient.age)} y · ${esc(patient.gender)}` : ''}</div>
    <div><div class="label">Date</div>${esc(formatDate(rx.date))}</div>
    <div><div class="label">Doctor</div>${esc(rx.doctorName)} · ${esc(rx.department)}</div>
    <div><div class="label">Diagnosis</div>${esc(rx.diagnosis || '—')}</div>
  </div>
  ${rx.allergyWarning || patient?.allergies?.length ? `<div class="warn"><b>Allergy:</b> ${esc(rx.allergyWarning || patient.allergies.join(', '))}</div>` : ''}`;

export function printPrescription(rx, patient) {
  const rows = rx.medicines.map((m, i) => `
    <tr><td>${i + 1}</td><td><b>${esc(m.name)}</b>${m.instructions ? `<div class="muted">${esc(m.instructions)}</div>` : ''}</td>
    <td>${esc(m.dosage)}</td><td>${esc(m.frequency)}</td><td>${esc(m.duration)}</td><td class="right">${esc(m.quantity)}</td></tr>`).join('');
  printHtml(`Prescription ${rx.id}`, `
    ${header('Prescription', rx.id)}
    ${patientGrid(rx, patient)}
    <table><thead><tr><th>#</th><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th class="right">Qty</th></tr></thead><tbody>${rows}</tbody></table>
    ${rx.notes ? `<p><b>Doctor's notes:</b> ${esc(rx.notes)}</p>` : ''}
    <div class="foot"><span>Status: ${esc(rx.status)}</span><span>Printed ${esc(new Date().toLocaleString('en-IN'))}</span></div>`);
}

// Receipt plus one cut-out label per dispensed medicine (patient, dose, batch, expiry).
export function printDispensingSlip({ rx, patient, lines, pharmacist }) {
  const total = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const rows = lines.map((l) => `
    <tr><td><b>${esc(l.name)}</b></td><td>${esc(l.batch)}</td><td>${esc(formatDate(l.expiry))}</td>
    <td class="right">${esc(l.qty)}</td><td class="right">₹${esc(l.unitPrice)}</td><td class="right">₹${esc((l.qty * l.unitPrice).toLocaleString('en-IN'))}</td></tr>`).join('');
  const labels = lines.map((l) => {
    const m = rx.medicines.find((x) => x.name === l.name) || {};
    return `<div class="label-card"><b>${esc(l.name)}</b> — Qty ${esc(l.qty)}<br>
      ${esc(m.dosage || '')} · ${esc(m.frequency || '')} · ${esc(m.duration || '')}${m.instructions ? `<br>${esc(m.instructions)}` : ''}<br>
      <span class="muted">${esc(rx.patientName)} · Batch ${esc(l.batch)} · Exp ${esc(formatDate(l.expiry))} · ${esc(rx.id)}</span></div>`;
  }).join('');
  printHtml(`Dispensing ${rx.id}`, `
    ${header('Dispensing receipt', rx.id)}
    ${patientGrid(rx, patient)}
    <table><thead><tr><th>Medicine</th><th>Batch</th><th>Expiry</th><th class="right">Qty</th><th class="right">Price</th><th class="right">Amount</th></tr></thead>
    <tbody>${rows}<tr><td colspan="5" class="right total">Total</td><td class="right total">₹${esc(total.toLocaleString('en-IN'))}</td></tr></tbody></table>
    <div class="foot"><span>Dispensed by ${esc(pharmacist)}</span><span>${esc(new Date().toLocaleString('en-IN'))}</span></div>
    <h3 style="margin-top:28px;font-size:13px">Medicine labels</h3>${labels}`);
}
