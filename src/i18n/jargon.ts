/**
 * Сокращения, которые нельзя оставлять в тексте для новичка без подсказки.
 * Разрешены только внутри разметки [[id|слово]] — там их объясняет словарь терминов.
 */
export const FORBIDDEN = ["CFM", "TBP", "ΔT", "СЖО", "PPT", "PL2", "TDP", "12V-2x6", "PCIe"] as const;

/** Запрещённые сокращения, которые встречаются в тексте ВНЕ разметки подсказок. */
export function jargonIn(text: string): string[] {
  const outside = text.replace(/\[\[[^\]]*\]\]/g, " ");
  return FORBIDDEN.filter((word) => outside.includes(word));
}
