import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell section-pad flex min-h-[50svh] flex-col items-center justify-center text-center">
      <h1 className="type-h1">404</h1>
      <p className="mt-4 text-muted-foreground">This page could not be found.</p>
      <Link href="/" className="btn btn-solid mt-8">Back to home</Link>
    </div>
  );
}
