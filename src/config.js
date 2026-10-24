// Event settings. Day 1 is TODAY by default, so "buy a ticket for today's event"
// always works on stage. Override with ?start=YYYY-MM-DD in the URL.
const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (iso, n) => {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return isoDate(d);
};

const params = new URLSearchParams(location.search);
const requested = params.get('start');
const start = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : isoDate(new Date());
const today = isoDate(new Date());

export const EVENT = {
  name: 'DevFest Ahlen 2026',
  city: 'Ahlen',
  venue: 'Schuhfabrik Ahlen, Königstraße 7', // check the venue for this year
  today,
  days: [1, 2].map((n) => ({ n, date: addDays(start, n - 1) })),
};

export const dateOfDay = (n) => EVENT.days[n - 1]?.date;
export const dayOfDate = (date) => EVENT.days.find((d) => d.date === date)?.n;

export function relativeDay(date) {
  if (date === today) return 'today';
  if (date === addDays(today, 1)) return 'tomorrow';
  return '';
}

const fmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export const dateLabel = (date) => fmt.format(parse(date)); // "Fri 23 Oct"
export const dayLabel = (n) => dateLabel(dateOfDay(n));

const money = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
export const formatMoney = (cents) => money.format(cents / 100);

export const DEMO_WALLET = 'Demo wallet · Visa •••• 4242';
