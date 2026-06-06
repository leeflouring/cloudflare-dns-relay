import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

type FieldProps = {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
};

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: FieldProps): React.ReactElement {
  return (
    <div className="grid gap-2">
      <label
        htmlFor={htmlFor}
        className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]"
      >
        {label}
      </label>
      {children}
      {error === undefined ? null : (
        <p className="text-xs text-[var(--danger)]">{error}</p>
      )}
      {hint === undefined ? null : (
        <p className="text-xs leading-5 text-[var(--ink-faint)]">{hint}</p>
      )}
    </div>
  );
}

export function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>): React.ReactElement {
  return (
    <input
      className={`min-h-11 w-full rounded-md border border-[var(--line-strong)] bg-[var(--canvas)] px-3 py-2 font-mono text-sm text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--ink-faint)] focus:border-[var(--orange)] focus:ring-1 focus:ring-[var(--orange)] disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

export function Select({
  className = "",
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>): React.ReactElement {
  return (
    <select
      className={`min-h-11 w-full rounded-md border border-[var(--line-strong)] bg-[var(--canvas)] px-3 py-2 font-mono text-sm text-[var(--ink)] outline-none transition-colors focus:border-[var(--orange)] focus:ring-1 focus:ring-[var(--orange)] disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

export function Textarea({
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>): React.ReactElement {
  return (
    <textarea
      className={`min-h-24 w-full resize-y rounded-md border border-[var(--line-strong)] bg-[var(--canvas)] px-3 py-2 font-mono text-sm text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--ink-faint)] focus:border-[var(--orange)] focus:ring-1 focus:ring-[var(--orange)] disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
