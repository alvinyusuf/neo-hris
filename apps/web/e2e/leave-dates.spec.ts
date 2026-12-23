import { expect, test } from '@playwright/test';
import { pickWorkingRange } from './leave-dates';

test('skips a Friday start so both dates are working weekdays', () => {
  const friday = new Date(Date.UTC(2026, 2, 6));
  expect(friday.getUTCDay()).toBe(5);

  const range = pickWorkingRange(friday);
  expect(range.start).toBe('2026-03-09');
  expect(range.end).toBe('2026-03-10');
});

test('keeps a Monday start', () => {
  const monday = new Date(Date.UTC(2026, 2, 2));
  expect(monday.getUTCDay()).toBe(1);

  const range = pickWorkingRange(monday);
  expect(range.start).toBe('2026-03-02');
  expect(range.end).toBe('2026-03-03');
});
