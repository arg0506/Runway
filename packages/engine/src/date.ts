import { MS_PER_DAY } from './constants.ts';
import type { Frequency } from './types.ts';

/** Parse YYYY-MM-DD (or ISO timestamp) into UTC midnight Date. */
export function parseUtcDate(dateStr: string): Date {
  const dayPart = dateStr.slice(0, 10);
  const [y, m, d] = dayPart.split('-').map(Number);
  if (!y || !m || !d) {
    throw new Error(`Invalid ISO date string: ${dateStr}`);
  }
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDaysUtc(date: Date, days: number): Date {
  return new Date(date.getTime() + Math.round(days) * MS_PER_DAY);
}

export function addMonthsUtc(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const day = date.getUTCDate();
  const targetFirst = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(
    Date.UTC(targetFirst.getUTCFullYear(), targetFirst.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return new Date(
    Date.UTC(targetFirst.getUTCFullYear(), targetFirst.getUTCMonth(), Math.min(day, lastDay)),
  );
}

export function diffDaysUtc(later: Date, earlier: Date): number {
  return Math.round((later.getTime() - earlier.getTime()) / MS_PER_DAY);
}

/** Advance a recurring due date by one period; returns null for ONE_TIME. */
export function advanceByFrequency(date: Date, frequency: Frequency): Date | null {
  switch (frequency) {
    case 'WEEKLY':
      return addDaysUtc(date, 7);
    case 'BIWEEKLY':
      return addDaysUtc(date, 14);
    case 'MONTHLY':
      return addMonthsUtc(date, 1);
    case 'QUARTERLY':
      return addMonthsUtc(date, 3);
    case 'ONE_TIME':
      return null;
  }
}
