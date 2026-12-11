/** Чтение и запись JSON-файлов каталога для скриптов. */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PART_KINDS, type PartKind } from "@/domain/schemas";

export const CATALOG_DIR = join(process.cwd(), "data", "catalog");

export const catalogFile = (kind: PartKind) => join(CATALOG_DIR, `${kind}.json`);

export async function readKind(kind: PartKind): Promise<unknown[]> {
  return JSON.parse(await readFile(catalogFile(kind), "utf8")) as unknown[];
}

export async function readAll(): Promise<Record<PartKind, unknown[]>> {
  const entries = await Promise.all(PART_KINDS.map(async (k) => [k, await readKind(k)] as const));
  return Object.fromEntries(entries) as Record<PartKind, unknown[]>;
}

/** Пишем с отступом 2 и переводом строки в конце — чтобы диффы в git были читаемыми. */
export async function writeKind(kind: PartKind, items: unknown[]): Promise<void> {
  await writeFile(catalogFile(kind), JSON.stringify(items, null, 2) + "\n", "utf8");
}
