/**
 * Рисунок детали (SVG) по фигурам из src/pictures и ссылка на настоящие фото.
 * Цвета — токены темы; толщина линий не зависит от масштаба (vector-effect), поэтому рисунок
 * читается и в миниатюре 56 px, и в карточке.
 */
import { useId } from "react";
import type { PartKind } from "@/domain/schemas";
import type { PartOf } from "@/domain/types";
import { dict } from "@/i18n";
import { partPicture, type Shape, type ShapeRole } from "@/pictures";
import { photoLinks } from "@/pictures/photo-link";
import { partLabel } from "./wizard/part-label";

const ROLE_CLASS: Record<ShapeRole, string> = {
  body: "fill-fg/[0.06] stroke-muted",
  detail: "fill-fg/15 stroke-fg/25",
  mesh: "fill-muted/60",
  fan: "fill-fg/15 stroke-fg/70",
  "fan-slot": "fill-none stroke-muted/70",
  intake: "fill-none stroke-flow-in",
  exhaust: "fill-none stroke-flow-out",
  ghost: "fill-none stroke-muted/40",
};

const SIZE_CLASS = { sm: "h-12 w-14 sm:h-14 sm:w-20", md: "h-52 w-full max-w-72" } as const;

export function PartPicture<K extends PartKind>({
  kind,
  part,
  size,
}: {
  kind: K;
  part: PartOf<K>;
  size: keyof typeof SIZE_CLASS;
}) {
  const id = useId();
  const picture = partPicture(kind, part);
  const arrowId = (role: "intake" | "exhaust") => `${id}-${role}`;
  return (
    <svg
      viewBox={`0 0 ${picture.width} ${picture.height}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={dict.pictures.alt(partLabel(part))}
      className={`shrink-0 ${SIZE_CLASS[size]}`}
    >
      <defs>
        {(["intake", "exhaust"] as const).map((role) => (
          <marker
            key={role}
            id={arrowId(role)}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="4"
            markerHeight="4"
            orient="auto-start-reverse"
          >
            <path d="M0 0 L10 5 L0 10 z" className={role === "intake" ? "fill-flow-in" : "fill-flow-out"} />
          </marker>
        ))}
      </defs>
      {picture.shapes.map((shape, i) => (
        <ShapeEl
          key={i}
          shape={shape}
          markerId={shape.role === "intake" || shape.role === "exhaust" ? arrowId(shape.role) : undefined}
        />
      ))}
    </svg>
  );
}

function ShapeEl({ shape, markerId }: { shape: Shape; markerId?: string }) {
  const common = {
    className: ROLE_CLASS[shape.role],
    vectorEffect: "non-scaling-stroke" as const,
    strokeWidth: shape.role === "intake" || shape.role === "exhaust" ? 2.5 : 1.25,
    strokeDasharray: shape.role === "fan-slot" || shape.role === "ghost" ? "10 7" : undefined,
  };
  if (shape.kind === "rect") {
    return <rect x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={shape.r} {...common} />;
  }
  if (shape.kind === "circle") return <circle cx={shape.cx} cy={shape.cy} r={shape.r} {...common} />;
  return (
    <line
      x1={shape.x1}
      y1={shape.y1}
      x2={shape.x2}
      y2={shape.y2}
      strokeLinecap="round"
      markerEnd={markerId ? `url(#${markerId})` : undefined}
      {...common}
    />
  );
}

/** Ссылки на настоящие фото: поиск картинок и страница производителя. Открываются в новой вкладке. */
export function PhotoLink({ part }: { part: { brand: string; model: string; meta: { sources: string[] } } }) {
  const { searchHref, officialHref } = photoLinks(part);
  const links = [{ href: searchHref, label: dict.pictures.search }];
  if (officialHref) links.push({ href: officialHref, label: dict.pictures.official });
  return (
    <>
      {links.map((l) => (
        <a
          key={l.href}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-accent hover:underline"
        >
          {l.label} ↗<span className="sr-only"> ({dict.pictures.newTab})</span>
        </a>
      ))}
    </>
  );
}
