import { useEffect, useState } from 'react';

// Current time for shell clocks as hh:mm; polls every 15 s so the minute flips on time
export function useClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}
