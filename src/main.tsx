import "@fontsource-variable/fraunces/full";
import "@fontsource-variable/fraunces/full-italic";
import "@fontsource-variable/jost";
import "./styles/base.css";
import "./styles/room.css";
import "./styles/cabinet.css";
import "./styles/tube.css";
import "./styles/picture.css";
import "./styles/show.css";
import "./styles/set.css";
import "./styles/broadcast.css";
import "./styles/portable.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ErrorBoundary } from "./ErrorBoundary";
import { loadArt } from "./broadcast/art";
import { loadMaterials } from "./tv/materials";
import { initialQuality } from "./tv/quality";

// Decide how heavy the picture can be before anything paints.
initialQuality();
const materials = loadMaterials();
const marsArt = loadArt();

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

/**
 * The station's "Please stand by" card (in index.html) stays up until the room is
 * fully built: the type, the materials, and two painted frames of the set. Then it
 * fades, so the first thing you see is already smooth.
 */
async function standDown() {
  const card = document.getElementById("standby");
  if (!card) return;
  await Promise.race([
    Promise.all([materials, marsArt, document.fonts.ready]).then(nextFrame).then(nextFrame),
    new Promise((resolve) => setTimeout(resolve, 8000)),
  ]);
  card.classList.add("gone");
  card.addEventListener("transitionend", () => card.remove(), { once: true });
  setTimeout(() => card.remove(), 1200);
}
void standDown();
