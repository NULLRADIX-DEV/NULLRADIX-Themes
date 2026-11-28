import { useUsage, type UsageWindow } from '@nullradix/theme-sdk';

const SEGMENTS = 12;

// Number of lit segments for a usage percentage; any usage above 0 lights at least one
export function litSegments(percent: number, total = SEGMENTS): number {
  const clamped = Math.min(100, Math.max(0, percent));
  const lit = Math.round((clamped / 100) * total);
  return clamped > 0 ? Math.max(1, lit) : lit;
}

// Segments 9–10 are the warning zone, 11–12 the peak
function zone(index: number): 'warn' | 'peak' | undefined {
  if (index >= 10) return 'peak';
  if (index >= 8) return 'warn';
  return undefined;
}

function resetTitle(resetsAt: string | null): string {
  if (!resetsAt) return 'Reset time unknown';
  const date = new Date(resetsAt);
  if (Number.isNaN(date.getTime())) return 'Reset time unknown';
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `resets at ${time}`;
}

function Meter({ window, tag, name, slim }: { window: UsageWindow; tag: string; name: string; slim?: boolean }) {
  const percent = Math.round(window.percent);
  const lit = litSegments(window.percent);
  return (
    <div
      className="synth-vu"
      data-slim={slim ? '' : undefined}
      role="meter"
      aria-label={`Claude usage ${name}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      title={`Claude usage ${name}: ${percent} % – ${resetTitle(window.resetsAt)}`}
    >
      <span className="synth-vu-tag">{tag}</span>
      <span className="synth-vu-bar">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <i key={i} data-on={i < lit ? '' : undefined} data-zone={zone(i)} data-top={i === lit - 1 ? '' : undefined} />
        ))}
      </span>
      <span className="synth-vu-value">{percent}%</span>
    </div>
  );
}

// Claude usage as segmented VU meters: the 5-hour window on top, the slimmer 7-day window below
export function VuMeter() {
  const usage = useUsage();
  if (!usage.enabled) return null;
  if (!usage.available) {
    return usage.reason ? (
      <span className="synth-vu-off" title={usage.reason}>
        VU –
      </span>
    ) : null;
  }
  if (!usage.fiveHour) return null;
  return (
    <div className="synth-vu-stack">
      <Meter window={usage.fiveHour} tag="5H" name="5 hours" />
      {usage.sevenDay && <Meter window={usage.sevenDay} tag="7D" name="7 days" slim />}
    </div>
  );
}
