// Собирает растровые иконки из src/app/icon.svg: favicon.ico (вкладка) и apple-icon.png (телефон).
// Поправил значок в icon.svg → запусти `npm run icons`, и картинки обновятся.
import { readFile, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { ImageResponse } from "next/og.js";

const app = new URL("../src/app/", import.meta.url);
const svg = await readFile(new URL("icon.svg", app), "utf8");

async function png(source, size) {
  const src = `data:image/svg+xml;base64,${Buffer.from(source).toString("base64")}`;
  const image = createElement("img", { src, width: size, height: size });
  const result = Buffer.from(await new ImageResponse(image, { width: size, height: size }).arrayBuffer());
  // Пустая картинка весит около 100 байт: рендер молча рисует ничего, если icon.svg с ошибкой.
  if (result.length < 300) throw new Error(`Картинка ${size}px вышла пустой — проверь, что icon.svg открывается.`);
  return result;
}

// Телефон сам скругляет углы, поэтому здесь квадрат без скруглений и ободка — иначе по краям чёрные уголки.
const square = svg.replace(/<rect [^>]*url\(#rim\)[^>]*\/>/, "").replace(/rx="108"/g, 'rx="0"');
await writeFile(new URL("apple-icon.png", app), await png(square, 180));

// .ico — это оглавление и несколько PNG подряд.
const sizes = [16, 32, 48, 256];
const images = await Promise.all(sizes.map((size) => png(svg, size)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(size % 256, at); // 256 записывается как 0
  header.writeUInt8(size % 256, at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(images[i].length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
await writeFile(new URL("favicon.ico", app), Buffer.concat([header, ...images]));

console.log("Иконки собраны: apple-icon.png и favicon.ico");
