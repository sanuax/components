/**
 * Проверка каталога: npm run catalog:check
 * Падает с кодом 1, если есть ошибки. Заодно показывает, сколько позиций ещё не сверено.
 */
import { validateCatalog } from "@/catalog/catalog";
import { PART_KINDS } from "@/domain/schemas";
import { catalogHealth } from "./lib/catalog-health";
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

  // Долги по данным: не ошибки, поэтому проверку не роняем — но показываем каждый прогон.
  const health = catalogHealth(data, new Date());
  console.log("\nПроверки, которым не хватает цифр (позиций с нужным полем):");
  for (const row of health.coverage) {
    console.log(`  ${row.label.padEnd(54)} ${String(row.have).padStart(3)} из ${row.total}`);
  }

  const MAX_WARNINGS = 10;
  if (health.warnings.length > 0) {
    console.log(`\nДолги по данным: ${health.warnings.length}`);
    for (const warning of health.warnings.slice(0, MAX_WARNINGS)) console.log(`  - ${warning}`);
    if (health.warnings.length > MAX_WARNINGS) {
      console.log(`  … и ещё ${health.warnings.length - MAX_WARNINGS}`);
    }
  } else {
    console.log("\nДолгов по данным нет.");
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
