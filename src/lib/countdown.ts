// The countdown to MoSPI's release on Home, as "10d 07h 12m". The page works out the first value
// when it is built, and the Countdown component (src/components/fp/countdown.tsx) carries on from
// there with the reader's clock, so both use this.

const MINUTE_MS = 60_000;

/** Time left as "10d 07h 12m", or "Due now" once the time has come. */
export function countdownText(msLeft: number): string {
  if (msLeft <= 0) return "Due now";
  const minutes = Math.floor(msLeft / MINUTE_MS);
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  return `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
}
