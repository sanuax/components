/**
 * Запуск парсера:
 *   npm run parse                       — список парсеров
 *   npm run parse -- <id>               — пробный прогон, ничего не пишет
 *   npm run parse -- <id> --write       — записать результат в data/catalog/<kind>.json
 *
 * Проверенные руками позиции (meta.verified = true) парсер не перезаписывает.
 */
import { mergeParsed } from "./parsers/merge";
import { PARSERS } from "./parsers/registry";
import type { ParserContext } from "./parsers/types";
import { readKind, writeKind } from "./lib/catalog-files";

/** Пауза между запросами к сайту — не нагружаем чужие серверы. */
const REQUEST_DELAY_MS = 1500;
const USER_AGENT = "pc-build-checker-catalog-bot/0.1";

function createContext(): ParserContext {
  let last = 0;
  return {
    async fetchText(url) {
      const wait = last + REQUEST_DELAY_MS - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      last = Date.now();
      const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
      return res.text();
    },
    log: (message) => console.log(`  ${message}`),
  };
}

async function main() {
  const [id, ...flags] = process.argv.slice(2);
  const write = flags.includes("--write");

  if (!id) {
    console.log("Доступные парсеры:");
    for (const p of PARSERS) console.log(`  ${p.id.padEnd(20)} [${p.kind}] ${p.description}`);
    return;
  }

  const parser = PARSERS.find((p) => p.id === id);
  if (!parser) throw new Error(`Нет парсера "${id}". Запусти npm run parse без аргументов, чтобы увидеть список.`);

  console.log(`▶ ${parser.id} → ${parser.kind}${write ? "" : " (пробный прогон, без записи)"}`);
  const parsed = await parser.run(createContext());
  const existing = (await readKind(parser.kind)) as { id: string; meta?: { verified?: boolean } }[];
  const today = new Date().toISOString().slice(0, 10);
  const result = mergeParsed(parser.kind, existing, parsed, today);

  console.log(
    `  новых: ${result.added.length}, обновлено: ${result.updated.length}, пропущено проверенных: ${result.skippedVerified.length}`,
  );
  for (const id of result.added) console.log(`  + ${id}`);
  for (const id of result.updated) console.log(`  ~ ${id}`);
  if (result.invalid.length > 0) {
    console.log(`  ✗ не прошли проверку схемы: ${result.invalid.length}`);
    for (const bad of result.invalid) console.log(`    #${bad.index} ${bad.id ?? ""}: ${bad.problems.join("; ")}`);
  }

  if (write) {
    await writeKind(parser.kind, result.items);
    console.log(`✓ Записано в data/catalog/${parser.kind}.json. Проверь: npm run catalog:check && git diff`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
