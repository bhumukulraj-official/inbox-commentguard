"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" tabIndex={-1} className="narrow">
      <div className="auth-card">
        <h1>Something went wrong</h1>
        <p role="alert" className="error-summary">
          This page could not be loaded. Nothing was changed.
        </p>
        <button type="button" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}
