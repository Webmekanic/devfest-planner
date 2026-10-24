import { dateLabel, dateOfDay, relativeDay } from '../config.js';

// Prices and stock are demo values.
export const TICKET_TYPES = [
  { id: 'day-1', kind: 'Day pass', days: [1], price: 1500, stock: 37 },
  { id: 'day-2', kind: 'Day pass', days: [2], price: 1500, stock: 52 },
  { id: 'full', kind: 'Full conference', days: [1, 2], price: 2500, stock: 18 },
];

export function ticketTitle(type) {
  const dates = type.days.map(dateOfDay);
  if (dates.length > 1) return `${type.kind} · ${dateLabel(dates[0])} – ${dateLabel(dates.at(-1))}`;
  const rel = relativeDay(dates[0]);
  return `${type.kind} · ${dateLabel(dates[0])}${rel ? ` (${rel})` : ''}`;
}

export const validOn = (type) => type.days.map(dateOfDay);
