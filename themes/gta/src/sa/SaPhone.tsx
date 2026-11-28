import { useGame } from '../data/GameContext.js';

// Hand-drawn chunky phone from the preview: antenna, body, green display, keypad
function Cell() {
  return (
    <svg className="gta-sa-cell" viewBox="0 0 44 84" aria-hidden="true" focusable="false">
      <g stroke="#000" strokeWidth="3" strokeLinejoin="round">
        <rect x="27" y="2" width="6" height="18" rx="2" fill="#2b2f33" />
        <rect x="5" y="16" width="34" height="66" rx="6" fill="#3b4148" />
        <rect x="10" y="22" width="24" height="18" rx="2" fill="#9fd58a" />
      </g>
      <g fill="#c9d3dc">
        {[46, 55, 64].flatMap((y) => [10, 19, 28].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="6" height="5" />))}
      </g>
    </svg>
  );
}

// In-layout ringing phone; the role="status" wrapper stays mounted, Y/N keys live in GameProvider
export function SaPhone() {
  const { phone, answerPhone, dismissPhone } = useGame();
  const text = phone ? (phone.count === 1 ? 'New question' : `${phone.count} new questions`) : '';
  return (
    <div className="gta-sa-phone-live" role="status">
      {phone ? (
        <section className="gta-sa-phone" data-gta-part="phone" aria-label={`Call: ${text}`}>
          <Cell />
          <span className="gta-sa-phone-display">{text}</span>
          <div className="gta-sa-phone-actions">
            <button type="button" className="gta-sa-phone-answer" onClick={answerPhone}>
              <kbd>Y</kbd> Answer
            </button>
            <button type="button" className="gta-sa-phone-decline" onClick={dismissPhone}>
              <kbd>N</kbd> Decline
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
