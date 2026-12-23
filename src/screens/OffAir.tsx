const BARS = ["#c4c4c4", "#c4c41c", "#1cc4c4", "#1cc41c", "#c41cc4", "#c41c1c", "#1c1cc4"];

/** Color bars, the way a station would go dark between shows. */
export function ColorBars() {
  return (
    <div className="testcard" aria-hidden="true">
      <div className="testcard__bars">
        {BARS.map((color) => (
          <span key={color} style={{ background: color }} />
        ))}
      </div>
      <div className="testcard__low">
        {[...BARS].reverse().map((color, i) => (
          <span key={color} style={{ background: i % 2 ? "#111" : color }} />
        ))}
      </div>
      <p className="testcard__plate">Please stand by</p>
    </div>
  );
}
