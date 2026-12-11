import { isTermId } from "@/i18n/glossary";
import { parseRich } from "@/i18n/rich";
import { Term } from "./Term";

/** Показывает строку из i18n, превращая разметку [[id|слово]] в слова с подсказками. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {parseRich(text).map((segment, i) =>
        segment.type === "text" ? (
          <span key={i}>{segment.text}</span>
        ) : isTermId(segment.id) ? (
          <Term key={i} id={segment.id}>
            {segment.label}
          </Term>
        ) : (
          // Неизвестный термин не должен ломать страницу — показываем просто слово.
          <span key={i}>{segment.label}</span>
        ),
      )}
    </>
  );
}
