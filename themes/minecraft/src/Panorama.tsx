// Title-screen backdrop: 6 panorama images as a slowly spinning cube; no assets = gradient shows
const FACES = ['front', 'right', 'back', 'left', 'top', 'bottom'] as const;

export function Panorama() {
  return (
    <div className="mc-panorama" aria-hidden="true">
      <div className="mc-panorama-cube">
        {FACES.map((face) => (
          <div key={face} className={`mc-panorama-face mc-panorama-face--${face}`} />
        ))}
      </div>
    </div>
  );
}
