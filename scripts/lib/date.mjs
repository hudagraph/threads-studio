const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Calendar date (YYYY-MM-DD) in WIB, matching the time slots used across the app. */
export function todayWib(nowMs = Date.now()) {
  return new Date(nowMs + WIB_OFFSET_MS).toISOString().slice(0, 10);
}
