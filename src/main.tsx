import "@fontsource-variable/fraunces/full";
import "@fontsource-variable/fraunces/full-italic";
import "@fontsource-variable/jost";
import "./styles/base.css";
import "./styles/room.css";
import "./styles/cabinet.css";
import "./styles/tube.css";
import "./styles/picture.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ErrorBoundary } from "./ErrorBoundary";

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
