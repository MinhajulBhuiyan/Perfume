"use client";

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="card p-6">
      <p className="text-danger">Something went wrong. The Google Sheet may be unreachable.</p>
      <button type="button" onClick={reset} className="btn mt-4">
        Try again
      </button>
    </div>
  );
}
