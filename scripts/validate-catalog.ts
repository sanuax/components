/**
 * Проверка каталога: npm run catalog:check
 * Падает с кодом 1, если есть ошибки. Заодно показывает, сколько позиций ещё не сверено.
 */
import { validateCatalog } from "@/catalog/catalog";
import { PART_KINDS } from "@/domain/schemas";
import { readAll } from "./lib/catalog-files";

async function main() {
  const raw = await readAll();
  const { data, problems } = validateCatalog(raw);

  for (const kind of PART_KINDS) {
    const items = data[kind];
    const unverified = items.filter((i) => !i.meta.verified).length;
    const withoutPrice = items.filter((i) => i.priceRub === undefined).length;
    console.log(
      `${kind.padEnd(12)} ${String(items.length).padStart(3)} шт.  не сверено: ${unverified}  без цены: ${withoutPrice}`,
    );
  }

  if (problems.length > 0) {
    console.error(`\n✗ Найдено проблем: ${problems.length}`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log("\n✓ Каталог в порядке");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
