import { useEffect, useRef, useState } from "react";

/** One split-flap digit: the old top half falls, revealing the new one behind it. */
function Flap({ value }: { value: string }) {
  const previous = useRef(value);
  const old = previous.current;
  useEffect(() => {
    previous.current = value;
  }, [value]);

  return (
    <span className="flap">
      <span className="flap__half flap__half--top">
        <span>{value}</span>
      </span>
      <span className="flap__half flap__half--bottom">
        <span>{old}</span>
      </span>
      {old !== value && (
        <span key={value} className="flap__falling">
          <span className="flap__half flap__half--top flap__half--fall-top">
            <span>{old}</span>
          </span>
          <span className="flap__half flap__half--bottom flap__half--fall-bottom">
            <span>{value}</span>
          </span>
        </span>
      )}
    </span>
  );
}

/** A late-60s flip alarm clock, telling the real time. */
export function AlarmClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hours = String(now.getHours() % 12 || 12).padStart(2, " ");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  const afternoon = now.getHours() >= 12;

  return (
    <div className="alarm" role="img" aria-label={`An alarm clock reading ${now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`}>
      <div className="alarm__glow" />
      <div className="alarm__body">
        <span className="alarm__snooze" />
        <div className="alarm__window">
          <div className="alarm__group">
            <Flap value={hours.charAt(0).trim()} />
            <Flap value={hours.charAt(1)} />
          </div>
          <div className="alarm__group">
            <Flap value={minutes.charAt(0)} />
            <Flap value={minutes.charAt(1)} />
          </div>
          <div className="alarm__group alarm__group--small">
            <Flap value={seconds.charAt(0)} />
            <Flap value={seconds.charAt(1)} />
          </div>
        </div>
        <div className="alarm__plate">
          <span className={afternoon ? "" : "alarm__lit"}>AM</span>
          <span className={afternoon ? "alarm__lit" : ""}>PM</span>
          <span className="alarm__set">
            <i />
            Alarm
          </span>
        </div>
      </div>
      <span className="alarm__foot" />
      <span className="alarm__foot alarm__foot--right" />
    </div>
  );
}
