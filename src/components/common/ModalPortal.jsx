import React from 'react';
import { createPortal } from 'react-dom';

/**
 * ModalPortal
 * Renders children into document.body to ensure modals and overlays escape
 * any parent stacking contexts, CSS transforms (e.g. Framer Motion page transitions),
 * or container overflow constraints, guaranteeing they sit above the sidebar and headers.
 */
export const ModalPortal = ({ children }) => {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
};

export default ModalPortal;
