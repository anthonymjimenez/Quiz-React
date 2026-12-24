import { expect, it } from "vitest";
import { studioLayout } from "./studio";

it("keeps touch targets on the board and separate in both orientations", () => {
  for (const [w, h] of [[288, 356], [342, 440], [350, 610], [345, 288], [550, 340], [512, 416]] as const) {
    const { board, glass, answers, gap } = studioLayout(w, h);
    expect(answers).toHaveLength(4);
    for (const [i, r] of answers.entries()) {
      expect(r.y - gap / 2).toBeGreaterThan(glass.y + glass.h);
      expect(r.y + r.h + gap / 2).toBeLessThan(board.y + board.h);
      for (const next of answers.slice(i + 1)) {
        expect(r.x + r.w <= next.x || r.y + r.h + gap <= next.y + .001).toBe(true);
      }
    }
  }
});
