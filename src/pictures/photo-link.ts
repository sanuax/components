/**
 * Ссылка на настоящие фото детали. Чужие фото мы не храним и не показываем (авторское право),
 * а ссылаться можно: на страницу производителя, если она есть в каталоге, иначе — на поиск картинок.
 */
export function photoLink(part: { brand: string; model: string; meta: { sources: string[] } }): {
  href: string;
  official: boolean;
} {
  const official = part.meta.sources[0];
  if (official) return { href: official, official: true };
  const query = encodeURIComponent(`${part.brand} ${part.model}`);
  return { href: `https://yandex.ru/images/search?text=${query}`, official: false };
}
