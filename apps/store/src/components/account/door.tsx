/** A page before the login: a title, a few words and a form. */
export function Door({ title, about, children }: { title: string; about?: string; children: React.ReactNode }) {
  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <div className="mx-auto max-w-md">
        <h1 className="type-h1">{title}</h1>
        {about && <p className="type-body mt-4">{about}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
