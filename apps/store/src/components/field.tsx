type Props = { id: string; label: string; value: string; onChange: (value: string) => void; error?: string; hint?: string; type?: string; autoComplete?: string; className?: string };

/** One text field with its name, and what is wrong with it. The name says when it is optional. */
export function Field({ id, label, value, onChange, error, hint, type = "text", autoComplete, className }: Props) {
  return (
    <div className={className}>
      <label htmlFor={id} className="type-small mb-1.5 block font-medium">{label}</label>
      <input
        id={id}
        name={id}
        type={type}
        autoComplete={autoComplete}
        required={!label.includes("optional")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className="field w-full"
      />
      {error ? <p id={`${id}-error`} className="type-small mt-1.5 font-medium text-primary">{error}</p> : hint && <p id={`${id}-hint`} className="type-small mt-1.5 text-muted-foreground">{hint}</p>}
    </div>
  );
}
