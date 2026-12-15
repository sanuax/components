"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { catalog } from "@/catalog";
import { SINGLE_PART_FIELD } from "@/domain/build-helpers";
import { evaluateCandidates, type CandidateKind, type CandidateResult } from "@/engine";
import { dict, issueText } from "@/i18n";
import { partFacts } from "@/i18n/facts";
import { PartPicture } from "../PartPicture";
import { useBuildStore } from "@/store/build-store";
import { groupCandidates } from "./group-candidates";
import { partLabel } from "./part-label";
import { filterCandidates } from "./picker-filter";
import { formatPriceRub } from "./price";
import { PriceHint } from "./PriceHint";
import { RichText } from "./RichText";

const MAX_QTY = 8;
const t = () => dict.wizard.sheet;

/** Поиск и переключатель «Подходящие / Все» — лежат над прокручиваемым списком. */
export function PickerToolbar({
  query,
  onQuery,
  fitOnly,
  onFitOnly,
  counts,
}: {
  query: string;
  onQuery: (q: string) => void;
  fitOnly: boolean;
  onFitOnly: (v: boolean) => void;
  counts: { total: number; fitting: number };
}) {
  const input = useRef<HTMLInputElement>(null);
  // На компьютере сразу ставим курсор в поиск; на телефоне — нет, иначе выскочит клавиатура.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
  }, []);
  return (
    <>
      <label className="relative block">
        <span className="sr-only">{t().search}</span>
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
        >
          <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M16 16l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={t().search}
          className="h-10 w-full rounded-xl bg-field pr-9 pl-9 text-sm text-fg outline-none placeholder:text-muted focus:ring-2 focus:ring-accent/60 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              onQuery("");
              input.current?.focus();
            }}
            aria-label={t().clearSearch}
            className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-muted hover:text-fg"
          >
            <svg viewBox="0 0 24 24" width="10" height="10" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </label>
      <Segmented
        value={fitOnly ? "fit" : "all"}
        onChange={(v) => onFitOnly(v === "fit")}
        options={[
          { value: "fit", label: `${t().fitOnly} · ${counts.fitting}` },
          { value: "all", label: `${t().all} · ${counts.total}` },
        ]}
      />
    </>
  );
}

/** Переключатель-«таблетка» как в iOS: подложка переезжает под выбранный вариант. */
function Segmented<V extends string>({
  value,
  onChange,
  options,
}: {
  value: V;
  onChange: (v: V) => void;
  options: { value: V; label: string }[];
}) {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  return (
    <div role="radiogroup" className="relative grid grid-cols-2 rounded-xl bg-field p-1 text-xs font-medium">
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-line-strong shadow-sm transition-transform duration-200 ease-[var(--ease-out-strong)] motion-reduce:transition-none"
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`relative z-10 rounded-lg py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
            o.value === value ? "text-fg" : "text-muted hover:text-fg"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Состояние панели выбора: живёт в мастере, чтобы подпись с числами была в заголовке панели. */
export function usePicker(kind: CandidateKind | undefined) {
  const build = useBuildStore((s) => s.build);
  const [query, setQuery] = useState("");
  const [fitOnly, setFitOnly] = useState(true);
  const results = useMemo(() => (kind ? evaluateCandidates(kind, build, catalog) : []), [kind, build]);
  const keepIds = useMemo(
    () => (kind === "storage" ? build.storage.map((s) => s.id) : kind ? [build[SINGLE_PART_FIELD[kind]] ?? ""] : []),
    [kind, build],
  );
  const filtered = useMemo(
    () => filterCandidates(results, { query, fitOnly, keepIds }),
    [results, query, fitOnly, keepIds],
  );
  return {
    query,
    setQuery,
    fitOnly,
    setFitOnly,
    filtered,
    counts: { total: results.length, fitting: filtered.fitting },
    reset: () => {
      setQuery("");
      setFitOnly(true);
    },
  };
}

/** Список деталей по брендам. Группы сворачиваются; при поиске показываем всё найденное. */
export function PickerList({
  kind,
  picker,
  onPicked,
}: {
  kind: CandidateKind;
  picker: ReturnType<typeof usePicker>;
  /** Деталь выбрана (не для накопителей — их добавляют по нескольку). */
  onPicked: () => void;
}) {
  const build = useBuildStore((s) => s.build);
  const { setPart, addStorage, setStorageQty } = useBuildStore.getState();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const list = useRef<HTMLDivElement>(null);
  const { visible, hidden, fitting } = picker.filtered;
  const searching = picker.query.trim() !== "";
  const groups = groupCandidates(kind, visible);
  const selectedId = kind === "storage" ? undefined : build[SINGLE_PART_FIELD[kind]];

  // Открыли панель — показываем текущий выбор посередине, а не начало длинного списка.
  useEffect(() => {
    list.current?.querySelector("[data-selected]")?.scrollIntoView({ block: "center" });
  }, []);

  const toggle = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const choose = (id: string) => {
    if (kind === "storage") {
      addStorage(id);
      return;
    }
    setPart(kind, id);
    // Галочка успевает мелькнуть — человек видит, что выбор принят, и панель уезжает.
    setTimeout(onPicked, 160);
  };

  return (
    <div ref={list} className="space-y-5">
      {fitting === 0 && visible.length > 0 && (
        <p className="rounded-xl bg-warn/10 px-3 py-2 text-xs text-warn">{dict.wizard.noneFit}</p>
      )}
      {visible.length === 0 && <p className="py-8 text-center text-sm text-muted">{t().nothingFound}</p>}
      {groups.map((group) => {
        const open = searching || groups.length === 1 || !collapsed.has(group.key);
        return (
          <section key={group.key}>
            {groups.length > 1 && (
              <h3 className="sticky -top-4 z-10 -mx-5 bg-panel/95 px-5 py-1.5 backdrop-blur">
                <button
                  type="button"
                  aria-expanded={open}
                  disabled={searching}
                  onClick={() => toggle(group.key)}
                  className="flex w-full items-center gap-2 text-left text-[11px] font-semibold tracking-wider text-muted uppercase hover:text-fg disabled:hover:text-muted"
                >
                  <Chevron open={open} />
                  {group.label}
                  <span className="font-normal tabular-nums normal-case">· {group.items.length}</span>
                </button>
              </h3>
            )}
            {open && (
              <ul className="step-body mt-1.5 divide-y divide-line overflow-hidden rounded-2xl bg-field">
                {group.items.map((r) => {
                  const entryIndex = build.storage.findIndex((s) => s.id === r.part.id);
                  const qty = entryIndex >= 0 ? build.storage[entryIndex].qty : 0;
                  return (
                    <PartRow
                      key={r.part.id}
                      kind={kind}
                      result={r}
                      selected={r.part.id === selectedId || qty > 0}
                      qty={kind === "storage" ? qty : undefined}
                      onChoose={() => choose(r.part.id)}
                      onQty={(n) => setStorageQty(entryIndex, n)}
                    />
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => picker.setFitOnly(false)}
          className="w-full rounded-xl px-3 py-2 text-xs text-muted hover:bg-white/5 hover:text-fg"
        >
          {t().hiddenFound(hidden)}
        </button>
      )}
      <p className="text-[11px] text-muted">{dict.wizard.priceNote}</p>
    </div>
  );
}

/** Строка детали. Строку можно нажать целиком; кнопки-подсказки внутри работают сами по себе. */
function PartRow({
  kind,
  result,
  selected,
  qty,
  onChoose,
  onQty,
}: {
  kind: CandidateKind;
  result: CandidateResult<CandidateKind>;
  selected: boolean;
  /** Для накопителей: сколько уже добавлено. */
  qty: number | undefined;
  onChoose: () => void;
  onQty: (n: number) => void;
}) {
  const { part, status, reasons } = result;
  const facts = partFacts(kind, part as never);
  const storage = qty !== undefined;
  return (
    <li
      data-selected={selected || undefined}
      onClick={(e) => {
        // нажатие по пустому месту строки = «Выбрать»; подсказки и кнопки внутри — свои
        if ((e.target as HTMLElement).closest("button, a, [popover]")) return;
        if (!selected || storage) onChoose();
      }}
      className={`part-row cursor-pointer px-4 py-3 transition-colors duration-150 active:bg-white/[0.06] ${
        selected ? "bg-accent/[0.07]" : "hover:bg-white/[0.03]"
      } ${status === "blocked" && !selected ? "opacity-70" : ""}`}
    >
      <span className="part-row-pic">
        <PartPicture kind={kind} part={part as never} size="sm" />
      </span>
      <div className="part-row-name min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {/* Название — не больше двух строк: дальше оно съедает весь экран на телефоне. */}
          <span className="line-clamp-2 min-w-0 text-sm font-medium">{partLabel(part)}</span>
          {status !== "ok" && (
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                status === "blocked" ? "bg-bad/15 text-bad" : "bg-warn/15 text-warn"
              }`}
            >
              {dict.wizard.candidate[status]}
            </span>
          )}
        </div>
      </div>
      <div className="part-row-facts">
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted">
          {facts.map((fact, i) => (
            <span key={fact} className="inline-flex items-center gap-1.5">
              <RichText text={fact} />
              {i < facts.length - 1 && (
                <span aria-hidden className="text-line-strong">
                  ·
                </span>
              )}
            </span>
          ))}
        </p>
        {reasons.length > 0 && (
          <ul className="mt-1.5 space-y-0.5 text-xs">
            {reasons.map((issue, i) => (
              <li key={i} className={issue.severity === "error" ? "text-bad" : "text-warn"}>
                <RichText text={issueText(issue).title} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {/* На телефоне цена и кнопка — отдельной строкой во всю ширину: иначе они сжимают название. */}
      <div className="part-row-action">
        {part.priceRub !== undefined && (
          <span className="inline-flex items-center gap-1 text-xs text-muted tabular-nums">
            <PriceHint shop={part.meta?.priceShop} />
            {formatPriceRub(part.priceRub)}
          </span>
        )}
        {storage && qty > 0 ? (
          <span className="flex items-center gap-1">
            <StepButton label={dict.wizard.qtyLess} disabled={qty <= 1} onClick={() => onQty(qty - 1)}>
              −
            </StepButton>
            <span className="w-5 text-center text-sm tabular-nums">{qty}</span>
            <StepButton label={dict.wizard.qtyMore} disabled={qty >= MAX_QTY} onClick={() => onQty(qty + 1)}>
              +
            </StepButton>
          </span>
        ) : selected ? (
          <span className="flex items-center gap-1 text-xs font-medium text-accent">
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
              <path
                d="M5 12.5l4.5 4.5L19 7.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {dict.wizard.candidate.selected}
          </span>
        ) : (
          <button
            type="button"
            onClick={onChoose}
            className="press rounded-full bg-white/10 px-3 py-1 text-xs font-medium hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
          >
            {storage ? dict.wizard.add : dict.wizard.choose}
          </button>
        )}
      </div>
    </li>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="press h-7 w-7 rounded-full bg-white/10 text-sm hover:bg-white/15 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function Chevron({ open, className = "" }: { open: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="12"
      height="12"
      aria-hidden
      className={`shrink-0 transition-[transform,color] duration-200 ease-[var(--ease-out-strong)] motion-reduce:transition-none ${
        open ? "rotate-90" : ""
      } ${className}`}
    >
      <path
        d="M9 6l6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
