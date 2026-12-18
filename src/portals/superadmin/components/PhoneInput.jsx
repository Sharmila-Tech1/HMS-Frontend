import React from 'react';

// ponytail: digits-only local state + fixed +91 prefix is enough; no libphonenumber needed for a 10-digit Indian mobile field.
export const PhoneInput = ({ name = 'phone', value, onChange, onBlur, error, placeholder = '98765 43210', bgClassName = 'bg-slate-50' }) => {
  const handleChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
    onChange(digits);
  };

  const handleKeyDown = (e) => {
    if (
      ['Backspace', 'Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(e.key) ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    // Block any non-digit character (allow only 0-9)
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  return (
    <div
      className={`flex items-center w-full border rounded-lg focus-within:ring-2 focus-within:ring-teal-500/20 ${bgClassName} ${
        error ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus-within:border-teal-600'
      }`}
    >
      <span className="pl-3 pr-1.5 py-2 text-xs font-mono font-bold text-slate-700 select-none">+91</span>
      <input
        type="tel"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={10}
        required
        name={name}
        onBlur={onBlur}
        placeholder={placeholder}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className="w-full py-2 pr-3 text-xs bg-transparent text-slate-900 font-medium placeholder:text-slate-400 focus:outline-none font-mono"
      />
    </div>
  );
};
