// Display formats for money, clock and percent
import { describe, expect, it } from 'vitest';
import { formatAmountSa, formatClockSa, formatClockV, formatMoneySa, formatMoneyV, formatPercent, openTickets, percentOf } from '../src/shared/format.js';

describe('Money', () => {
  it('GTA V: dollars with dot thousands separators', () => {
    expect(formatMoneyV(184_000)).toBe('$184,000');
    expect(formatMoneyV(0)).toBe('$0');
    expect(formatMoneyV(999)).toBe('$999');
    expect(formatMoneyV(1_234_567)).toBe('$1,234,567');
    expect(formatMoneyV(1234.6)).toBe('$1,235');
  });

  it('San Andreas: eight zero-padded digits, larger numbers unabridged', () => {
    expect(formatMoneySa(184_000)).toBe('$00184000');
    expect(formatMoneySa(0)).toBe('$00000000');
    expect(formatMoneySa(123_456_789)).toBe('$123456789');
  });

  it('San Andreas amount (banner, cheat): no leading zeros', () => {
    expect(formatAmountSa(40_000)).toBe('$40000');
    expect(formatAmountSa(250_000)).toBe('$250000');
    expect(formatAmountSa(-3)).toBe('$0');
  });

  it('negative values and NaN as 0', () => {
    for (const n of [-5, Number.NaN, Number.NEGATIVE_INFINITY]) {
      expect(formatMoneyV(n)).toBe('$0');
      expect(formatMoneySa(n)).toBe('$00000000');
      expect(formatPercent(n)).toBe('0 %');
    }
  });
});

describe('Clock', () => {
  it('GTA V: weekday and time', () => {
    expect(formatClockV(new Date(2026, 10, 11, 9, 41))).toBe('Wednesday 09:41');
    expect(formatClockV(new Date(2026, 10, 15, 23, 5))).toBe('Sunday 23:05');
    expect(formatClockV(new Date(2026, 10, 16, 0, 0))).toBe('Monday 00:00');
  });

  it('San Andreas: time only', () => {
    expect(formatClockSa(new Date(2026, 10, 11, 9, 41))).toBe('09:41');
  });
});

describe('Percent', () => {
  it('rounded, with a space', () => {
    expect(formatPercent(0.42)).toBe('42 %');
    expect(formatPercent(1)).toBe('100 %');
    expect(formatPercent(0.005)).toBe('1 %');
  });

  it('as a number for bars: whole and clamped to 0..100', () => {
    expect(percentOf(0.424)).toBe(42);
    expect(percentOf(1.7)).toBe(100);
    expect(percentOf(-0.2)).toBe(0);
  });
});

describe('Tickets', () => {
  it('open tickets in singular and plural', () => {
    expect(openTickets(1)).toBe('1 open ticket');
    expect(openTickets(0)).toBe('0 open tickets');
    expect(openTickets(5)).toBe('5 open tickets');
  });
});
