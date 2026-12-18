import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePatient } from '../context/PatientContext';
import { CheckCircle2, Clock, Download, X, ArrowRight, CreditCard, Home } from 'lucide-react';
import ModalPortal from '../../../components/common/ModalPortal';

const PRIMARY = '#0D9488';
const PRIMARY_DARK = '#0F766E';
const ff = "'Plus Jakarta Sans', system-ui, sans-serif";


const Payments = () => {
  const { invoices = [], payInvoice, setActiveTab, patient } = usePatient();
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [cardholderName, setCardholderName] = useState(() => patient?.fullName || '');
  const [cardNumber, setCardNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [cvv, setCvv] = useState('');
  const [upiId, setUpiId] = useState(() => patient?.email ? `${patient.email.split('@')[0]}@okaxis` : '');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [touched, setTouched] = useState({});

  // Filter invoices (BUG_048: Cancelled appointment invoices must be excluded from pending and total billed)
  const pendingInvoices = (invoices || []).filter((i) => i.status === 'Pending');
  const paidInvoices = (invoices || []).filter((i) => i.status === 'Paid');
  const cancelledInvoices = (invoices || []).filter((i) => i.status === 'Cancelled' || i.status === 'Void');
  const billableInvoices = (invoices || []).filter((i) => {
    const status = String(i.status || '').toLowerCase();
    return status !== 'cancelled' && status !== 'canceled' && status !== 'void';
  });

  // BUG_051: Card and UPI Form Validations
  const cleanCardNumber = cardNumber.replace(/\s/g, '');
  const cardholderNameError = (() => {
    if (!touched.cardholderName && !cardholderName) return '';
    const trimmed = cardholderName.trim();
    if (!trimmed) return 'Cardholder name is required.';
    if (trimmed.length < 3) return 'Name must be at least 3 characters.';
    if (!/^[a-zA-Z\s.-]+$/.test(trimmed)) return 'Name must contain letters only.';
    return '';
  })();

  const cardNumberError = (() => {
    if (!touched.cardNumber && !cardNumber) return '';
    if (!cleanCardNumber) return 'Card number is required.';
    if (!/^\d+$/.test(cleanCardNumber)) return 'Card number must contain digits only.';
    if (cleanCardNumber.length !== 16) return 'Card number must be 16 digits.';
    return '';
  })();

  const expiryDateError = (() => {
    if (!touched.expiryDate && !expiryDate) return '';
    const trimmed = expiryDate.trim();
    if (!trimmed) return 'Expiry date is required.';
    const match = trimmed.match(/^(0[1-9]|1[0-2])\/?(\d{2})$/);
    if (!match) return 'Format must be MM/YY (e.g. 08/28).';
    const expMonth = parseInt(match[1], 10);
    const expYear = parseInt('20' + match[2], 10);
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (expYear < currentYear || (expYear === currentYear && expMonth < currentMonth)) {
      return 'Card has expired.';
    }
    return '';
  })();

  const cvvError = (() => {
    if (!touched.cvv && !cvv) return '';
    const trimmed = cvv.trim();
    if (!trimmed) return 'CVV is required.';
    if (!/^\d{3,4}$/.test(trimmed)) return 'CVV must be 3 or 4 digits.';
    return '';
  })();

  const upiError = (() => {
    if (!touched.upiId && !upiId) return '';
    const trimmed = upiId.trim();
    if (!trimmed) return 'UPI ID is required.';
    if (!/^[\w.-]+@[\w.-]+$/.test(trimmed)) return 'Invalid UPI ID format (e.g. username@bank).';
    return '';
  })();

  const isCardValid = Boolean(
    cardholderName.trim() &&
    cleanCardNumber.length === 16 &&
    !cardholderNameError &&
    !cardNumberError &&
    !expiryDateError &&
    !cvvError &&
    expiryDate.trim() &&
    cvv.trim()
  );

  const isUpiValid = Boolean(upiId.trim() && !upiError);
  const isFormValid = paymentMethod === 'card' ? isCardValid : paymentMethod === 'upi' ? isUpiValid : true;

  const handleCardNumberChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
    const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
    setCardNumber(formatted);
  };

  const handleExpiryChange = (e) => {
    let raw = e.target.value.replace(/\D/g, '').slice(0, 4);
    if (raw.length >= 3) {
      raw = `${raw.slice(0, 2)}/${raw.slice(2)}`;
    }
    setExpiryDate(raw);
  };

  const handleCvvChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 4);
    setCvv(raw);
  };

  const handleProcessPayment = (e) => {
    e.preventDefault();
    if (!selectedInvoice || !isFormValid) return;
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      const methodLabel =
        paymentMethod === 'card'
          ? `Credit Card (**** ${cleanCardNumber.slice(-4) || '8832'})`
          : paymentMethod === 'upi'
            ? `UPI (${upiId || (patient?.email || 'patient@upi')})`
            : 'Insurance Direct Claim';
      payInvoice(selectedInvoice.id, methodLabel);
      setPaymentComplete(true);
    }, 800);
  };

  const handleCloseModal = () => {
    setSelectedInvoice(null);
    setPaymentComplete(false);
    setCardNumber('');
    setExpiryDate('');
    setCvv('');
    setTouched({});
  };

  return (
    <div className="space-y-8" style={{ fontFamily: ff }}>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[9px] font-mono tracking-[0.2em] font-bold uppercase" style={{ color: PRIMARY }}>
              LUNAR HOSPITALS — PATIENT PORTAL
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight" style={{ color: '#0F172A' }}>
            BILLING & PAYMENTS HUB
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Pay outstanding hospital invoices securely or review tax receipts and insurance claims.
          </p>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-teal-700 hover:border-teal-300 hover:bg-teal-50/50 text-xs font-bold font-mono uppercase tracking-wider transition-all shadow-2xs cursor-pointer"
          >
            <Home className="w-3.5 h-3.5 text-teal-600" />
            <span>Home</span>
          </button>
        </div>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[9px] sm:text-[9.5px] font-mono font-bold uppercase tracking-wide text-slate-500">Total Billed</span>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 truncate">
            ₹{billableInvoices.reduce((a, i) => a + (Number(i.amount) || 0), 0).toFixed(2)}
          </h3>
        </div>
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[9px] sm:text-[9.5px] font-mono font-bold uppercase tracking-wide text-slate-500">Amount Due</span>
          <h3 className="text-xl sm:text-2xl font-black mt-1 truncate" style={{ color: pendingInvoices.length > 0 ? '#E11D48' : PRIMARY }}>
            ₹{pendingInvoices.reduce((a, i) => a + i.amount, 0).toFixed(2)}
          </h3>
        </div>
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs col-span-2 sm:col-span-1">
          <span className="text-[9px] sm:text-[9.5px] font-mono font-bold uppercase tracking-wide text-slate-500">Total Paid</span>
          <h3 className="text-xl sm:text-2xl font-black mt-1 truncate" style={{ color: '#059669' }}>
            ₹{paidInvoices.reduce((a, i) => a + i.amount, 0).toFixed(2)}
          </h3>
        </div>
      </div>

      {/* Pending Invoices */}
      <div>
        <h3
          className="text-[11px] font-mono font-extrabold uppercase tracking-[0.18em] mb-4 flex items-center gap-2"
          style={{ color: '#0F172A' }}
        >
          <Clock className="w-4 h-4 text-amber-500" />
          PENDING INVOICES ({pendingInvoices.length})
        </h3>

        {pendingInvoices.length === 0 ? (
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 text-center">
            <CheckCircle2 className="w-8 h-8 mx-auto mb-2" style={{ color: PRIMARY }} />
            <p className="font-bold text-slate-700 text-sm">All clear! No pending hospital bills.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingInvoices.map((inv) => (
              <div
                key={inv.id}
                className="bg-white p-4 sm:p-6 rounded-2xl border shadow-xs flex flex-col justify-between space-y-4"
                style={{ borderColor: 'rgba(217,119,6,0.3)' }}
              >
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span
                      className="text-[9.5px] font-mono font-bold px-2.5 py-0.5 rounded-md"
                      style={{ color: '#D97706', background: '#D9770612' }}
                    >
                      {inv.id}
                    </span>
                    <span className="text-xs font-black text-rose-600">Due: {inv.dueDate}</span>
                  </div>

                  <h4 className="font-extrabold text-sm sm:text-base text-slate-900">{inv.service}</h4>
                  <p className="text-xs font-semibold mt-0.5" style={{ color: PRIMARY }}>{inv.doctor}</p>

                  <div className="my-3 py-2.5 border-y border-slate-100 space-y-1.5 text-[11px] text-slate-600">
                    {inv.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between gap-2">
                        <span className="truncate">{item.description}</span>
                        <span className="font-mono font-semibold shrink-0">₹{item.cost.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-0 pt-2 border-t sm:border-t-0 border-slate-100">
                  <div>
                    <span className="text-[9.5px] text-slate-400 uppercase font-mono font-bold block">Total Payable</span>
                    <span className="text-lg sm:text-xl font-black text-slate-900">₹{inv.amount.toFixed(2)}</span>
                  </div>
                  <button
                    onClick={() => { setSelectedInvoice(inv); setPaymentComplete(false); }}
                    className="w-full sm:w-auto justify-center text-white font-mono font-bold px-4 py-2.5 rounded-full text-[10.5px] uppercase tracking-[0.12em] flex items-center gap-1.5 transition-colors cursor-pointer group"
                    style={{ background: PRIMARY }}
                    onMouseEnter={e => e.currentTarget.style.background = PRIMARY_DARK}
                    onMouseLeave={e => e.currentTarget.style.background = PRIMARY}
                  >
                    PAY NOW <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Cancelled / Void Invoices (BUG_048) */}
      {cancelledInvoices.length > 0 && (
        <div>
          <h3
            className="text-[11px] font-mono font-extrabold uppercase tracking-[0.18em] mb-4 flex items-center gap-2"
            style={{ color: '#64748B' }}
          >
            <X className="w-4 h-4 text-slate-400" />
            CANCELLED & VOID INVOICES ({cancelledInvoices.length})
          </h3>

          <div className="space-y-3">
            {cancelledInvoices.map((inv) => (
              <div
                key={inv.id}
                className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 opacity-75"
              >
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-10 h-10 rounded-xl bg-slate-200/70 flex items-center justify-center shrink-0">
                    <X className="w-5 h-5 text-slate-500" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm text-slate-700 truncate line-through">{inv.service}</h4>
                    <p className="text-[11px] text-slate-500 font-mono truncate">{inv.id} • Cancelled Appointment</p>
                    <span className="inline-block mt-1 text-[9.5px] font-mono font-bold px-2 py-0.5 rounded-md text-slate-600 bg-slate-200">
                      BILL VOIDED — NO PAYMENT REQUIRED
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-0 border-slate-200">
                  <span className="text-base sm:text-lg font-black text-slate-400 line-through">₹{inv.amount.toFixed(2)}</span>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 px-3 py-1.5 rounded-lg border border-slate-200 bg-white">
                    Cancelled
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Paid History */}
      <div>
        <h3
          className="text-[11px] font-mono font-extrabold uppercase tracking-[0.18em] mb-4 flex items-center gap-2"
          style={{ color: '#0F172A' }}
        >
          <CheckCircle2 className="w-4 h-4" style={{ color: PRIMARY }} />
          PAYMENT HISTORY ({paidInvoices.length})
        </h3>

        {paidInvoices.length === 0 ? (
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 text-center">
            <p className="text-xs text-slate-400 font-semibold">No paid transaction history yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {paidInvoices.map((inv) => (
              <div
                key={inv.id}
                className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
              >
                <div className="flex items-center gap-3 sm:gap-4">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: `${PRIMARY}12` }}
                  >
                    <CheckCircle2 className="w-5 h-5" style={{ color: PRIMARY }} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm text-slate-900 truncate">{inv.service}</h4>
                    <p className="text-[11px] text-slate-500 font-mono truncate">{inv.id} • Paid on {inv.paidDate}</p>
                    <p className="text-[10.5px] font-semibold mt-0.5" style={{ color: PRIMARY }}>{inv.method}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-0 border-slate-100">
                  <span className="text-base sm:text-lg font-black text-slate-900">₹{inv.amount.toFixed(2)}</span>
                  <button
                    onClick={() => alert(`Downloading receipt for ${inv.id}...`)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                    title="Download Receipt"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payment Modal */}
      {selectedInvoice && (
        <ModalPortal>
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-md w-full p-4 sm:p-6 shadow-2xl border border-slate-200/80 space-y-4 sm:space-y-5 max-h-[90vh] overflow-y-auto">
              {!paymentComplete ? (
                <>
                  <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                    <h3 className="font-extrabold uppercase tracking-tight text-slate-900 text-sm sm:text-base">PAY INVOICE</h3>
                    <button onClick={handleCloseModal} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Invoice Summary */}
                  <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1.5 text-xs sm:text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500 text-xs font-mono">Invoice</span>
                      <span className="font-bold text-slate-900 text-xs font-mono">{selectedInvoice.id}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 text-xs">Service</span>
                      <span className="font-bold text-slate-900 text-xs truncate max-w-[200px] text-right">{selectedInvoice.service}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 text-xs">Doctor</span>
                      <span className="font-bold text-slate-900 text-xs truncate max-w-[200px] text-right">{selectedInvoice.doctor}</span>
                    </div>
                    {selectedInvoice.items && selectedInvoice.items.length > 0 && (
                      <div className="my-2 pt-2 border-t border-slate-200 space-y-1 text-xs">
                        {selectedInvoice.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-slate-600">
                            <span className="truncate">{item.description}</span>
                            <span className="font-mono font-semibold shrink-0">₹{item.cost.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-slate-200">
                      <span className="font-bold text-slate-700 text-xs sm:text-sm">Amount Due</span>
                      <span className="text-lg sm:text-xl font-black text-slate-900">₹{selectedInvoice.amount.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Payment Method */}
                  <div>
                    <label className="block text-[10px] sm:text-[10.5px] font-mono font-bold uppercase tracking-[0.15em] text-slate-700 mb-2">
                      Payment Method
                    </label>
                    <div className="flex gap-1.5 sm:gap-2">
                      {[
                        { id: 'card', label: 'CARD' },
                        { id: 'upi', label: 'UPI' },
                        { id: 'insurance', label: 'INSURANCE' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPaymentMethod(m.id)}
                          className="flex-1 py-2 text-[10px] font-mono font-bold rounded-lg uppercase tracking-wide transition-all cursor-pointer border"
                          style={
                            paymentMethod === m.id
                              ? { background: PRIMARY, color: 'white', borderColor: PRIMARY }
                              : { background: 'white', color: '#64748b', borderColor: '#e2e8f0' }
                          }
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleProcessPayment} className="space-y-4">
                    {/* BUG_051: Full Card Form with validation */}
                    {paymentMethod === 'card' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[10px] sm:text-[10.5px] font-mono font-bold uppercase tracking-[0.15em] text-slate-700 mb-1.5">
                            Cardholder Name <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={cardholderName}
                            onChange={(e) => {
                              setCardholderName(e.target.value);
                              setTouched((t) => ({ ...t, cardholderName: true }));
                            }}
                            onBlur={() => setTouched((t) => ({ ...t, cardholderName: true }))}
                            className="w-full px-3.5 py-2 sm:py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-teal-600"
                            placeholder="Name as printed on card"
                          />
                          {cardholderNameError && (
                            <p className="text-[11px] text-rose-500 mt-1 font-semibold">{cardholderNameError}</p>
                          )}
                        </div>

                        <div>
                          <label className="block text-[10px] sm:text-[10.5px] font-mono font-bold uppercase tracking-[0.15em] text-slate-700 mb-1.5">
                            Card Number <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={cardNumber}
                            onChange={handleCardNumberChange}
                            onBlur={() => setTouched((t) => ({ ...t, cardNumber: true }))}
                            maxLength={19}
                            className="w-full px-3.5 py-2 sm:py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs sm:text-sm font-mono focus:outline-none focus:ring-1 focus:ring-teal-600"
                            placeholder="1234 5678 9012 3456"
                          />
                          {cardNumberError && (
                            <p className="text-[11px] text-rose-500 mt-1 font-semibold">{cardNumberError}</p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] sm:text-[10.5px] font-mono font-bold uppercase tracking-[0.15em] text-slate-700 mb-1.5">
                              Expiry Date <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={expiryDate}
                              onChange={handleExpiryChange}
                              onBlur={() => setTouched((t) => ({ ...t, expiryDate: true }))}
                              maxLength={5}
                              className="w-full px-3.5 py-2 sm:py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs sm:text-sm font-mono focus:outline-none focus:ring-1 focus:ring-teal-600"
                              placeholder="MM/YY"
                            />
                            {expiryDateError && (
                              <p className="text-[11px] text-rose-500 mt-1 font-semibold">{expiryDateError}</p>
                            )}
                          </div>

                          <div>
                            <label className="block text-[10px] sm:text-[10.5px] font-mono font-bold uppercase tracking-[0.15em] text-slate-700 mb-1.5">
                              CVV / CVC <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="password"
                              value={cvv}
                              onChange={handleCvvChange}
                              onBlur={() => setTouched((t) => ({ ...t, cvv: true }))}
                              maxLength={4}
                              className="w-full px-3.5 py-2 sm:py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs sm:text-sm font-mono focus:outline-none focus:ring-1 focus:ring-teal-600"
                              placeholder="•••"
                            />
                            {cvvError && (
                              <p className="text-[11px] text-rose-500 mt-1 font-semibold">{cvvError}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* BUG_051: UPI form with validation */}
                    {paymentMethod === 'upi' && (
                      <div>
                        <label className="block text-[10px] sm:text-[10.5px] font-mono font-bold uppercase tracking-[0.15em] text-slate-700 mb-1.5">
                          UPI ID <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => {
                            setUpiId(e.target.value);
                            setTouched((t) => ({ ...t, upiId: true }));
                          }}
                          onBlur={() => setTouched((t) => ({ ...t, upiId: true }))}
                          className="w-full px-3.5 py-2 sm:py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs sm:text-sm font-mono focus:outline-none focus:ring-1 focus:ring-teal-600"
                          placeholder="username@okhdfcbank"
                        />
                        {upiError && (
                          <p className="text-[11px] text-rose-500 mt-1 font-semibold">{upiError}</p>
                        )}
                      </div>
                    )}

                    {paymentMethod === 'insurance' && (
                      <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700">
                        <p className="font-bold">Aethel Global Health Insurance</p>
                        <p className="text-xs text-slate-500 mt-0.5">Policy: AGH-992014-X • Coverage: 80% OPD</p>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isProcessing || !isFormValid}
                      className="w-full text-white font-mono font-bold py-3 sm:py-3.5 px-6 rounded-full text-[10px] sm:text-[10.5px] uppercase tracking-[0.12em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      style={{ background: isFormValid ? PRIMARY : '#94A3B8' }}
                      onMouseEnter={e => { if (!isProcessing && isFormValid) e.currentTarget.style.background = PRIMARY_DARK; }}
                      onMouseLeave={e => { if (isFormValid) e.currentTarget.style.background = PRIMARY; }}
                    >
                      {isProcessing ? (
                        <><span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" /> PROCESSING...</>
                      ) : (
                        <>PAY ₹{selectedInvoice.amount.toFixed(2)} NOW <CreditCard className="w-4 h-4" /></>
                      )}
                    </button>
                  </form>
                </>
              ) : (
                <div className="text-center space-y-4 py-4">
                  <div
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center mx-auto"
                    style={{ background: `${PRIMARY}15` }}
                  >
                    <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10" style={{ color: PRIMARY }} />
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight" style={{ color: '#0F172A' }}>
                      PAYMENT SUCCESSFUL
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      ₹{selectedInvoice.amount.toFixed(2)} paid for {selectedInvoice.service}
                    </p>
                  </div>
                  <button
                    onClick={handleCloseModal}
                    className="w-full sm:w-auto text-white font-mono font-bold py-2.5 sm:py-3 px-6 rounded-full text-[10.5px] uppercase tracking-[0.12em] cursor-pointer"
                    style={{ background: PRIMARY }}
                    onMouseEnter={e => e.currentTarget.style.background = PRIMARY_DARK}
                    onMouseLeave={e => e.currentTarget.style.background = PRIMARY}
                  >
                    DONE
                  </button>
                </div>
              )}
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default Payments;
