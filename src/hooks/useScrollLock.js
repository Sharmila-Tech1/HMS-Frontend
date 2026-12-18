import { useEffect } from 'react';

let activeLockCount = 0;
let savedBodyOverflow = '';
let savedHtmlOverflow = '';
const savedContainerOverflows = new Map();

const getScrollContainers = () => {
  if (typeof document === 'undefined') return [];
  const candidates = document.querySelectorAll('main[data-scroll-container], main.overflow-y-auto');
  return Array.from(candidates);
};

export function acquireScrollLock() {
  if (typeof document === 'undefined') return;
  if (activeLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    savedHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    getScrollContainers().forEach((el) => {
      savedContainerOverflows.set(el, el.style.overflowY);
      el.style.overflowY = 'hidden';
    });
  }
  activeLockCount += 1;
}

export function releaseScrollLock() {
  if (typeof document === 'undefined' || activeLockCount === 0) return;
  activeLockCount -= 1;
  if (activeLockCount === 0) {
    document.body.style.overflow = savedBodyOverflow;
    document.documentElement.style.overflow = savedHtmlOverflow;

    savedContainerOverflows.forEach((prevOverflow, el) => {
      if (el && el.style) {
        el.style.overflowY = prevOverflow;
      }
    });
    savedContainerOverflows.clear();
  }
}

export function resetScrollLocksForTest() {
  activeLockCount = 0;
  savedContainerOverflows.clear();
}

/**
 * Locks background document & portal <main> container scrolling while `locked` is true.
 * Uses reference counting so nested modals never prematurely restore scroll.
 *
 * @param {boolean} locked
 */
export function useScrollLock(locked) {
  useEffect(() => {
    if (!locked) return undefined;
    acquireScrollLock();
    return () => {
      releaseScrollLock();
    };
  }, [locked]);
}

/**
 * Finds the nearest vertically scrollable ancestor of an element (such as portal `<main>`)
 * and scrolls it smoothly to the top of `targetEl` (or to `top: 0` if no targetEl is given).
 *
 * @param {HTMLElement|null} originEl
 * @param {HTMLElement|null} [targetEl]
 * @param {number} [offset=12]
 */
export function scrollContainerToTop(originEl, targetEl = null, offset = 12) {
  if (typeof window === 'undefined') return;

  let container = originEl?.parentElement || targetEl?.parentElement || null;
  while (container && container !== document.body && container !== document.documentElement) {
    const style = window.getComputedStyle(container);
    const overflowY = style?.overflowY || '';
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      container.scrollHeight > container.clientHeight
    ) {
      break;
    }
    container = container.parentElement;
  }

  if (container && container !== document.body && container !== document.documentElement) {
    if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
      const containerRect = container.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      const desiredTop = Math.max(0, container.scrollTop + (targetRect.top - containerRect.top) - offset);
      container.scrollTo({ top: desiredTop, behavior: 'smooth' });
    } else {
      container.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return;
  }

  if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
    const targetTop = Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
