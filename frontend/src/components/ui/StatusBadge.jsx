import React from 'react';
import { CalendarDays, CircleCheck, Clock, FilePenLine, TriangleAlert } from 'lucide-react';
import './ui.css';

const TONE_MAP = {
  active: 'success',
  approved: 'success',
  completed: 'success',
  success: 'success',
  pending: 'warning',
  held: 'warning',
  warning: 'warning',
  overdue: 'danger',
  rejected: 'danger',
  danger: 'danger',
  planned: 'info',
  info: 'info',
  draft: 'neutral',
  inactive: 'neutral',
  neutral: 'neutral',
};

const TONE_ICON = {
  success: CircleCheck,
  warning: Clock,
  danger: TriangleAlert,
  info: CalendarDays,
  neutral: FilePenLine,
};

/** Statuses arrive as "active", "PENDING" or "in_review". Show "In review". */
const toLabel = (status) => {
  const text = String(status).replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export default function StatusBadge({ status, tone, children, className = '' }) {
  const key = String(tone || status || 'neutral').toLowerCase().replace(/\s+/g, '');
  const mapped = TONE_MAP[key] || 'neutral';
  const Icon = TONE_ICON[mapped];

  return (
    <span className={`ro-badge ro-badge--${mapped}${className ? ` ${className}` : ''}`}>
      <Icon size={16} aria-hidden="true" />
      {children || (status ? toLabel(status) : '—')}
    </span>
  );
}
