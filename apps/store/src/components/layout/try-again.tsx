"use client";

/** Shown when the database cannot be reached. */
export function TryAgain() {
  return (
    <div role="alert" className="shell section-pad flex min-h-[50svh] flex-col items-center justify-center text-center">
      <h1 className="type-h1">Please try again</h1>
      <p className="mt-4 text-muted-foreground">The shop could not load just now.</p>
      <button type="button" onClick={() => location.reload()} className="btn btn-solid mt-8">Try again</button>
    </div>
  );
}
