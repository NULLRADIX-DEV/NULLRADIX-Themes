// Win95 progress like the drive properties usage pie: tilted 3D pie with a Done/Open/Total legend
const RX = 36;
const RY = 18;
const CX = 40;
const CY = 20;
const DEPTH = 9;

// Point on the top rim (angle clockwise from 3 o'clock); dy shifts it down to the bottom face
function at(angle: number, dy = 0): string {
  return `${(CX + RX * Math.cos(angle)).toFixed(2)} ${(CY + dy + RY * Math.sin(angle)).toFixed(2)}`;
}

// Visible side wall between two angles of the front half (0 … π)
function side(from: number, to: number): string {
  return `M${at(from)} A${RX} ${RY} 0 0 1 ${at(to)} L${at(to, DEPTH)} A${RX} ${RY} 0 0 0 ${at(from, DEPTH)} Z`;
}

// Clockwise wedge of the top face
function wedge(from: number, to: number): string {
  return `M${CX} ${CY} L${at(from)} A${RX} ${RY} 0 ${to - from > Math.PI ? 1 : 0} 1 ${at(to)} Z`;
}

export function DiskPie({ done, total, label }: { done: number; total: number; label: string }) {
  const share = total === 0 ? 0 : Math.min(done / total, 1);
  const percent = Math.round(share * 100);
  // Done starts at the back (12 o'clock) and runs clockwise; the front half shows the side wall
  const start = -Math.PI / 2;
  const end = start + 2 * Math.PI * share;
  return (
    <div className="w95-pie">
      <div className="w95-pie-figure">
        <svg className="w95-pie-chart" viewBox="0 0 80 50" role="img" aria-label={`${label}: ${percent} %`}>
          <path className="w95-pie-open-side" d={side(0, Math.PI)} />
          {end > 0 && <path className="w95-pie-done-side" d={side(0, Math.min(end, Math.PI))} />}
          <ellipse className="w95-pie-open" cx={CX} cy={CY} rx={RX} ry={RY} />
          {share >= 1 ? <ellipse className="w95-pie-done" cx={CX} cy={CY} rx={RX} ry={RY} /> : share > 0 && <path className="w95-pie-done" d={wedge(start, end)} />}
        </svg>
        <span className="w95-pie-caption">{percent} % done</span>
      </div>
      <dl className="w95-pie-legend">
        <div>
          <dt>
            <span className="w95-pie-swatch done" aria-hidden="true" />
            Done:
          </dt>
          <dd>{done}</dd>
        </div>
        <div>
          <dt>
            <span className="w95-pie-swatch open" aria-hidden="true" />
            Open:
          </dt>
          <dd>{Math.max(total - done, 0)}</dd>
        </div>
        <div className="w95-pie-total">
          <dt>Total:</dt>
          <dd>{total}</dd>
        </div>
      </dl>
    </div>
  );
}
