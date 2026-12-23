import { Component, type ReactNode } from "react";

/** If anything ever goes wrong, the set shows a stand-by card rather than a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="stand-by" role="alert">
        <p className="stand-by__title">Please stand by</p>
        <p>We’re experiencing technical difficulties.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
      </div>
    );
  }
}
