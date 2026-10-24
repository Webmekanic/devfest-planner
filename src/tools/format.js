// What a tool returns goes straight into the model's context:
// keep it short, structured, and include the ids the next tool needs.
import { DEMO_WALLET, EVENT, dateOfDay, dayLabel, formatMoney, relativeDay } from '../config.js';
import { ticketTitle, validOn } from '../data/tickets.js';

export const sessionSummary = (s) => ({
  id: s.id,
  title: s.title,
  type: s.type,
  date: dateOfDay(s.day),
  time: s.time,
  room: s.room,
  ...(s.type === 'workshop' ? { seatsLeft: s.seatsLeft } : {}),
});

export function searchResultText(res) {
  if (!res.ok) return res.message;
  if (res.data.length === 0) return 'No sessions match. Try fewer keywords, or drop the date or type filter.';
  return JSON.stringify({ count: res.data.length, sessions: res.data.slice(0, 8).map(sessionSummary) });
}

export function eventInfo(state) {
  return {
    event: EVENT.name,
    venue: EVENT.venue,
    today: EVENT.today,
    days: EVENT.days.map((d) => ({
      day: d.n,
      date: d.date,
      label: dayLabel(d.n),
      ...(relativeDay(d.date) ? { relative: relativeDay(d.date) } : {}),
    })),
    ticketTypes: state.ticketTypes.map((t) => ({
      id: t.id,
      name: ticketTitle(t),
      validOn: validOn(t),
      price: formatMoney(t.price),
      available: t.stock,
    })),
    signedInUser: state.user ? { name: state.user.name } : null,
    ...(state.user ? {} : { note: 'The user is signed out. Ask them to sign in on the page before buying tickets or booking seats.' }),
  };
}

/** Result text for a checkout, used by the imperative tool and the declarative form. */
export function orderResultText(res, state) {
  if (!res.ok) return res.message;
  const order = res.data;
  const type = state.ticketTypes.find((t) => t.id === order.ticketTypeId);
  return JSON.stringify({
    status: 'purchased',
    orderId: order.id,
    ticket: ticketTitle(type),
    validOn: validOn(type),
    quantity: order.quantity,
    total: formatMoney(order.total),
    paidWith: DEMO_WALLET,
    ticketCodes: order.tickets.map((t) => t.code),
    sentTo: state.user?.email,
  });
}
