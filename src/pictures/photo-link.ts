/**
 * Ссылки на настоящие фото детали. Чужие фото мы не храним и не показываем (авторское право),
 * а ссылаться можно.
 *
 * Поиск картинок даём всегда: первая ссылка в `meta.sources` — это то, по чему сверяли данные
 * (иногда PDF с характеристиками или страница вопросов), фото там может не быть. Поэтому страница
 * производителя — отдельной ссылкой и так и подписана.
 */
export function photoLinks(part: { brand: string; model: string; meta: { sources: string[] } }): {
  searchHref: string;
  officialHref?: string;
} {
  const query = encodeURIComponent(`${part.brand} ${part.model}`);
  return { searchHref: `https://yandex.ru/images/search?text=${query}`, officialHref: part.meta.sources[0] };
}
