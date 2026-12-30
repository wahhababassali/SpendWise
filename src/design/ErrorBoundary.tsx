import { Component, type ReactNode } from "react";

/** A render error or a page that failed to download ends here, not on a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="auth" role="alert">
        <h1>Something went wrong</h1>
        <p>This page couldn't be shown. Check your connection, then reload.</p>
        <button className="btn" onClick={() => location.reload()}>Reload</button>
      </main>
    );
  }
}
