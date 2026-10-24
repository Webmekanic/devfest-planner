// A fake backend that lives in the browser, so the demo runs offline.
// Treat everything in here as "the server": it does its own checks whoever
// is calling (a human click or an agent tool call), and tags every request
// with who triggered it so the Server log can show both.
import { SESSIONS } from './data/sessions.js';
import { TICKET_TYPES, ticketTitle, validOn } from './data/tickets.js';
import { dateOfDay, dayLabel, relativeDay } from './config.js';

const TEST_USER = { id: 'u-ada', name: 'Ada Lovelace', email: 'ada@example.com' };

const fresh = () => ({
  user: null,
  sessions: SESSIONS.map((s) => ({ ...s })),
  ticketTypes: TICKET_TYPES.map((t) => ({ ...t })),
  orders: [], // { id, ticketTypeId, quantity, total, tickets: [{ code }], via, at }
  schedule: [], // saved session ids
  bookings: [], // { id, sessionId, seat }
  audit: [], // server log, newest first
});

let state = fresh();
const listeners = new Set();
let idempotency = new Map();
let seq = { booking: 380, order: 1041 };

function commit(patch) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
function audit(via, request, status, detail = '') {
  commit({ audit: [{ at: new Date(), via, request, status, detail }, ...state.audit].slice(0, 80) });
}
function delay(signal, ms = 250 + Math.random() * 250) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('The request was cancelled.', 'AbortError'));
    }, { once: true });
  });
}
const ok = (data) => ({ ok: true, data });
const fail = (code, message) => ({ ok: false, code, message });
const ticketCode = () =>
  'DFA26-' + Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

// Error messages are written for the agent: what is wrong AND what to do next.
const NOT_SIGNED_IN = 'The user is not signed in. Ask them to sign in on the page; you cannot sign in for them.';
const noSession = (id) => `No session with id "${id}". Call search_sessions to get valid ids.`;

function haystack(s) {
  const hour = Number(s.time.slice(0, 2));
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const date = dateOfDay(s.day);
  return [s.title, s.speaker, s.abstract, s.type, s.track, s.room, ...s.tags, dayLabel(s.day), date, relativeDay(date), part]
    .join(' ')
    .toLowerCase();
}

/** Which event days the user already holds tickets for. */
function coveredDays() {
  const days = new Set();
  for (const o of state.orders) {
    const type = state.ticketTypes.find((t) => t.id === o.ticketTypeId);
    type.days.forEach((d) => days.add(d));
  }
  return days;
}

function checkPurchase(ticketTypeId, quantity) {
  if (!state.user) return fail('unauthenticated', NOT_SIGNED_IN);
  const type = state.ticketTypes.find((t) => t.id === ticketTypeId);
  const ids = state.ticketTypes.map((t) => `${t.id} (${ticketTitle(t)})`).join(', ');
  if (!type) return fail('not_found', `Unknown ticket type "${ticketTypeId}". Valid types: ${ids}.`);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 4) {
    return fail('invalid_quantity', 'quantity must be a whole number from 1 to 4.');
  }
  if (type.stock < quantity) {
    const others = state.ticketTypes.filter((t) => t.stock >= quantity && t.id !== type.id).map((t) => t.id);
    return fail('sold_out', `Only ${type.stock} "${ticketTitle(type)}" left. ${others.length ? `Available instead: ${others.join(', ')}.` : ''}`);
  }
  const covered = coveredDays();
  if (quantity === 1 && type.days.every((d) => covered.has(d))) {
    const order = state.orders.find((o) => state.ticketTypes.find((t) => t.id === o.ticketTypeId).days.some((d) => type.days.includes(d)));
    return fail('already_has_ticket', `The user already has a ticket valid on ${validOn(type).join(' and ')} (order ${order.id}, code ${order.tickets[0].code}). No purchase needed.`);
  }
  return ok({ type, quantity, total: type.price * quantity });
}

export const api = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => state,

  reset() {
    state = fresh();
    idempotency = new Map();
    seq = { booking: 380, order: 1041 };
    listeners.forEach((l) => l());
  },

  signIn() {
    commit({ user: TEST_USER });
    audit('human', 'POST /auth/session', 200, `signed in as ${TEST_USER.name}`);
  },
  signOut() {
    commit({ user: null });
    audit('human', 'DELETE /auth/session', 200, 'signed out');
  },

  // ── Agenda ────────────────────────────────────────────────────────────────
  async search({ query = '', date = '', type = '' } = {}, { signal, via = 'human' } = {}) {
    await delay(signal);
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = state.sessions
      .filter((s) => (!date || dateOfDay(s.day) === date) && (!type || s.type === type))
      .filter((s) => {
        const text = haystack(s);
        return words.every((w) => text.includes(w) || text.includes(w.replace(/s$/, '')));
      })
      .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
    const qs = new URLSearchParams(Object.entries({ q: query, date, type }).filter(([, v]) => v));
    audit(via, `GET /sessions?${qs}`, 200, `${hits.length} results`);
    return ok(hits);
  },

  async getSession(id, { signal, via = 'human' } = {}) {
    await delay(signal, 150);
    const s = state.sessions.find((x) => x.id === id);
    audit(via, `GET /sessions/${id}`, s ? 200 : 404);
    return s ? ok(s) : fail('not_found', noSession(id));
  },

  async addToSchedule(id, { signal, via = 'human' } = {}) {
    await delay(signal);
    if (!state.user) return audit(via, `POST /schedule/${id}`, 401), fail('unauthenticated', NOT_SIGNED_IN);
    const s = state.sessions.find((x) => x.id === id);
    if (!s) return audit(via, `POST /schedule/${id}`, 404), fail('not_found', noSession(id));
    if (!state.schedule.includes(id)) commit({ schedule: [...state.schedule, id] });
    audit(via, `POST /schedule/${id}`, 200);
    return ok(s);
  },

  async removeFromSchedule(id, { signal, via = 'human' } = {}) {
    await delay(signal);
    if (!state.user) return audit(via, `DELETE /schedule/${id}`, 401), fail('unauthenticated', NOT_SIGNED_IN);
    commit({ schedule: state.schedule.filter((x) => x !== id) });
    audit(via, `DELETE /schedule/${id}`, 200);
    return ok(id);
  },

  // ── Workshops ─────────────────────────────────────────────────────────────
  async book(id, { signal, via = 'human', idempotencyKey } = {}) {
    await delay(signal);
    const req = `POST /sessions/${id}/bookings`;
    if (!state.user) return audit(via, req, 401), fail('unauthenticated', NOT_SIGNED_IN);
    if (idempotencyKey && idempotency.has(idempotencyKey)) {
      audit(via, req, 200, 'idempotent replay, no new booking');
      return ok(idempotency.get(idempotencyKey));
    }
    const s = state.sessions.find((x) => x.id === id);
    if (!s) return audit(via, req, 404), fail('not_found', noSession(id));
    if (s.type !== 'workshop') {
      audit(via, req, 400, 'not a workshop');
      return fail('not_bookable', `"${s.title}" is a talk and needs no seat. Use add_to_schedule instead.`);
    }
    const existing = state.bookings.find((b) => b.sessionId === id);
    if (existing) {
      audit(via, req, 409, 'already booked');
      return fail('already_booked', `The user already has seat ${existing.seat} in "${s.title}" (booking ${existing.id}).`);
    }
    if (s.seatsLeft <= 0) {
      const alternatives = state.sessions
        .filter((x) => x.type === 'workshop' && x.seatsLeft > 0 && x.track === s.track)
        .map((x) => `${x.id} (${dayLabel(x.day)} ${x.time})`);
      audit(via, req, 409, 'full');
      return fail('full', `"${s.title}" is full. ${alternatives.length ? `Workshops with free seats: ${alternatives.join(', ')}.` : 'Suggest a talk instead.'}`);
    }
    const booking = { id: `b-${++seq.booking}`, sessionId: id, seat: s.capacity - s.seatsLeft + 1 };
    commit({
      sessions: state.sessions.map((x) => (x.id === id ? { ...x, seatsLeft: x.seatsLeft - 1 } : x)),
      bookings: [...state.bookings, booking],
      schedule: state.schedule.includes(id) ? state.schedule : [...state.schedule, id],
    });
    if (idempotencyKey) idempotency.set(idempotencyKey, booking);
    audit(via, req, 201, `seat ${booking.seat}`);
    return ok(booking);
  },

  async cancel(bookingId, { signal, via = 'human' } = {}) {
    await delay(signal);
    const req = `DELETE /bookings/${bookingId}`;
    if (!state.user) return audit(via, req, 401), fail('unauthenticated', NOT_SIGNED_IN);
    const b = state.bookings.find((x) => x.id === bookingId);
    if (!b) return audit(via, req, 404), fail('not_found', `No booking "${bookingId}". Call get_my_account to see the user's bookings.`);
    commit({
      bookings: state.bookings.filter((x) => x.id !== bookingId),
      sessions: state.sessions.map((x) => (x.id === b.sessionId ? { ...x, seatsLeft: x.seatsLeft + 1 } : x)),
    });
    for (const [k, v] of idempotency) if (v.id === bookingId) idempotency.delete(k);
    audit(via, req, 200);
    return ok(b);
  },

  // ── Tickets ───────────────────────────────────────────────────────────────
  /** Validates a purchase and prices it. Nothing is charged. */
  async quote(ticketTypeId, quantity, { signal, via = 'human' } = {}) {
    await delay(signal, 200);
    const res = checkPurchase(ticketTypeId, quantity);
    audit(via, `POST /checkout/quote {${ticketTypeId} ×${quantity}}`, res.ok ? 200 : res.code === 'unauthenticated' ? 401 : 409, res.ok ? 'priced, not charged' : res.code);
    return res;
  },

  /** Charges the demo wallet and issues tickets. */
  async buyTicket(ticketTypeId, quantity, { signal, via = 'human', idempotencyKey } = {}) {
    await delay(signal, 500);
    const req = `POST /orders {${ticketTypeId} ×${quantity}}`;
    if (idempotencyKey && idempotency.has(idempotencyKey)) {
      audit(via, req, 200, 'idempotent replay, not charged again');
      return ok(idempotency.get(idempotencyKey));
    }
    const check = checkPurchase(ticketTypeId, quantity);
    if (!check.ok) {
      audit(via, req, check.code === 'unauthenticated' ? 401 : 409, check.code);
      return check;
    }
    const { type, total } = check.data;
    const order = {
      id: `o-${++seq.order}`,
      ticketTypeId,
      quantity,
      total,
      tickets: Array.from({ length: quantity }, () => ({ code: ticketCode() })),
      via,
      at: new Date(),
    };
    commit({
      ticketTypes: state.ticketTypes.map((t) => (t.id === type.id ? { ...t, stock: t.stock - quantity } : t)),
      orders: [...state.orders, order],
    });
    if (idempotencyKey) idempotency.set(idempotencyKey, order);
    audit(via, req, 201, `charged ${(total / 100).toFixed(2)} EUR (demo)`);
    return ok(order);
  },
};
