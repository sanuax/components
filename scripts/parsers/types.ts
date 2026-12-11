/**
 * Контракт парсера. Парсер НИЧЕГО не пишет в каталог сам — он только возвращает
 * сырые данные в формате схем из src/domain/schemas.ts (без поля meta).
 * Проверку, слияние и запись делает scripts/parse.ts.
 */
import type { PartKind } from "@/domain/schemas";

export interface ParserContext {
  /** GET-запрос с паузой между запросами и честным User-Agent. */
  fetchText(url: string): Promise<string>;
  log(message: string): void;
}

export interface ParsedItem {
  /** Объект в формате схемы категории, без meta (её добавит раннер). */
  data: Record<string, unknown>;
  /** Откуда взяли — попадёт в meta.sources. */
  sourceUrl?: string;
}

export interface Parser {
  /** Уникальное имя: npm run parse -- <id> */
  id: string;
  kind: PartKind;
  description: string;
  run(ctx: ParserContext): Promise<ParsedItem[]>;
}
