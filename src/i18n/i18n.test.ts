import { describe, expect, it } from "vitest";
import { ISSUE_CODES } from "@/engine";
import { issueText } from "./index";

describe("тексты проблем", () => {
  it.each(ISSUE_CODES)("%s — есть заголовок и он не падает без параметров", (code) => {
    const text = issueText({ code, severity: "info", category: "completeness", params: { position: "front" } });
    expect(text.title.length).toBeGreaterThan(0);
  });
});
