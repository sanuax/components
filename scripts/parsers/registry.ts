/** Все парсеры проекта. Новый парсер — добавь сюда. */
import { exampleLocalParser } from "./example-local";
import type { Parser } from "./types";

export const PARSERS: Parser[] = [exampleLocalParser];
