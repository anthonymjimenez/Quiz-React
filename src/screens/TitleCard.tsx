import { episodeTitle, stations, titleLook } from "../game/episode";
import type { Look } from "../game/types";
import { Ground } from "./Ground";
import { Motif } from "./Motif";

export const lookStyle = (look: Look) => ({ "--a": look.a, "--b": look.b, "--deep": look.deep }) as React.CSSProperties;

/** The station ident: what's on Channel 4 tonight. */
export function TitleCard({ dial }: { dial: number }) {
  return (
    <div className="ident" data-pattern={titleLook.pattern} style={lookStyle(titleLook)}>
      <Ground />
      <div className="ident__plate">
        <p className="ident__station">WKNW · Channel {stations[dial]?.number}</p>
        <h1 className="logo" aria-label="Who Knew?!">
          Who Knew?!
        </h1>
        <p className="ident__strap">America’s most judgmental quiz show</p>
      </div>
      <div className="ident__tonight">
        <span className="ident__motif">
          <Motif />
        </span>
        <div>
          <p className="ident__label">Tonight, in full color</p>
          <p className="ident__category">{episodeTitle}</p>
        </div>
      </div>
    </div>
  );
}
