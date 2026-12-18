import React from 'react';
import { LifeBuoy, Mail, PhoneCall } from 'lucide-react';
import { PageHeader, Card } from '../components/PharmacyUI';
import { HOSPITAL_INFO } from '../../../constants/hospital';

const FAQS = [
  { q: 'How do I dispense a prescription?', a: 'Open Prescriptions, find the prescription, and click the dispense icon — or go to Dispensing and select it there. Follow the 4-step workflow to verify the patient, review the prescription, confirm batch and quantity, then confirm dispensing.' },
  { q: 'How do I adjust stock for a medicine?', a: 'Open Inventory, find the medicine, and click "Adjust Stock". Select a batch, an adjustment type, and quantity. A reason is required for any negative adjustment.' },
  { q: 'How do I raise a purchase order?', a: 'Open Purchase Orders and click "Create Purchase Order" (or "Create PO" from Stock Alerts or a medicine in Inventory). Each line shows current stock, reorder level and what is already on order, and suggests a quantity. The order then goes Pending Approval → Approved → Ordered.' },
  { q: 'How do I receive stock from a supplier?', a: 'When the delivery arrives, open Purchase Orders → Goods Received, pick the order and enter the batch number, expiry date and quantity from each box. The batches are added to Inventory straight away; anything not delivered can be received later.' },
  { q: 'Where can I see medicines expiring soon?', a: 'Expiry Tracking groups all batches by days remaining until expiry, from already-expired to 90+ days out.' },
];

export const Help = () => (
  <div>
    <PageHeader title="Help & Support" subtitle="Guidance for common pharmacy portal workflows." />

    <div className="grid sm:grid-cols-2 gap-4 mb-6">
      <Card className="p-5 flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0"><PhoneCall className="w-5 h-5" /></span>
        <div>
          <div className="text-xs text-slate-400 font-semibold uppercase tracking-wide">Pharmacy Helpline</div>
          <div className="text-sm font-bold text-slate-800 mt-0.5">{HOSPITAL_INFO.helplineNumber}</div>
        </div>
      </Card>
      <Card className="p-5 flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0"><Mail className="w-5 h-5" /></span>
        <div>
          <div className="text-xs text-slate-400 font-semibold uppercase tracking-wide">Support Email</div>
          <div className="text-sm font-bold text-slate-800 mt-0.5">{HOSPITAL_INFO.email}</div>
        </div>
      </Card>
    </div>

    <Card className="p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <LifeBuoy className="w-[18px] h-[18px] text-teal-700" />
        <h3 className="text-sm font-bold text-slate-800">Frequently Asked Questions</h3>
      </div>
      <div className="divide-y divide-slate-100">
        {FAQS.map((f) => (
          <details key={f.q} className="py-3 group">
            <summary className="text-sm font-medium text-slate-700 cursor-pointer list-none flex items-center justify-between">
              {f.q}
              <span className="text-slate-400 group-open:rotate-45 transition-transform text-lg leading-none">+</span>
            </summary>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">{f.a}</p>
          </details>
        ))}
      </div>
    </Card>
  </div>
);
