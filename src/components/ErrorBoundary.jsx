import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Render error:", error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, fontFamily: "system-ui, sans-serif" }}>
          <h2 style={{ color: "#b91c1c", marginBottom: 8 }}>
            Something crashed while rendering
          </h2>
          <p style={{ marginBottom: 12 }}>
            Copy the message below and send it for debugging.
          </p>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              background: "#f1f5f9",
              padding: 12,
              borderRadius: 8,
              fontSize: 12,
            }}>
            {String(this.state.error?.stack || this.state.error)}
          </pre>
          <button
            onClick={() => this.setState({ error: null })}
            style={{ marginTop: 12, padding: "6px 12px" }}>
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
