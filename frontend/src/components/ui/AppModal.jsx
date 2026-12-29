import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import './ui.css';

const FIELDS = 'input:not([type="hidden"]), select, textarea';
const FOCUSABLE = `a[href], button, ${FIELDS}, [tabindex]:not([tabindex="-1"])`;

const visible = (root, selector) =>
  [...root.querySelectorAll(selector)].filter((el) => !el.disabled && el.getClientRects().length > 0);

export default function AppModal({
  open,
  isOpen,
  title,
  subtitle,
  children,
  footer,
  onClose,
  size = 'md',
  className = '',
}) {
  const isVisible = open !== undefined ? open : isOpen;
  const dialogRef = useRef(null);
  const bodyRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  // Most callers pass a new onClose on every render. Reading it from a ref keeps
  // the effect below from running again and moving focus while someone types.
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isVisible) return undefined;
    const dialog = dialogRef.current;
    const returnTo = document.activeElement;
    const prevOverflow = document.body.style.overflow;

    const onKey = (e) => {
      if (e.key === 'Escape') {
        onCloseRef.current?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = visible(dialog, FOCUSABLE);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      const outside = !dialog.contains(current) || current === dialog;
      if (e.shiftKey && (outside || current === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (outside || current === last)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    (visible(bodyRef.current, FIELDS)[0] || dialog).focus();

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (returnTo?.isConnected) returnTo.focus();
    };
  }, [isVisible]);

  if (!isVisible) return null;

  const sizeClass = size === 'md' ? '' : ` ro-modal--${size}`;

  return (
    <div
      className="ro-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        className={`ro-modal${sizeClass}${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ro-modal__header">
          <div>
            <h2 id={titleId} className="ro-modal__title">
              {title}
            </h2>
            {subtitle ? <p className="ro-modal__subtitle">{subtitle}</p> : null}
          </div>
          {onClose ? (
            <button type="button" className="ro-modal__close" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          ) : null}
        </div>
        <div ref={bodyRef} className="ro-modal__body">
          {children}
        </div>
        {footer ? <div className="ro-modal__footer">{footer}</div> : null}
      </div>
    </div>
  );
}
