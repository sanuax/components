/**
 * Мини-разметка для подсказок прямо в текстах: [[id|слово]] —
 * слово показывается как обычно, а по нажатию открывается объяснение термина id из glossary.ts.
 */
export type Segment = { type: "text"; text: string } | { type: "term"; id: string; label: string };

const MARKUP = /\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g;

export function parseRich(text: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(MARKUP)) {
    if (m.index > last) segments.push({ type: "text", text: text.slice(last, m.index) });
    segments.push({ type: "term", id: m[1], label: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length || segments.length === 0) segments.push({ type: "text", text: text.slice(last) });
  return segments;
}

/** Текст без разметки — только слова (для заголовков, aria-label и т.п.). */
export function stripRich(text: string): string {
  return text.replace(MARKUP, "$2");
}

export function richTermIds(text: string): string[] {
  return [...text.matchAll(MARKUP)].map((m) => m[1]);
}
