"use client";

import * as React from "react";

import { countdownText } from "@/lib/countdown";

/**
 * Counts down to a time, such as "2027-01-12T16:00:00+05:30", with the reader's clock. It shows
 * the value worked out when the page was built until the page loads, then updates every 30 seconds.
 */
export function Countdown({ to, initial }: { to: string; initial: string }) {
  const [text, setText] = React.useState(initial);
  React.useEffect(() => {
    const end = Date.parse(to);
    const tick = () => setText(countdownText(end - Date.now()));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [to]);
  return <>{text}</>;
}
