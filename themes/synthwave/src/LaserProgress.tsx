import type { ProgressProps } from '@nullradix/theme-sdk';

/** Up to this many steps there is one segment per step, above it one continuous beam */
export const MAX_SEGMENTS = 12;

// Laser progress bar; when complete, a decorative STAGE CLEAR sign appears (the text says the same)
export function LaserProgress({ done, total, label, caption }: ProgressProps) {
  const all = Math.max(0, Math.floor(Number.isFinite(total) ? total : 0));
  const value = Math.min(all, Math.max(0, Math.floor(Number.isFinite(done) ? done : 0)));
  const percent = all > 0 ? (value / all) * 100 : 0;
  return (
    <div
      className="synth-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={all}
      aria-valuenow={value}
      data-complete={all > 0 && value === all ? '' : undefined}
    >
      {all > MAX_SEGMENTS ? (
        <span className="synth-laser synth-laser-beam" aria-hidden="true">
          <i style={{ width: `${percent}%` }} />
        </span>
      ) : (
        <span className="synth-laser" aria-hidden="true">
          {all === 0 ? <i /> : Array.from({ length: all }, (_, index) => <i key={index} data-on={index < value ? '' : undefined} />)}
        </span>
      )}
      <span className="synth-progress-text">
        {value}/{all} {caption}
      </span>
      {all > 0 && value === all && (
        <span className="synth-clear" aria-hidden="true">
          STAGE CLEAR
        </span>
      )}
    </div>
  );
}
