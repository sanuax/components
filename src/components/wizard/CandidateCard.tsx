"use client";
import type { CandidateKind, CandidateResult } from "@/engine";
import { dict, issueText } from "@/i18n";
import { partFacts } from "@/i18n/facts";
import { PartPicture, PhotoLink } from "../PartPicture";
import { partLabel } from "./part-label";
import { formatPriceRub } from "./price";
import { PriceHint } from "./PriceHint";
import { RichText } from "./RichText";

const BADGE = {
  ok: "bg-good/15 text-good",
  warn: "bg-warn/15 text-warn",
  blocked: "bg-bad/15 text-bad",
} as const;

/**
 * Карточка одной детали. Сама карточка — не кнопка (внутри факты с подсказками, а это тоже кнопки),
 * выбирается отдельной кнопкой «Выбрать».
 */
export function CandidateCard({
  kind,
  result,
  selected,
  onSelect,
  actionLabel = dict.wizard.choose,
}: {
  kind: CandidateKind;
  result: CandidateResult<CandidateKind>;
  selected: boolean;
  onSelect: () => void;
  /** Подпись кнопки; по умолчанию «Выбрать» (для накопителей — «Добавить»). */
  actionLabel?: string;
}) {
  const { part, status, reasons } = result;
  const facts = partFacts(kind, part as never);
  return (
    <article
      className={`rise-in rounded-xl border p-4 transition-colors duration-200 ${
        selected
          ? "border-accent bg-accent/5"
          : "border-line bg-field hover:border-line-strong hover:bg-white/[0.02]"
      } ${status === "blocked" && !selected ? "opacity-80" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold">{partLabel(part)}</h3>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${BADGE[status]}`}>
            {dict.wizard.candidate[status]}
          </span>
          {part.priceRub !== undefined && (
            <span className="inline-flex items-center gap-1 text-xs tabular-nums text-muted">
              <PriceHint shop={part.meta?.priceShop} />
              {formatPriceRub(part.priceRub)}
            </span>
          )}
        </div>
      </div>
      <figure className="mt-3 flex flex-col items-start gap-1.5">
        <PartPicture kind={kind} part={part as never} size="md" />
        <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
          <span>{dict.pictures.caption}</span>
          <PhotoLink part={part} />
        </figcaption>
      </figure>
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {facts.map((fact) => (
          <span key={fact}>
            <RichText text={fact} />
          </span>
        ))}
      </p>
      {reasons.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">
          {reasons.map((issue, i) => (
            <li key={i} className={issue.severity === "error" ? "text-bad" : "text-warn"}>
              <RichText text={issueText(issue).title} />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3">
        {selected ? (
          <span className="text-xs font-medium text-accent">✓ {dict.wizard.candidate.selected}</span>
        ) : (
          <button
            type="button"
            onClick={onSelect}
            className="press rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </article>
  );
}
