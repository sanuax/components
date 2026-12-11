/**
 * Точка доступа к текстам. Сейчас язык один; когда появится второй —
 * здесь будет выбор словаря по настройке пользователя.
 */
import type { Issue } from "@/engine";
import { ru, type Dictionary, type IssueText } from "./ru";

export const dict: Dictionary = ru;

export function issueText(issue: Issue, d: Dictionary = dict): IssueText {
  return d.issues[issue.code](issue.params ?? {});
}

export type { Dictionary, IssueText };
