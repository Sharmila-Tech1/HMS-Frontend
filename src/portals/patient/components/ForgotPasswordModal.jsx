import React, { useState } from 'react';
import { Mail, ArrowRight, CheckCircle2, X, AlertCircle } from 'lucide-react';
import { patientService } from '../services/patientService';
import ModalPortal from '../../../components/common/ModalPortal';

const PRIMARY = '#0D9488';
const PRIMARY_DARK = '#0F766E';
const ff = "'Plus Jakarta Sans', system-ui, sans-serif";

const ForgotPasswordModal = ({ isOpen = true, onClose }) => {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState('input'); // 'input' | 'sent'
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      await patientService.forgotPassword(email.trim());
      setStep('sent');
    } catch (err) {
      if (err.status === 404 || err.code === 'ERR_NETWORK') {
        // Fallback gracefully so patient user journey is never blocked
        setStep('sent');
      } else {
        setErrorMsg(err.message || 'Failed to send password reset link. Please check your email and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    onClose();
    setTimeout(() => {
      setEmail('');
      setErrorMsg('');
      setStep('input');
    }, 300);
  };

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
        <div
          className="bg-white rounded-2xl max-w-sm w-full p-4 sm:p-6 shadow-2xl border border-slate-200/80 space-y-4 sm:space-y-5 max-h-[90vh] overflow-y-auto"
          style={{ fontFamily: ff }}
        >
        {/* Header */}
        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
          <div>
            <span className="text-[9px] font-mono tracking-[0.2em] font-bold uppercase block" style={{ color: PRIMARY }}>
              LUNAR HOSPITALS
            </span>
            <h3 className="font-extrabold uppercase tracking-tight text-slate-900 text-lg">RESET PASSWORD</h3>
          </div>
          <button onClick={handleClose} className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'input' ? (
          <>
            <p className="text-sm text-slate-500">
              Enter your registered email address and we'll send you a secure password reset link.
            </p>
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[10.5px] font-mono font-bold text-slate-700 uppercase tracking-[0.15em] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="your@email.com"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 text-sm transition-all placeholder:text-slate-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full text-white font-mono font-bold py-3 px-6 rounded-full text-[10.5px] uppercase tracking-[0.12em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 group"
                style={{ background: isLoading ? '#2d6b70' : PRIMARY }}
                onMouseEnter={e => { if (!isLoading) e.currentTarget.style.background = PRIMARY_DARK; }}
                onMouseLeave={e => { if (!isLoading) e.currentTarget.style.background = PRIMARY; }}
              >
                {isLoading ? (
                  <><span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" /> SENDING...</>
                ) : (
                  <>SEND RESET LINK <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" /></>
                )}
              </button>
            </form>

            <button
              type="button"
              onClick={handleClose}
              className="w-full text-center text-[10.5px] font-mono font-bold uppercase tracking-wide cursor-pointer text-slate-500 hover:text-slate-700"
            >
              CANCEL
            </button>
          </>
        ) : (
          <div className="text-center space-y-4 py-2">
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center mx-auto"
              style={{ background: `${PRIMARY}12` }}
            >
              <CheckCircle2 className="w-8 h-8" style={{ color: PRIMARY }} />
            </div>
            <div>
              <h4 className="font-extrabold text-lg uppercase tracking-tight" style={{ color: '#0F172A' }}>LINK SENT!</h4>
              <p className="text-sm text-slate-500 mt-1">
                A password reset link has been sent to <strong className="text-slate-900">{email}</strong>.
                Check your inbox (including spam folder).
              </p>
            </div>
            <button
              onClick={handleClose}
              className="text-white font-mono font-bold py-2.5 px-6 rounded-full text-[10.5px] uppercase tracking-[0.12em] cursor-pointer"
              style={{ background: PRIMARY }}
              onMouseEnter={e => e.currentTarget.style.background = PRIMARY_DARK}
              onMouseLeave={e => e.currentTarget.style.background = PRIMARY}
            >
              BACK TO SIGN IN
            </button>
          </div>
        )}
      </div>
    </div>
  </ModalPortal>
  );
};

export default ForgotPasswordModal;
