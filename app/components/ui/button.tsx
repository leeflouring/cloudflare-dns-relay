import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "default" | "compact" | "icon";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "border-[var(--orange)] bg-[var(--orange)] text-[#1a160f] hover:bg-[var(--orange-bright)]",
  secondary:
    "border-[var(--line-strong)] bg-[var(--panel-raised)] text-[var(--ink)] hover:border-[var(--orange)]",
  ghost:
    "border-transparent bg-transparent text-[var(--ink-muted)] hover:bg-[var(--panel-raised)] hover:text-[var(--ink)]",
  danger:
    "border-[var(--danger)] bg-transparent text-[var(--danger)] hover:bg-[color-mix(in_srgb,var(--danger)_12%,transparent)]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  default: "min-h-11 px-4 py-2",
  compact: "min-h-9 px-3 py-1.5 text-xs",
  icon: "size-10 p-0",
};

export function Button({
  className = "",
  variant = "primary",
  size = "default",
  type = "button",
  children,
  ...props
}: ButtonProps): React.ReactElement {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-md border font-mono text-sm font-semibold uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--canvas)] disabled:cursor-not-allowed disabled:opacity-45 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
