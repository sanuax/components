import { describe, expect, it } from "vitest";
import { formatPriceRub } from "./price";

describe("formatPriceRub", () => {
  it("дорогие детали округляет до тысяч", () => {
    expect(formatPriceRub(32_400)).toBe("≈ 32\u00A0000\u00A0₽");
  });

  it("дешёвые детали округляет до сотен", () => {
    expect(formatPriceRub(3_480)).toBe("≈ 3\u00A0500\u00A0₽");
  });

  it("разделяет разряды у больших цен", () => {
    expect(formatPriceRub(189_000)).toBe("≈ 189\u00A0000\u00A0₽");
  });
});
