export interface WorkingRange {
  start: string;
  end: string;
}

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/**
 * Returns a deterministic two-day range whose start and end are both working
 * weekdays. Friday is skipped so the second day never lands on Saturday.
 */
export function pickWorkingRange(base: Date): WorkingRange {
  const start = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()));
  while ([0, 5, 6].includes(start.getUTCDay())) {
    start.setUTCDate(start.getUTCDate() + 1);
  }
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start: isoDate(start), end: isoDate(end) };
}
