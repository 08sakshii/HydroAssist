export default function ApiError({ error }) {
  return (
    <div className="p-8 max-w-2xl mx-auto">
      <div className="card p-6 border-l-4 border-l-over">
        <h2 className="text-lg font-semibold text-ink">API not reachable</h2>
        <p className="text-sm text-muted mt-2">{error}</p>
        <p className="text-xs text-muted mt-4">
          Make sure the backend is running on{" "}
          <code className="bg-subtle px-1.5 py-0.5 rounded">
            http://localhost:8000
          </code>
          .
        </p>
        <button
          onClick={() => window.location.reload()}
          className="btn-primary mt-4">
          Retry
        </button>
      </div>
    </div>
  );
}
