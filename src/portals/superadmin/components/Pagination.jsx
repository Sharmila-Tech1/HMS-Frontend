import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { scrollContainerToTop } from '../../../hooks/useScrollLock.js';

/**
 * Shared Pagination Component for Lunar Hospitals Super Admin Portals
 * 
 * @param {number} currentPage - 1-indexed current page
 * @param {number} totalRecords - Total count of filtered records
 * @param {number} pageSize - Number of records displayed per page (default: 10)
 * @param {function} onPageChange - Callback when a page is clicked: (page) => void
 * @param {string} [recordLabel='records'] - Label for entities (e.g. 'users', 'patients', 'doctors')
 * @param {function} [onPageSizeChange] - Optional callback for changing page size
 * @param {number[]} [pageSizeOptions=[10, 25, 50]] - Page size options
 * @param {string} [className=''] - Additional class names for outer container
 */
export const Pagination = ({
  currentPage = 1,
  totalRecords = 0,
  pageSize = 10,
  onPageChange,
  recordLabel = 'records',
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
  className = '',
  scrollTargetRef = null,
  resetScrollOnChange = true,
}) => {
  const navRef = useRef(null);
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const startRecord = totalRecords === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const endRecord = Math.min(safeCurrentPage * pageSize, totalRecords);

  const triggerScrollReset = () => {
    if (!resetScrollOnChange || typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      scrollContainerToTop(navRef.current, scrollTargetRef?.current || null, 16);
    });
  };

  // Generate page numbers with ellipses
  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    if (safeCurrentPage <= 4) {
      return [1, 2, 3, 4, 5, '...', totalPages];
    }

    if (safeCurrentPage >= totalPages - 3) {
      return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }

    return [1, '...', safeCurrentPage - 1, safeCurrentPage, safeCurrentPage + 1, '...', totalPages];
  };

  const pageNumbers = getPageNumbers();

  const handlePrev = () => {
    if (safeCurrentPage > 1) {
      onPageChange(safeCurrentPage - 1);
      triggerScrollReset();
    }
  };

  const handleNext = () => {
    if (safeCurrentPage < totalPages) {
      onPageChange(safeCurrentPage + 1);
      triggerScrollReset();
    }
  };

  return (
    <div
      ref={navRef}
      className={`px-3 sm:px-6 py-2.5 sm:py-3.5 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs ${className}`}
      aria-label="Pagination Navigation"
    >
      {/* Left side: Range details & Page Size */}
      <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 sm:gap-3 text-slate-500 w-full sm:w-auto">
        <span className="truncate">
          Showing{' '}
          <span className="font-bold text-slate-800">
            {totalRecords === 0 ? '0' : `${startRecord}–${endRecord}`}
          </span>{' '}
          of <span className="font-bold text-slate-800">{totalRecords}</span> {recordLabel}
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5 pl-2 sm:pl-3 border-l border-slate-200">
            <span className="text-[11px] text-slate-400">Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                triggerScrollReset();
              }}
              className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded text-slate-700 font-medium text-xs focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right side: Navigation Controls */}
      <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
        {/* Previous Button */}
        <button
          type="button"
          onClick={handlePrev}
          disabled={safeCurrentPage <= 1 || totalRecords === 0}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors cursor-pointer text-xs min-h-[32px]"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Previous</span>
        </button>

        {/* Mobile Page Indicator */}
        <span className="sm:hidden text-xs font-semibold text-slate-700 font-mono px-2">
          Page {safeCurrentPage} of {totalPages}
        </span>

        {/* Numbered Page Buttons (Desktop / Tablet) */}
        <div className="hidden sm:flex items-center gap-1">
          {pageNumbers.map((p, idx) => {
            if (p === '...') {
              return (
                <span
                  key={`ellipsis-${idx}`}
                  className="w-7 h-7 flex items-center justify-center text-slate-400 select-none text-xs"
                >
                  …
                </span>
              );
            }

            const isCurrent = p === safeCurrentPage;
            return (
              <button
                key={p}
                type="button"
                onClick={() => {
                  onPageChange(p);
                  triggerScrollReset();
                }}
                disabled={totalRecords === 0}
                className={`min-w-7 h-7 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                  isCurrent
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'border border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
                aria-current={isCurrent ? 'page' : undefined}
                aria-label={`Page ${p}`}
              >
                {p}
              </button>
            );
          })}
        </div>

        {/* Next Button */}
        <button
          type="button"
          onClick={handleNext}
          disabled={safeCurrentPage >= totalPages || totalRecords === 0}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors cursor-pointer text-xs min-h-[32px]"
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
