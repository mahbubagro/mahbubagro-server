const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

export function getDhakaDayRange(now = new Date()) {
  const dhakaNow = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const start = new Date(Date.UTC(dhakaNow.getUTCFullYear(), dhakaNow.getUTCMonth(), dhakaNow.getUTCDate()) - DHAKA_OFFSET_MS);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

export function addDays(date, days) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime()) || !Number.isInteger(days) || days < 0) return null;
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
