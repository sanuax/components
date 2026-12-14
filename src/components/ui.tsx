/** Мелкие переиспользуемые элементы интерфейса. */
import type { ReactNode } from "react";

export function Card({ title, actions, children }: { title?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="rise-in rounded-xl border border-line bg-panel p-5 transition-colors duration-200 hover:border-line-strong">
      {(title || actions) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{title}</h2>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

export function Select({
  value,
  onChange,
  children,
  label,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-10 w-full rounded-lg border border-line bg-field px-3 text-sm text-fg outline-none transition-colors hover:border-line-strong focus:border-accent ${className}`}
    >
      {children}
    </select>
  );
}

export function NumberInput({
  value,
  onChange,
  min,
  max,
  label,
  className = "",
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label: string;
  className?: string;
}) {
  return (
    <input
      type="number"
      aria-label={label}
      value={value}
      min={min}
      max={max}
      onChange={(e) => {
        const v = Number(e.target.value);
        if (Number.isFinite(v)) onChange(v);
      }}
      className={`h-10 rounded-lg border border-line bg-field px-3 text-sm tabular-nums text-fg outline-none hover:border-line-strong focus:border-accent ${className}`}
    />
  );
}

export function Button({
  children,
  onClick,
  variant = "ghost",
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: "ghost" | "danger";
}) {
  const styles = variant === "danger" ? "text-bad hover:bg-bad/10" : "text-muted hover:bg-white/5 hover:text-fg";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${styles}`}
    >
      {children}
    </button>
  );
}

export function Chips({ items }: { items: string[] }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {items.map((s) => (
        <span key={s} className="rounded bg-white/5 px-1.5 py-0.5 text-[11px] text-muted">
          {s}
        </span>
      ))}
    </div>
  );
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: "good" | "warn" | "bad" }) {
  const color = tone === "bad" ? "text-bad" : tone === "warn" ? "text-warn" : tone === "good" ? "text-good" : "text-fg";
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-0.5 text-lg font-semibold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}
