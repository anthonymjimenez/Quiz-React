import { showClock } from "./game/timeline";
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { music, type Cue } from "./audio/music";
import { hushEffects, setPowered, sfx } from "./audio/sfx";
import { portfolio } from "./content/portfolio";
import { openingSponsor } from "./content/sponsor";
import { BREAKS_AFTER_ROUND, sponsors, finaleLook, prepareEpisode, SHOW_STATION, stations, titleLook } from "./game/episode";
import { gameReducer, initialState } from "./game/reducer";
import { currentStreak, ratingFor, streakMultiplier, summarize } from "./game/scoring";
import type { GameState, Phase, PlayingState } from "./game/types";
import { loadArt } from "./broadcast/art";
import { adScene } from "./broadcast/ads";
import { BILLBOARD_MS, billboardScene } from "./broadcast/billboard";
import type { Scene } from "./broadcast/paint";
import { finaleScene, leaderScene, slateScene, titleScene } from "./broadcast/scenes";
import { channelScene, creditsScene } from "./broadcast/network";
import { studioScene } from "./broadcast/studio";
import { Credits } from "./screens/Credits";
import { FilmLeader, LEADER_MS } from "./screens/FilmLeader";
import { FinaleScreen } from "./screens/FinaleScreen";
import { LATE_REVEAL_MS, QuestionScreen } from "./screens/QuestionScreen";
import { type BreakPart, CommercialBreak } from "./screens/Sponsor";
import { useShotClock } from "./screens/useShotClock";
import { prefersReducedMotion } from "./tv/reducedMotion";
import { lavaLamp } from "./tv/LavaLamp";
import { Television, type Lamp } from "./tv/Television";

const SCENE_CHANGE_MS = 560;
const CHANNEL_FLICK_MS = 210;
const BREAK_STATIC_MS = 340;
const AD_CLICK_GUARD_MS = 90;
const WARM_UP_STATIC_MS = 620;
/** An answer locks in, with a relay click, before the board gives its verdict. */
const LOCK_MS = 780;
const LOCK_REDUCED_MS = 300;
/** How long the verdict holds before the next question. A miss needs time to show the right answer. */
const HOLD_RIGHT_MS = 2100;
const HOLD_WRONG_MS = 2700;
const HOLD_REDUCED_MS = 2600;

export type Stage = "asking" | "locked" | "verdict";

/**
 * The game records an answer at once, but the show takes a breath: the answer
 * locks in with a relay click, then the verdict lands. Running out of time needs
 * no suspense, so it goes straight to the verdict.
 */
function useStage(playing: PlayingState | null): Stage {
  const answered = playing?.beat === "revealed" ? playing.answers.length : 0;
  const timedOut = playing?.beat === "revealed" && playing.answers.at(-1)?.given === null;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!answered) { setShown(0); return; }
    if (timedOut) return;
    const timer = showClock.after(() => setShown(answered), prefersReducedMotion() ? LOCK_REDUCED_MS : LOCK_MS);
    return () => timer();
  }, [answered, timedOut]);
  if (!answered) return "asking";
  return timedOut || shown === answered ? "verdict" : "locked";
}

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
    const swap = showClock.after(() => setShown(phase), hold / 2);
    return () => swap();
  }, [phase, shown]);

  useEffect(() => {
    if (!tuning || shown !== phase) return;
    const clear = showClock.after(() => setTuning(false), prefersReducedMotion() ? 0 : SCENE_CHANGE_MS / 2);
    return () => clear();
  }, [tuning, shown, phase]);

  return { frame: lastFrame.current, tuning };
}

function windowTitle(frame: GameState): string {
  if (frame.phase === "playing") return `Round ${frame.index + 1} of ${frame.questions.length} · Pimm’s Quiz`;
  if (frame.phase === "results") return "Final score · Pimm’s Quiz";
  if (frame.phase === "credits") return `${portfolio.name} · ${portfolio.role}`;
  return "Pimm’s Quiz · Live from Mars, in full color";
}

/** When something began: the moment its key first showed up. Scenes time themselves from it. */
function useSince(key: string, now = showClock.now): number {
  const mark = useRef({ key: "", at: 0 });
  if (mark.current.key !== key) mark.current = { key, at: now() };
  return mark.current.at;
}

/** A shareable link straight to the credits, for anyone with no time for a quiz. */
const startingState = (): GameState => (window.location.hash === "#credits" ? { phase: "credits" } : initialState);

export function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState, startingState);
  const { frame, tuning } = useSceneChange(state);

  const [power, setPower] = useState(true);
  const [warming, setWarming] = useState(false);
  useEffect(() => setPowered(power), [power]);
  const warmTimer = useRef(0);
  const [clockOn, setClockOn] = useState(true);
  const [dial, setDial] = useState(SHOW_STATION);
  const [flick, setFlick] = useState(false);
  const station = stations[dial]!;
  const offChannel = dial !== SHOW_STATION;
  const watching = power && !offChannel;
  const [hidden, setHidden] = useState(document.hidden);
  const paused = !watching || hidden || flick || warming;
  useLayoutEffect(() => {
    showClock.pause(paused);
  }, [paused]);
  useEffect(() => {
    const visibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, []);
  useEffect(() => () => {
    clearTimeout(flickTimer.current);
    clearTimeout(warmTimer.current);
  }, []);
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
    if (index === dial) return;
    hushEffects();
    setDial(index);
    if (power) flickChannel();
  };

  // Each episode is brought to you by one sponsor, picked when it starts.
  const sponsor = useRef(Math.floor(Math.random() * sponsors.length));
  const episode = useRef(0);
  const start = useCallback(() => {
    sponsor.current = (sponsor.current + 1) % sponsors.length;
    setDial(SHOW_STATION); // Start always finds the show.
    sfx.press();
    dispatch({ type: "START", shotClock: clockOn, questions: prepareEpisode(episode.current++) });
    if (episode.current > 1) dispatch({ type: "OPENED" });
  }, [clockOn]);

  // Keep the first broadcast intact. A replay goes directly to a fresh question set.
  const opening = frame.phase === "opening" && state.phase === "opening";
  useEffect(() => {
    if (!opening) return;
    const timer = showClock.after(() => dispatch({ type: "OPENED" }), prefersReducedMotion() ? 400 : LEADER_MS + BILLBOARD_MS);
    return () => timer();
  }, [opening]);

  const playing = frame.phase === "playing" ? frame : null;
  const stage = useStage(playing);
  const round = playing?.index ?? 0;
  const clock = useShotClock(
    Boolean(playing?.shotClock && playing.beat === "asking" && !paused && !tuning && adBreak === null),
    playing ? `${playing.questions[playing.index]?.id}` : "",
    () => dispatch({ type: "TIMEOUT" }),
  );

  const choose = useCallback(
    (given: string) => {
      const active = frame.phase === "playing" ? frame : null;
      if (paused || adBreak !== null || !active || active.beat !== "asking") return;
      // A click meant for the commercial mustn't land on the answer underneath it.
      if (showClock.now() - breakEndedAt.current < AD_CLICK_GUARD_MS) return;
      sfx.key();
      dispatch({ type: "ANSWER", given, secondsLeft: active.shotClock ? clock.leftRef.current : null });
    },
    [frame, clock.leftRef, paused, adBreak],
  );

  const playedRound = playing?.beat === "revealed" ? playing.index + 1 : 0;
  // The picture lags the game during a scene change, so check the game itself: after
  // Leave, a late click on the old picture mustn't start a commercial.
  const stillPlaying = state.phase === "playing";
  const advance = useCallback(() => {
    if (!stillPlaying) return;
    if (BREAKS_AFTER_ROUND.includes(playedRound)) setAdBreak(sponsor.current);
    dispatch({ type: "NEXT" });
  }, [playedRound, stillPlaying]);

  // Nothing outlives the game it belonged to.
  useEffect(() => {
    if (!stillPlaying) setAdBreak(null);
  }, [stillPlaying]);

  const breakEndedAt = useRef(-Infinity);
  const endBreak = useCallback(() => {
    breakEndedAt.current = showClock.now();
    hushEffects(); // Stop any remaining product effects when the viewer skips.
    setAdBreak(null);
    flickChannel(BREAK_STATIC_MS);
  }, [flickChannel]);

  // The answer locks in, the verdict plays, then the show moves on by itself.
  const revealedAnswers = playing?.beat === "revealed" ? playing.answers.length : 0;
  const lastAnswer = playing?.answers.at(-1);
  const revealedRight = lastAnswer?.isCorrect;
  const verdictIn = stage === "verdict";
  useEffect(() => {
    if (!revealedAnswers || !verdictIn) return;
    const hold = prefersReducedMotion() ? HOLD_REDUCED_MS : revealedRight ? HOLD_RIGHT_MS : HOLD_WRONG_MS;
    const timer = showClock.after(advance, hold);
    return () => timer();
  }, [revealedAnswers, revealedRight, verdictIn, advance]);

  // The music recedes for the relay and the verdict.
  const streakNow = playing ? currentStreak(playing.answers) : 0;
  useEffect(() => {
    if (!revealedAnswers || stage !== "locked") return;
    sfx.lockIn();
    music.lockIn();
    // Only the answer itself matters here.
  }, [revealedAnswers, stage === "locked"]);
  useEffect(() => {
    if (!revealedAnswers || !verdictIn || !lastAnswer) return;
    if (lastAnswer.isCorrect) sfx.correct(streakNow);
    else if (lastAnswer.given === null) sfx.timeUp();
    else sfx.wrong();
    music.verdict(lastAnswer.isCorrect);
    if (lastAnswer.points > 0) sfx.tally(Math.round(lastAnswer.points / 30), 0.85);
    lavaLamp.kick(lastAnswer.isCorrect ? "right" : "wrong");
    // One verdict per answer.
  }, [revealedAnswers, verdictIn]);

  // A new question: the latched key springs back up.
  useEffect(() => {
    if (round > 0) sfx.keyUp();
  }, [round]);

  useEffect(() => {
    document.title = offChannel ? `CH ${station.number} · ${station.title} · KMRS` : windowTitle(frame);
  }, [frame, offChannel, station]);

  const finalRound = playing && playing.index + 1 === playing.questions.length;
  let cue: Cue | null = null;
  if (power) {
    if (offChannel) cue = station.kind === "camera" || station.kind === "wire" ? "quiz" : "ad";
    else if (adBreak !== null) cue = "ad";
    else if (frame.phase === "playing") cue = finalRound ? "final" : "quiz";
    else if (frame.phase === "results" || frame.phase === "credits") cue = "outro";
    else cue = "title";
  }
  useEffect(() => { music.set(cue); }, [cue]);

  // Make room for the last five ticks.
  const asking = playing?.beat === "asking" && Boolean(playing.shotClock) && adBreak === null && watching;
  useEffect(() => {
    music.pressure(asking ? Math.max(0, Math.min(1, (6 - clock.left) / 5)) : 0);
  }, [asking, clock.left, cue]);

  // Focus Start when the title comes on, so Enter is always enough to begin.
  const onTitle = frame.phase === "setup";
  useEffect(() => {
    if (onTitle && !tuning && watching && !document.activeElement?.closest(".dial")) startButton.current?.focus({ preventScroll: true });
  }, [onTitle, tuning, watching]);

  // Arriving at a dark set, Enter is enough to switch it on.
  useEffect(() => {
    if (!power && onTitle) powerButton.current?.focus({ preventScroll: true });
  }, [power, onTitle]);

  const answers = frame.phase === "playing" || frame.phase === "results" ? frame.answers : [];
  // The board only pays out once the verdict is in.
  const paid = stage === "locked" ? answers.slice(0, -1) : answers;
  const { score: liveScore } = summarize(paid, paid.length);
  // The counter is hardware: it holds the final score through the credits.
  const heldScore = useRef(0);
  if (frame.phase === "playing" || frame.phase === "results") heldScore.current = liveScore;
  else if (frame.phase === "setup" || frame.phase === "opening") heldScore.current = 0;
  const score = heldScore.current;
  const last = answers.at(-1);
  const lamp: Lamp = playing?.beat === "revealed" && last && stage === "verdict" ? (last.isCorrect ? "right" : "wrong") : null;

  const question = playing?.questions[playing.index];
  const chosen = playing?.beat === "revealed" ? last?.given : undefined;

  // The colour the picture throws into the room. It only changes with the scene, which
  // repaints the room's big soft lights; the answer's own flashes of colour are separate
  // pre-lit layers that just fade in and out (see Television).
  const glow = offChannel ? station.glow : adBreak !== null ? "#f5c21f"
    : onTitle ? titleLook.a : opening ? "#b9b9b0" : question?.look.a ?? (frame.phase === "results" ? finaleLook.a : "#8a7a66");

  // ---------- What's on the air ----------
  const [focus, setFocus] = useState<number | null>(null);
  const focusOption = useCallback((index: number | null) => setFocus(index), []);
  const [breakPart, setBreakPart] = useState<{ part: BreakPart; at: number } | null>(null);
  const onBreakPart = useCallback((part: BreakPart, at: number) => setBreakPart({ part, at }), []);
  useEffect(() => {
    if (adBreak === null) setBreakPart(null);
  }, [adBreak]);
  const stageAt = useSince(`${frame.phase}-${playing?.index ?? -1}-${stage}`);
  const shownAt = useSince(`${frame.phase}-${playing?.index ?? -1}-${adBreak}`);
  const phaseAt = useSince(frame.phase);
  const channelAt = useSince(String(dial), () => performance.now());
  // A direct #credits visit can reach the cast before the portraits and fonts arrive.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    Promise.all([loadArt(), document.fonts.ready]).then(() => {
      if (mounted) setReady(true);
    });
    return () => { mounted = false; };
  }, []);
  const [card, setCard] = useState(0);
  useEffect(() => {
    if (frame.phase !== "credits") { setCard(0); return; }
    if (card < 2) return showClock.after(() => setCard(card + 1), 3600);
  }, [frame.phase, card]);

  let scene: Scene;
  if (offChannel) {
    scene = channelScene(station, channelAt);
  } else if (frame.phase === "setup") {
    scene = titleScene(station.number);
  } else if (frame.phase === "opening") {
    // One scene for the whole opening, handing over from the leader to the sponsor on its own clock.
    const leader = leaderScene(phaseAt);
    const billboard = billboardScene(phaseAt + LEADER_MS);
    scene = { id: `opening-${phaseAt}`, draw: (ctx, w, h, now) => (now - phaseAt < LEADER_MS ? leader : billboard).draw(ctx, w, h, now) };
  } else if (frame.phase === "playing" && adBreak !== null) {
    scene = !breakPart ? slateScene("in", phaseAt) : breakPart.part === "film" ? adScene(adBreak, breakPart.at) : slateScene(breakPart.part, breakPart.at);
  } else if (frame.phase === "playing" && question) {
    scene = studioScene({
      question,
      round: frame.index + 1,
      rounds: frame.questions.length,
      answers: frame.answers,
      stage,
      stageAt,
      shownAt,
      focus,
      multiplier: streakMultiplier(currentStreak(frame.answers) + 1),
      lateMs: LATE_REVEAL_MS,
    });
  } else if (frame.phase === "results") {
    const summary = summarize(frame.answers, frame.questions.length);
    scene = finaleScene(summary.score, summary.correct, summary.total, ratingFor(summary.percent), phaseAt);
  } else if (frame.phase === "credits") {
    scene = creditsScene(card, ready);
  } else {
    scene = titleScene(4);
  }

  const broadcast: Scene = offChannel ? scene : {
    id: scene.id,
    draw: (ctx, w, h) => scene.draw(ctx, w, h, showClock.now()),
  };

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
      scene={broadcast}
      power={power}
      onTogglePower={togglePower}
      tuning={(watching && tuning) || flick || warming}
      quiet={frame.phase !== "setup" || offChannel}
      glow={glow}
      dial={dial}
      onDial={turnDial}
      seconds={clock.left}
      clockLive={Boolean(playing?.shotClock && adBreak === null)}
      score={score}
      lamp={watching ? lamp : null}
      stage={watching && playing ? stage : "asking"}
      apron={
        <>
          {!power && (
            <div className="apron__row">
              <p className="apron__status">
                <span className="engraved engraved--small">Sol 1968. Another quiet night on Mars</span>
                <span>Go on. Turn on the set.</span>
              </p>
              {onTitle && !offChannel && <button type="button" className="quiet-button" onClick={() => { togglePower(); dispatch({ type: "CREDITS" }); }}>
                Credits
              </button>}
              <button ref={powerButton} type="button" className="start start--waiting" onClick={togglePower}>
                Turn on
              </button>
            </div>
          )}

          {power && offChannel && (
            <div className="apron__row apron__row--channel">
              <p className="apron__status" role="status">
                <span className="engraved engraved--small">CH {station.number} · {station.title}</span>
                <span>{onTitle ? "KMRS • Ares Station" : playing ? `Quiz paused · Round ${round + 1}` : "Channel 4 paused"}</span>
              </p>
              {station.kind === "trailer" ? <a className="quiet-button" href={openingSponsor.url} target="_blank" rel="noreferrer">Play Mars ↗</a>
              : <button type="button" className="quiet-button" onClick={() => turnDial((dial + 1) % stations.length)}>Next CH</button>}
              <button type="button" className="start" onClick={() => turnDial(SHOW_STATION)}>{onTitle ? "Quiz" : "Resume"} · 4</button>
            </div>
          )}
          {frame.phase === "setup" && watching && (
            <form
              className="apron__row"
              onSubmit={(event) => {
                event.preventDefault();
                start();
              }}
            >
              <p className="apron__status">
                <span className="engraved engraved--small">Channel 4  ·  4 rounds</span>
                <span>Turn the dial for more TV</span>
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
              <a className="quiet-button" href={openingSponsor.url} target="_blank" rel="noreferrer">Mars game ↗</a>
              <button ref={startButton} className="start" type="submit">
                Play quiz
              </button>
            </form>
          )}

          {watching && frame.phase === "opening" && (
            <div className="apron__row apron__row--intro">
              <a className="quiet-button" href={openingSponsor.url} target="_blank" rel="noreferrer">{openingSponsor.name.join(" ")}</a>
              <button type="button" className="quiet-button" onClick={() => dispatch({ type: "OPENED" })}>
                Skip intro
              </button>
            </div>
          )}

          {watching && frame.phase === "playing" && question && (
            <div className="apron__row">
              {/* Hardware twins of the on-screen answers. The on-screen buttons are the accessible ones. */}
              <div className="keys keys--answers" aria-hidden="true">
                {question.options.map((option, i) => (
                  <button
                    key={option}
                    type="button"
                    tabIndex={-1}
                    className={`key key--press${chosen === option ? ` key--down${stage === "verdict" ? (last?.isCorrect ? " key--right" : " key--wrong") : ""}` : ""}`}
                    disabled={frame.beat !== "asking" || adBreak !== null || paused}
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

          {watching && frame.phase === "results" && (
            <div className="apron__row">
              <button type="button" className="quiet-button" onClick={start}>
                Play again
              </button>
              <button
                ref={rollCredits}
                type="button"
                className="quiet-button"
                onClick={() => {
                  sfx.press();
                  dispatch({ type: "CREDITS" });
                }}
              >
                Credits
              </button>
              <GameLink />
            </div>
          )}

          {watching && frame.phase === "credits" && (
            <div className="apron__row">
              <button type="button" className="quiet-button" onClick={start}>
                Replay
              </button>
              <a className="quiet-button" href={portfolio.primaryLink.href} target="_blank" rel="noreferrer">
                GitHub ↗
              </a>
              <GameLink />
            </div>
          )}
        </>
      }
    >
      {offChannel && <div className="controls">
        <p className="sr-only" role="status">Channel {station.number}. {station.title}. {onTitle ? "Quiz on 4" : "Quiz paused on 4"}</p>
        {station.kind === "trailer" && <a className="sponsor-hit" href={openingSponsor.url} aria-label="Play The Last Dev Team on Mars" target="_blank" rel="noreferrer" />}
      </div>}
      <div hidden={!watching} inert={!watching}>
      {opening && <FilmLeader />}
      {frame.phase === "playing" && adBreak === null && <QuestionScreen state={frame} stage={stage} paused={paused} onChoose={choose} onAdvance={advance} onFocusOption={focusOption} />}
      {frame.phase === "playing" && adBreak !== null && <CommercialBreak index={adBreak} paused={paused} onDone={endBreak} onPart={onBreakPart} />}
      {frame.phase === "results" && (
        <FinaleScreen
          state={frame}
          onRevealed={() => rollCredits.current?.focus({ preventScroll: true })}
          onFinished={() => {
            // Not if you've just pressed Play again, while this picture is still on its way out.
            if (state.phase === "results") dispatch({ type: "CREDITS" });
          }}
        />
      )}
      {frame.phase === "credits" && <Credits />}
      </div>
    </Television>
  );
}


function GameLink() {
  return <a className="start start--link" href={openingSponsor.url} target="_blank" rel="noreferrer">Play Mars ↗</a>;
}
