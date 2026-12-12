import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// Один атрибут без значения (`<rect data-bg ...>`) — и браузер молча не показывает значок вкладки.
test("в icon.svg у каждого атрибута есть значение — иначе файл не открывается", () => {
  const svg = readFileSync(new URL("./icon.svg", import.meta.url), "utf8");
  const broken = (svg.match(/<[a-zA-Z][^>]*>/g) ?? []).filter(
    (tag) => !/^<[\w:-]+(\s+[\w:-]+="[^"]*")*\s*\/?>$/.test(tag),
  );
  expect(broken).toEqual([]);
});
