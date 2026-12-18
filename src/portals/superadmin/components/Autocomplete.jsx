import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';

/**
 * Autocomplete: A normal text input enhanced by a panel of suggested options.
 * Supports live character filtering, keyboard navigation, clear action,
 * and reliable selection from list options.
 */
export const Autocomplete = ({
  value = '',
  onChange,
  options = [],
  getOptionLabel = (opt) => (typeof opt === 'string' ? opt : opt?.label || opt?.name || ''),
  getOptionValue = (opt) => (typeof opt === 'string' ? opt : opt?.value ?? opt?.id ?? opt),
  getOptionSubtitle,
  // Optional custom row: renderOption(option, { isSelected, isHighlighted }). Search still uses label + subtitle.
  renderOption,
  // Server search: onSearch(text) is called as the user types (and with '' after a pick / clear); the parent
  // loads matching options and passes them back in `options`, which are then shown as-is (no local filter).
  onSearch,
  loading = false,
  placeholder = 'Type to search...',
  emptyOptionLabel,
  allowCustomInput = false,
  error,
  required = false,
  disabled = false,
  name,
  id,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const listboxRef = useRef(null);
  const prevValueRef = useRef(value);
  const prevLabelRef = useRef('');

  // Find currently selected option
  const selectedOption = options.find(
    (opt) => Boolean(value) && String(getOptionValue(opt)) === String(value)
  );

  const selectedLabel = selectedOption
    ? getOptionLabel(selectedOption)
    : allowCustomInput && typeof value === 'string'
    ? value
    : '';

  // Synchronize input text when external `value` or resolved option label changes
  useEffect(() => {
    if (prevValueRef.current !== value || prevLabelRef.current !== selectedLabel) {
      prevValueRef.current = value;
      prevLabelRef.current = selectedLabel;
      setInputValue(selectedLabel);
      setSearchQuery(selectedLabel);
    }
  }, [value, selectedLabel]);

  // Initial sync on mount
  useEffect(() => {
    prevLabelRef.current = selectedLabel;
    setInputValue(selectedLabel);
    setSearchQuery(selectedLabel);
  }, []);

  // Filter options based on typed search query
  const isTypingNewQuery = searchQuery.trim() !== '' && searchQuery !== selectedLabel;

  // Show empty option only when browsing all options (not while actively filtering by query)
  const showEmptyOption = Boolean(emptyOptionLabel && !isTypingNewQuery);

  const filteredOptions = options.filter((opt) => {
    if (onSearch || !isTypingNewQuery) return true;
    const q = searchQuery.toLowerCase().trim();

    if (typeof opt === 'string') {
      return opt.toLowerCase().includes(q);
    }

    const label = (getOptionLabel(opt) || '').toLowerCase();
    const subtitle = getOptionSubtitle ? (getOptionSubtitle(opt) || '').toLowerCase() : '';
    const specialty = (opt.specialty || '').toLowerCase();
    const qualification = (opt.qualification || '').toLowerCase();
    const doctorCode = (opt.doctorCode || '').toLowerCase();

    return (
      label.includes(q) ||
      subtitle.includes(q) ||
      specialty.includes(q) ||
      qualification.includes(q) ||
      doctorCode.includes(q)
    );
  });

  // Close panel on outside click & reconcile state
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
        if (allowCustomInput) {
          if (inputValue !== value) {
            onChange(inputValue, null);
          }
        } else {
          // Revert typed text back to selected label if no option was selected
          if (searchQuery !== selectedLabel) onSearch?.('');
          setInputValue(selectedLabel);
          setSearchQuery(selectedLabel);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [allowCustomInput, inputValue, value, selectedLabel, onChange, onSearch, searchQuery]);

  // Scroll highlighted item into view
  useEffect(() => {
    if (isOpen && highlightedIndex >= 0 && listboxRef.current) {
      const items = listboxRef.current.querySelectorAll('[data-autocomplete-item="true"]');
      if (items[highlightedIndex]) {
        items[highlightedIndex].scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex, isOpen]);

  const handleSelect = (opt) => {
    const optValue = getOptionValue(opt);
    const optLabel = getOptionLabel(opt);
    onChange(optValue, opt);
    setInputValue(optLabel);
    setSearchQuery(optLabel);
    setIsOpen(false);
    setHighlightedIndex(-1);
    onSearch?.('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange('', null);
    setInputValue('');
    setSearchQuery('');
    setHighlightedIndex(-1);
    setIsOpen(true);
    onSearch?.('');
    inputRef.current?.focus();
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setInputValue(val);
    setSearchQuery(val);
    setIsOpen(true);
    setHighlightedIndex(0);
    onSearch?.(val);

    if (allowCustomInput) {
      onChange(val, null);
    } else if (val === '') {
      onChange('', null);
    }
  };

  const handleKeyDown = (e) => {
    const total = filteredOptions.length + (showEmptyOption ? 1 : 0);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(0);
      } else if (total > 0) {
        setHighlightedIndex((prev) => (prev + 1) % total);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (isOpen && total > 0) {
        setHighlightedIndex((prev) => (prev - 1 + total) % total);
      }
    } else if (e.key === 'Enter') {
      if (isOpen) {
        e.preventDefault();
        if (showEmptyOption && highlightedIndex === 0) {
          // Selected empty option
          onChange('', null);
          setInputValue('');
          setSearchQuery('');
          setIsOpen(false);
        } else {
          const targetIndex = showEmptyOption ? highlightedIndex - 1 : highlightedIndex;
          if (targetIndex >= 0 && targetIndex < filteredOptions.length) {
            handleSelect(filteredOptions[targetIndex]);
          } else if (allowCustomInput) {
            setIsOpen(false);
          }
        }
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    } else if (e.key === 'Tab') {
      setIsOpen(false);
      if (!allowCustomInput) {
        setInputValue(selectedLabel);
        setSearchQuery(selectedLabel);
      }
    }
  };

  return (
    <div
      ref={wrapperRef}
      className={`relative ${isOpen ? 'z-30' : 'z-10'} ${className}`}
    >
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          id={id}
          name={name}
          required={required}
          disabled={disabled}
          autoComplete="off"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          placeholder={placeholder}
          value={inputValue}
          onChange={handleInputChange}
          onFocus={(e) => {
            setIsOpen(true);
            if (e.target.value) {
              e.target.select();
            }
          }}
          onClick={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          className={`w-full px-3 py-2 pr-14 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 font-medium transition-colors ${
            error
              ? 'border-rose-400 bg-rose-50/20 focus:ring-rose-500/20'
              : isOpen
              ? 'border-teal-600 ring-2 ring-teal-500/20 bg-white'
              : 'border-slate-200 focus:border-teal-600 focus:ring-teal-500/20 hover:border-slate-300'
          }`}
        />

        {/* Action icons inside input on right */}
        <div className="absolute right-2 flex items-center gap-1 text-slate-400">
          {(Boolean(inputValue) || Boolean(value)) && (
            <button
              type="button"
              tabIndex={-1}
              onClick={handleClear}
              aria-label="Clear selection"
              className="p-1 hover:text-slate-600 hover:bg-slate-200/60 rounded transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={() => {
              setIsOpen((prev) => !prev);
              inputRef.current?.focus();
            }}
            aria-label="Toggle options"
            className="p-1 hover:text-teal-600 transition-colors"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                isOpen ? 'rotate-180 text-teal-600' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Suggested Options Panel */}
      {isOpen && (
        <div
          ref={listboxRef}
          role="listbox"
          onMouseDown={(e) => e.preventDefault()}
          // custom rows (e.g. doctor cards) get at least 20rem, opening leftwards, so a narrow field doesn't squash them
          className={`absolute ${renderOption ? 'right-0 min-w-full w-80 max-w-[90vw]' : 'left-0 right-0'} top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl shadow-slate-900/10 z-50 max-h-64 overflow-y-auto p-1 space-y-0.5`}
        >
          {showEmptyOption && (
            <div
              data-autocomplete-item="true"
              role="option"
              aria-selected={!value}
              onClick={() => {
                onChange('', null);
                setInputValue('');
                setSearchQuery('');
                setIsOpen(false);
                setHighlightedIndex(-1);
              }}
              onMouseEnter={() => setHighlightedIndex(0)}
              className={`px-3 py-2 text-xs cursor-pointer border-b border-slate-100 italic transition-colors ${
                highlightedIndex === 0 ? 'bg-teal-50/80 text-teal-900' : ''
              } ${!value ? 'bg-teal-50/40 text-teal-800 font-semibold' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              {emptyOptionLabel}
            </div>
          )}

          {filteredOptions.length === 0 && !showEmptyOption ? (
            <div className="px-3 py-2.5 text-xs text-slate-400 italic text-center">
              {loading ? 'Searching...' : 'No matching options'}
            </div>
          ) : (
            filteredOptions.map((opt, idx) => {
              const optVal = getOptionValue(opt);
              const optLabel = getOptionLabel(opt);
              const subtitle = getOptionSubtitle ? getOptionSubtitle(opt) : null;
              const isSelected = Boolean(value) && String(optVal) === String(value);
              const itemIndex = showEmptyOption ? idx + 1 : idx;
              const isHighlighted = highlightedIndex === itemIndex;

              return (
                <div
                  key={String(optVal || optLabel || idx)}
                  data-autocomplete-item="true"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(opt)}
                  onMouseEnter={() => setHighlightedIndex(itemIndex)}
                  className={`px-3 py-2 text-xs cursor-pointer flex items-center justify-between rounded-lg transition-colors ${
                    isHighlighted
                      ? 'bg-teal-50 text-teal-900'
                      : isSelected
                      ? 'bg-teal-50/50 text-teal-900 font-medium'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {renderOption ? (
                    <div className="min-w-0 flex-1 pr-2">{renderOption(opt, { isSelected, isHighlighted })}</div>
                  ) : (
                    <div className="flex flex-col min-w-0 pr-2">
                      <span className={`truncate ${isSelected ? 'font-semibold text-teal-900' : ''}`}>
                        {optLabel}
                      </span>
                      {subtitle && (
                        <span className="text-[11px] text-slate-500 font-normal truncate mt-0.5">
                          {subtitle}
                        </span>
                      )}
                    </div>
                  )}
                  {isSelected && <Check className="w-3.5 h-3.5 text-teal-600 shrink-0 ml-2" />}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
