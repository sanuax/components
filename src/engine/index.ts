export { analyzeBuild, type BuildReport, type Verdict } from "./analyze";
export { ISSUE_CODES, type Issue, type IssueCategory, type IssueCode, type IssueParams, type Severity } from "./issues";
export type { PowerItemKey, PowerReport } from "./checks/power";
export type { AirflowSource, Pressure, ThermalRating, ThermalReport } from "./checks/thermal";
export { radiatorFootprint } from "./checks/compatibility";
export {
  evaluateCandidates,
  partStatuses,
  type CandidateKind,
  type CandidateResult,
  type CandidateStatus,
} from "./candidates";
export { issueKey, suggestFixes, type FixOption, type FixSuggestion } from "./fixes";
export { issueParts, problemSteps, type StepMarks } from "./issue-parts";
