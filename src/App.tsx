import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { music, type Cue } from "./audio/music";
import { hushEffects, setAmbience, setPowered, sfx } from "./audio/sfx";
import { portfolio } from "./content/portfolio";
import { BREAKS_AFTER_ROUND, episodeTitle, finaleLook, prepareEpisode, SHOW_STATION, stations, titleLook } from "./game/episode";
import { gameReducer, initialState } from "./game/reducer";
import { summarize } from "./game/scoring";
import type { GameState, Phase } from "./game/types";
import { Credits } from "./screens/Credits";
import { FilmLeader, LEADER_MS } from "./screens/FilmLeader";
import { FinaleScreen } from "./screens/FinaleScreen";
import { ColorBars } from "./screens/OffAir";
import { QuestionScreen } from "./screens/QuestionScreen";
import { AdFilm, CommercialBreak } from "./screens/Sponsor";
import { TitleCard } from "./screens/TitleCard";
import { useShotClock } from "./screens/useShotClock";
import { prefersReducedMotion } from "./tv/reducedMotion";
import { Television, type Lamp } from "./tv/Television";

const SCENE_CHANGE_MS = 560;
const CHANNEL_FLICK_MS = 210;
const BREAK_STATIC_MS = 340;
const AD_CLICK_GUARD_MS = 350;
const WARM_UP_STATIC_MS = 620;
/** How long an answer's reaction holds before the next question. Wrong answers need time to read. */
const HOLD_RIGHT_MS = 800;
const HOLD_WRONG_MS = 1300;
const HOLD_REDUCED_MS = 1700;

/**
 * Scene changes happen in the static, like changing channels: the snow comes
 * up, the picture swaps while it's hidden, and the snow clears. `frame` is
 * what's on screen, which lags behind the game state during the change.
 */
function useSceneChange(state: GameState) {
  const [shown, setShown] = useState<Phase>(state.phase);
  const [tuning, setTuning] = useState(false);
  const lastFrame = useRef(state);
  const phase = state.phase;

  if (shown === phase) lastFrame.current = state;

  useEffect(() => {
    if (shown === phase) return;
    const hold = prefersReducedMotion() ? 0 : SCENE_CHANGE_MS;
    setTuning(true);
    sfx.static(0.4);
    const swap = setTimeout(() => setShown(phase), hold / 2);
    return () => clearTimeout(swap);
  }, [phase, shown]);

  useEffect(() => {
    if (!tuning || shown !== phase) return;
    const clear = setTimeout(() => setTuning(false), prefersReducedMotion() ? 0 : SCENE_CHANGE_MS / 2);
    return () => clearTimeout(clear);
  }, [tuning, shown, phase]);

  return { frame: lastFrame.current, tuning };
}

function windowTitle(frame: GameState): string {
  if (frame.phase === "playing") return `Round ${frame.index + 1} of ${frame.questions.length} · Who Knew?!`;
  if (frame.phase === "results") return "Final score · Who Knew?!";
  if (frame.phase === "credits") return `${portfolio.name} · ${portfolio.role}`;
  return "Who Knew?! A quiz show in full color";
}

/** A shareable link straight to the credits, for anyone with no time for a quiz. */
const startingState = (): GameState => (window.location.hash === "#credits" ? { phase: "credits" } : initialState);

export function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState, startingState);
  const { frame, tuning } = useSceneChange(state);

  // You arrive at a set that's switched off, unless you came straight for the credits.
  const [power, setPower] = useState(() => state.phase === "credits");
  const [warming, setWarming] = useState(false);
  useEffect(() => setPowered(power), [power]);
  const warmTimer = useRef(0);
  const [clockOn, setClockOn] = useState(true);
  const [dial, setDial] = useState(SHOW_STATION);
  const [flick, setFlick] = useState(false);
  const [adBreak, setAdBreak] = useState<number | null>(null);
  const flickTimer = useRef(0);
  const rollCredits = useRef<HTMLButtonElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const powerButton = useRef<HTMLButtonElement>(null);

  const flickChannel = useCallback((ms = CHANNEL_FLICK_MS) => {
    sfx.dial();
    if (prefersReducedMotion()) return;
    sfx.static(ms / 1000);
    setFlick(true);
    window.clearTimeout(flickTimer.current);
    flickTimer.current = window.setTimeout(() => setFlick(false), ms);
  }, []);

  const turnDial = (index: number) => {
    setDial(index);
    flickChannel();
  };

  const start = useCallback(() => {
    setDial(SHOW_STATION); // Start always finds the show.
    sfx.press();
    dispatch({ type: "START", shotClock: clockOn, questions: prepareEpisode() });
  }, [clockOn]);

  // The film leader and bumper play, then the show starts.
  const opening = state.phase === "opening";
  useEffect(() => {
    if (!opening || !power) return;
    const timer = setTimeout(() => dispatch({ type: "OPENED" }), prefersReducedMotion() ? 400 : LEADER_MS);
    return () => clearTimeout(timer);
  }, [opening, power]);

  const playing = frame.phase === "playing" ? frame : null;
  const clock = useShotClock(
    Boolean(playing?.shotClock && playing.beat === "asking" && power && !tuning && adBreak === null),
    playing ? `${playing.questions[playing.index]?.id}` : "",
    () => dispatch({ type: "TIMEOUT" }),
  );

  const choose = useCallback(
    (given: string) => {
      const active = frame.phase === "playing" ? frame : null;
      if (!active || active.beat !== "asking") return;
      // A click meant for the commercial mustn't land on the answer underneath it.
      if (performance.now() - breakEndedAt.current < AD_CLICK_GUARD_MS) return;
      sfx.key();
      dispatch({ type: "ANSWER", given, secondsLeft: active.shotClock ? clock.leftRef.current : null });
    },
    [frame, clock.leftRef],
  );

  const playedRound = playing?.beat === "revealed" ? playing.index + 1 : 0;
  // The picture lags the game during a scene change, so check the game itself: after
  // Leave, a late click on the old picture mustn't start a commercial.
  const stillPlaying = state.phase === "playing";
  const advance = useCallback(() => {
    if (!stillPlaying) return;
    const breakIndex = BREAKS_AFTER_ROUND.indexOf(playedRound);
    if (breakIndex >= 0) setAdBreak(breakIndex);
    dispatch({ type: "NEXT" });
  }, [playedRound, stillPlaying]);

  // Nothing outlives the game it belonged to.
  useEffect(() => {
    if (!stillPlaying) setAdBreak(null);
  }, [stillPlaying]);

  const breakEndedAt = useRef(0);
  const endBreak = useCallback(() => {
    breakEndedAt.current = performance.now();
    hushEffects(); // A skipped commercial takes its jingle and sound cues with it.
    setAdBreak(null);
    flickChannel(BREAK_STATIC_MS);
    // Back to the show: put focus back on the question.
    requestAnimationFrame(() => document.querySelector<HTMLElement>(".prompt")?.focus({ preventScroll: true }));
  }, [flickChannel]);

  // The answer's reaction plays, then the show moves on by itself.
  const revealedAnswers = playing?.beat === "revealed" ? playing.answers.length : 0;
  const revealedRight = playing?.answers.at(-1)?.isCorrect;
  useEffect(() => {
    if (!revealedAnswers || !power) return;
    const hold = prefersReducedMotion() ? HOLD_REDUCED_MS : revealedRight ? HOLD_RIGHT_MS : HOLD_WRONG_MS;
    const timer = setTimeout(advance, hold);
    return () => clearTimeout(timer);
  }, [revealedAnswers, revealedRight, power, advance]);

  // Every new round, the dial clicks over to the next channel.
  const round = playing?.index ?? 0;
  useEffect(() => {
    if (round > 0) flickChannel(BREAKS_AFTER_ROUND.includes(round) ? BREAK_STATIC_MS : CHANNEL_FLICK_MS);
  }, [round, flickChannel]);

  useEffect(() => {
    document.title = windowTitle(frame);
  }, [frame]);

  // The soundtrack follows the show, and changes at the top of the next bar.
  const roundNumber = playing ? playing.index + 1 : 0;
  const finalRound = playing ? playing.index + 1 === playing.questions.length : false;
  const onAir = frame.phase;
  const stationKind = stations[dial]?.kind;
  useEffect(() => {
    let cue: Cue | null = null;
    if (power && adBreak === null) {
      if (onAir === "setup" && stationKind === "show") cue = "title";
      if (onAir === "playing") cue = finalRound ? "final" : "quiz";
      if (onAir === "credits") cue = "outro";
    }
    music.set(cue, roundNumber);
    setAmbience(power && onAir === "setup" ? (stationKind === "snow" ? "snow" : stationKind === "bars" ? "tone" : null) : null);
  }, [power, adBreak, onAir, stationKind, finalRound, roundNumber]);

  // The band dips so the answer's sound lands. A wrong one takes the wind right out of it.
  const answered = playing?.beat === "revealed" ? (playing.answers.at(-1)?.isCorrect ? "right" : "wrong") : null;
  useEffect(() => {
    if (answered === "right") music.duck(0.55, 0.45);
    if (answered === "wrong") music.duck(0.25, 0.8);
  }, [answered, playing?.index]);

  // Focus Start when the title comes on, so Enter is always enough to begin.
  const onTitle = frame.phase === "setup";
  useEffect(() => {
    if (onTitle && !tuning && power) startButton.current?.focus({ preventScroll: true });
  }, [onTitle, tuning, power]);

  // Arriving at a dark set, Enter is enough to switch it on.
  useEffect(() => {
    if (!power && onTitle) powerButton.current?.focus({ preventScroll: true });
  }, [power, onTitle]);

  const answers = frame.phase === "playing" || frame.phase === "results" ? frame.answers : [];
  const { score: liveScore } = summarize(answers, answers.length);
  // The counter is hardware: it holds the final score through the credits.
  const heldScore = useRef(0);
  if (frame.phase === "playing" || frame.phase === "results") heldScore.current = liveScore;
  else if (frame.phase === "setup" || frame.phase === "opening") heldScore.current = 0;
  const score = heldScore.current;
  const last = answers.at(-1);
  const lamp: Lamp = playing?.beat === "revealed" && last ? (last.isCorrect ? "right" : "wrong") : null;

  const question = playing?.questions[playing.index];
  const chosen = playing?.beat === "revealed" ? last?.given : undefined;

  const station = stations[dial];
  const offChannel = frame.phase === "setup" && station?.kind !== "show";

  // The colour the picture throws into the room.
  const glow =
    adBreak !== null
      ? "#f5c21f"
      : lamp === "right"
      ? "#5fe06b"
      : lamp === "wrong"
        ? "#ef3a2a"
        : offChannel
          ? "#9a9c9e"
          : frame.phase === "setup"
            ? titleLook.a
            : frame.phase === "opening"
              ? "#b9b9b0"
              : frame.phase === "playing"
                ? (question?.look.a ?? titleLook.a)
                : frame.phase === "results"
                  ? finaleLook.a
                  : "#8a7a66";

  const togglePower = () => {
    window.clearTimeout(warmTimer.current);
    setPowered(!power);
    if (power) {
      sfx.powerOff();
      setPower(false);
      setWarming(false);
      return;
    }
    sfx.powerOn();
    setPower(true);
    if (prefersReducedMotion()) return;
    // The tube comes up through snow before it finds the picture.
    setWarming(true);
    warmTimer.current = window.setTimeout(() => setWarming(false), WARM_UP_STATIC_MS);
  };

  return (
    <Television
      power={power}
      onTogglePower={togglePower}
      tuning={tuning || flick || warming}
      snow={offChannel && station?.kind === "snow"}
      weak={offChannel && station?.kind === "bars"}
      glow={glow}
      dial={playing ? (SHOW_STATION + playing.index) % stations.length : dial}
      dialLocked={state.phase !== "setup" || !power}
      onDial={turnDial}
      seconds={clock.left}
      clockLive={Boolean(playing?.shotClock)}
      score={score}
      lamp={lamp}
      apron={
        <>
          {frame.phase === "setup" && !power && (
            <div className="apron__row">
              <p className="apron__status">
                <span className="engraved engraved--small">It’s 1968, and there’s nothing to do</span>
                <span>Go on. Turn on the set.</span>
              </p>
              <button type="button" className="quiet-button" onClick={() => { togglePower(); dispatch({ type: "CREDITS" }); }}>
                Skip to the credits
              </button>
              <button ref={powerButton} type="button" className="start start--waiting" onClick={togglePower}>
                Turn on
              </button>
            </div>
          )}

          {frame.phase === "setup" && power && (
            <form
              className="apron__row"
              onSubmit={(event) => {
                event.preventDefault();
                start();
              }}
            >
              <p className="apron__status">
                {station?.kind === "show" ? (
                  <>
                    <span className="engraved engraved--small">Tonight on Channel 4</span>
                    <span>{episodeTitle}</span>
                  </>
                ) : (
                  <>
                    <span className="engraved engraved--small">Channel {station?.number}</span>
                    <span>{station?.kind === "snow" ? "Nothing but snow." : station?.kind === "bars" ? "Off the air." : "Just the ads."} The show’s on 4.</span>
                  </>
                )}
              </p>
              <button
                type="button"
                className="quiet-button"
                aria-pressed={clockOn}
                onClick={() => {
                  sfx.key();
                  setClockOn(!clockOn);
                }}
              >
                Clock {clockOn ? "on" : "off"}
              </button>
              <button type="button" className="quiet-button" onClick={() => dispatch({ type: "CREDITS" })}>
                Skip to the credits
              </button>
              <button ref={startButton} className="start" type="submit">
                Start
              </button>
            </form>
          )}

          {frame.phase === "opening" && (
            <div className="apron__row apron__row--end">
              <button type="button" className="quiet-button" onClick={() => dispatch({ type: "OPENED" })}>
                Skip the intro
              </button>
            </div>
          )}

          {frame.phase === "playing" && question && (
            <div className="apron__row">
              {/* Hardware twins of the on-screen answers. The on-screen buttons are the accessible ones. */}
              <div className="keys keys--answers" aria-hidden="true">
                {question.options.map((option, i) => (
                  <button
                    key={option}
                    type="button"
                    tabIndex={-1}
                    className={`key key--press${chosen === option ? " key--down" : ""}`}
                    disabled={frame.beat !== "asking" || adBreak !== null || !power}
                    onClick={() => choose(option)}
                  >
                    <span className="key__cap">{i + 1}</span>
                  </button>
                ))}
              </div>
              {adBreak !== null ? (
                <button type="button" className="quiet-button" onClick={endBreak}>
                  Skip the ad
                </button>
              ) : (
                <button type="button" className="quiet-button" onClick={() => dispatch({ type: "LEAVE" })}>
                  Leave the show
                </button>
              )}
            </div>
          )}

          {frame.phase === "results" && (
            <div className="apron__row">
              <button type="button" className="quiet-button" onClick={start}>
                Play again
              </button>
              <button
                ref={rollCredits}
                type="button"
                className="start"
                onClick={() => {
                  sfx.press();
                  dispatch({ type: "CREDITS" });
                }}
              >
                Roll credits
              </button>
            </div>
          )}

          {frame.phase === "credits" && (
            <div className="apron__row">
              <button type="button" className="quiet-button" onClick={start}>
                Play the show
              </button>
              <a className="start start--link" href={portfolio.primaryLink.href} target="_blank" rel="noreferrer">
                {portfolio.primaryLink.label}
              </a>
            </div>
          )}
        </>
      }
    >
      {frame.phase === "setup" && station?.kind === "show" && <TitleCard dial={dial} />}
      {frame.phase === "setup" && station?.kind === "bars" && <ColorBars />}
      {frame.phase === "setup" && station?.kind === "ad" && power && <AdFilm key={station.sponsor} index={station.sponsor} loop />}
      {frame.phase === "opening" && <FilmLeader />}
      {frame.phase === "playing" && <QuestionScreen state={frame} paused={adBreak !== null || !power} onChoose={choose} onAdvance={advance} />}
      {frame.phase === "playing" && adBreak !== null && <CommercialBreak index={adBreak} paused={!power} onDone={endBreak} />}
      {frame.phase === "results" && (
        <FinaleScreen
          state={frame}
          power={power}
          onRevealed={() => rollCredits.current?.focus({ preventScroll: true })}
          onFinished={() => {
            // Not if you've just pressed Play again, while this picture is still on its way out.
            if (state.phase === "results") dispatch({ type: "CREDITS" });
          }}
        />
      )}
      {frame.phase === "credits" && <Credits />}
    </Television>
  );
}
