// Display formats of both styles; negative values and NaN count as 0

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const whole = (n: number) => (Number.isFinite(n) && n > 0 ? Math.round(n) : 0);
const two = (n: number) => String(n).padStart(2, '0');

/** GTA V: `$184,000` */
export function formatMoneyV(n: number): string {
  return `$${String(whole(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

/** San Andreas: `$00184000`, eight digits, larger numbers unabridged */
export function formatMoneySa(n: number): string {
  return `$${String(whole(n)).padStart(8, '0')}`;
}

/** Placeholder for numbers without board data (not 0: that would look like an empty board) */
export const UNKNOWN = '–';
/** Balance without board data: `$–`, or eight dashes like the San Andreas digits */
export const MONEY_UNKNOWN_V = `$${UNKNOWN}`;
export const MONEY_UNKNOWN_SA = '$--------';

/** San Andreas amount (banner, cheat): `$40000` */
export function formatAmountSa(n: number): string {
  return `$${whole(n)}`;
}

/** San Andreas: `09:41` */
export function formatClockSa(date: Date): string {
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** GTA V: `Wednesday 09:41` */
export function formatClockV(date: Date): string {
  return `${WEEKDAYS[date.getDay()]} ${formatClockSa(date)}`;
}

/** Fraction as whole percent, clamped to 0..100: `0.424` → `42` */
export function percentOf(fraction: number): number {
  return Math.round(Math.min(1, Math.max(0, fraction)) * 100);
}

/** `1 open ticket`, `5 open tickets` */
export function openTickets(n: number): string {
  return n === 1 ? '1 open ticket' : `${n} open tickets`;
}

/** `0.42` → `42 %` */
export function formatPercent(fraction: number): string {
  return `${whole(fraction * 100)} %`;
}
