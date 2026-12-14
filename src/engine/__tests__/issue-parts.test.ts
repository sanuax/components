import { describe, expect, it } from "vitest";
import type { Issue, IssueCategory, IssueCode, Severity } from "../issues";
import { issueParts, problemSteps } from "../issue-parts";

const make = (code: IssueCode, severity: Severity, category: IssueCategory, params?: Issue["params"]): Issue =>
  params ? { code, severity, category, params } : { code, severity, category };

describe("issueParts", () => {
  it("общий перегрев — это замена корпуса, а не пяти деталей сразу", () => {
    expect(issueParts(make("airflow-critical", "warning", "thermal"))).toEqual(["case"]);
  });

  it("неподходящий сокет — менять можно и плату, и процессор", () => {
    expect(issueParts(make("cpu-socket-mismatch", "error", "compatibility"))).toEqual(["motherboard", "cpu"]);
  });

  it("проблемы без замены (вентиляторы, накопители) шагов не касаются", () => {
    expect(issueParts(make("no-case-fans", "warning", "thermal"))).toEqual([]);
    expect(issueParts(make("m2-slots-exceeded", "error", "compatibility"))).toEqual([]);
  });

  it("пропавшая из каталога деталь помечает свой шаг", () => {
    expect(issueParts(make("unknown-part", "error", "completeness", { kind: "gpu", id: "ghost" }))).toEqual(["gpu"]);
    expect(issueParts(make("unknown-part", "error", "completeness", { kind: "fan", id: "ghost" }))).toEqual([]);
  });
});

describe("problemSteps", () => {
  it("одна проблема — один значок у шага", () => {
    expect(problemSteps([make("airflow-critical", "warning", "thermal")])).toEqual({ case: "warning" });
  });

  it("«деталь не выбрана» и советы значков не дают", () => {
    const issues = [make("missing-cpu", "error", "completeness"), make("psu-oversized", "info", "power")];
    expect(problemSteps(issues)).toEqual({});
  });

  it("ошибка важнее предупреждения на том же шаге", () => {
    const issues = [make("psu-load-high", "warning", "power"), make("gpu-connectors-missing", "error", "power")];
    expect(problemSteps(issues)).toEqual({ psu: "error" });
  });
});
