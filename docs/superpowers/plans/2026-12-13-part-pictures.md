# Картинки деталей и раздел «Авторы» — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** у каждой детали каталога — свой рисунок, нарисованный кодом по её характеристикам, со ссылкой на настоящие фото; раздел «Авторы» в README.

**Architecture:** чистая функция `partPicture(kind, part)` (`src/pictures/`) возвращает фигуры в миллиметрах в общей для категории рамке; компонент `PartPicture` рисует их SVG с цветами темы. Габариты корпуса считаются той же функцией, что и в 3D (`caseBox` из `src/viewer/scene.ts`).

**Tech Stack:** TypeScript, React 19, Tailwind 4, vitest.

**Spec:** `docs/superpowers/specs/2026-12-13-part-pictures-design.md`

## Global Constraints

- Никаких чужих картинок: ни файлов, ни `<img src>` на чужие сайты. Только ссылка `<a target="_blank" rel="noopener noreferrer">`.
- Рисуем только то, что есть в каталоге; чего нет — одинаково у всех деталей категории.
- Все детали одной категории — в одном масштабе (рамка категории постоянная).
- Цвета — токены темы (`--color-*` через классы Tailwind `fill-*`/`stroke-*`), не hex.
- Тексты — `dict.pictures` в `src/i18n/ru.ts`, без жаргона из `jargon.ts`.
- Коммиты: `git -c user.name=sanuax -c user.email=332968149+sanuax@users.noreply.github.com commit`, сообщение по-русски, в конце `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- `npm run check` зелёный перед каждым коммитом. В `main` — только после «да» пользователя.

## Review Focus

1. Деталь без необязательных полей (память без `heightMm`, блок питания без `lengthMm`, корпус без `panels.front`) — рисунок есть, по типовым размерам. → тест в Task 3 «у каждой детали реального каталога рисунок не пустой и все числа конечны».
2. Комплектные вентиляторы на боковой стенке (`position: "side"`) не видны в виде сбоку — их не рисуем, ничего не ломается. → тест в Task 2.
3. Видеокарта длиннее рамки (400 мм) — рисунок не вылезает за рамку. → тест в Task 3.
4. Название со спецсимволами (`be quiet!`, `G.Skill`) — ссылка поиска закодирована. → тест в Task 4.
5. Тёмная/светлая тема — проверка глазами в браузере (Task 5).

---

### Task 1: Ветка и детали от OpenCode

- [ ] `git checkout -b feature/part-pictures main`, `git merge --no-ff origin/feature/more-parts` (автор — sanuax, см. Global Constraints).
- [ ] `npm run check` → зелёный. Коммит слияния уже есть — отдельного не нужно.

### Task 2: Фигуры и рисунок корпуса

**Files:**

- Create: `src/pictures/types.ts`, `src/pictures/case.ts`, `src/pictures/__tests__/pictures.test.ts`
- Modify: `src/viewer/scene.ts` (вынести расчёт габаритов корпуса в экспорт)

**Interfaces:**

- Produces:

  ```ts
  export type ShapeRole = "body" | "detail" | "mesh" | "fan" | "fan-slot" | "intake" | "exhaust" | "ghost";
  export type Shape =
    | { kind: "rect"; x: number; y: number; w: number; h: number; r?: number; role: ShapeRole }
    | { kind: "circle"; cx: number; cy: number; r: number; role: ShapeRole }
    | { kind: "line"; x1: number; y1: number; x2: number; y2: number; role: ShapeRole };
  export interface Picture {
    width: number;
    height: number;
    shapes: Shape[];
  }
  export function casePicture(pcCase: PcCase): Picture; // src/pictures/case.ts
  export function caseBox(
    pcCase: PcCase | undefined,
    gpuSlots?: number,
  ): { length: number; height: number; width: number }; // scene.ts
  ```

  Координаты рисунка: x вправо, y вниз, в миллиметрах. Корпус — вид сбоку со стороны стекла (перёд справа, как в 3D), стоит на нижней кромке рамки. Рамка корпусов постоянная (влезает самый большой корпус каталога).

- [ ] **Тесты** (`pictures.test.ts`, фикстуры из `@/engine/__tests__/fixtures`):
  - `корпус под ITX меньше корпуса под ATX`: `body` у `{...caseMesh, motherboardFormFactors: ["ITX"], maxGpuLengthMm: 250}` ниже и короче, чем у `caseMesh`; у обоих `width`/`height` рисунка одинаковые.
  - `комплектные вентиляторы закрашены, свободные места — пунктиром`: число `fan` = сумма `count` комплектных групп на front/top/rear/bottom; число `fan-slot` = (места на этих стенках) − `fan`; на каждый `fan` есть стрелка `intake` или `exhaust` по направлению.
  - `вентиляторы сбоку не рисуем`: корпус с `includedFans: [{position: "side", …}]` → `fan` = 0, без исключений.
  - `сетка видна`: у `panels.front = "mesh"` есть фигуры `mesh`, у `"restricted"` — нет.
- [ ] Запустить — падают (нет модуля).
- [ ] Вынести `caseBox` из `layoutScene` (поведение 3D не меняется — тесты `scene` должны остаться зелёными), написать `casePicture`: `body` — корпус; `ghost` — плата (по самой большой) и кожух блока питания; панели front/top как полоса `mesh` (точки) при mesh/filtered-mesh/open; места под вентиляторы — круги по размеру вентилятора, равномерно по стенке.
- [ ] `npx vitest run src/pictures src/viewer` → зелёный.
- [ ] Коммит `feat(pictures): рисунок корпуса по характеристикам`.

### Task 3: Рисунки остальных деталей

**Files:**

- Create: `src/pictures/parts.ts`, `src/pictures/index.ts`
- Test: `src/pictures/__tests__/pictures.test.ts`

**Interfaces:**

- Produces: `export function partPicture(kind: PartKind, part: PartOf<PartKind>): Picture;` (`src/pictures/index.ts`, переключает по `kind`).
- Что рисуем (рамка категории постоянная):
  - `gpu`: вид сбоку, длина `lengthMm`, толщина `slots × 20,3 мм`, кожух + 2 условных вентилятора (`fan`) у всех open-air, у blower — без кругов; планка у заднего края.
  - `cpu`: квадрат 40 мм; `AM4` — ряд точек снизу (ножки, роль `detail`); значок кулера (`fan`) в углу, если `boxedCooler`.
  - `motherboard`: прямоугольник по `BOARD[formFactor]`; `memorySlots` полос (`detail`); `m2Slots` коротких полос; сокет (`accent`→ используем `detail`).
  - `ram`: `modules` планок рядом, высота `heightMm ?? 32`, длина 133.
  - `cooler`: air — башня высотой `heightMm` (две башни от 150 мм, как в 3D) + вентилятор; aio — радиатор длиной `radiatorSizeMm` с `fanCount` кругами `fanSizeMm` + помпа.
  - `psu`: коробка `lengthMm ?? PSU[ff].defaultLengthMm` × `PSU[ff].heightMm`, круг вентилятора.
  - `fan`: круг `sizeMm` в рамке 200 мм.
  - `storage`: `m2-*` — планка 80×22; `sata-2.5` — 100×70; `sata-3.5` — 147×101.
- [ ] **Тесты:**
  - `память выше — рисунок выше`: `heightMm: 44` → `body` выше, чем у `heightMm: 32`; число `body` = `modules`.
  - `видеокарта длиннее и толще — больше`: lengthMm 300 vs 240, slots 3 vs 2.
  - `длинная видеокарта не вылезает за рамку`: `lengthMm: 400` → все фигуры в пределах `[0, width] × [0, height]`.
  - `у каждой детали реального каталога рисунок не пустой`: для всех `catalog.list(kind)` (`@/catalog`) — `shapes.length > 0`, все числа конечны.
- [ ] Запустить — падают. Написать. Запустить — зелёные.
- [ ] Коммит `feat(pictures): рисунки всех категорий`.

### Task 4: Компонент, ссылка на фото, тексты

**Files:**

- Create: `src/components/PartPicture.tsx`, `src/pictures/photo-link.ts`
- Modify: `src/i18n/ru.ts` (`dict.pictures`), `src/components/wizard/PartPicker.tsx` (`PartRow`), `src/components/wizard/CandidateCard.tsx`
- Test: `src/pictures/__tests__/pictures.test.ts`

**Interfaces:**

- `export function photoLink(part: { brand: string; model: string; meta: { sources: string[] } }): { href: string; official: boolean }` — `sources[0]`, иначе `https://yandex.ru/images/search?text=` + `encodeURIComponent(brand + " " + model)`.
- `export function PartPicture({ kind, part, size }: { kind: PartKind; part: PartOf<PartKind>; size: "sm" | "md" })` — `<svg viewBox="0 0 width height" role="img" aria-label={dict.pictures.alt(name)}>`; классы по роли: body `fill-field stroke-line-strong`, detail `fill-line`, mesh `fill-muted/40`, fan `fill-panel stroke-muted`, fan-slot `fill-none stroke-line-strong` пунктир, intake `stroke-flow-in`, exhaust `stroke-flow-out`, ghost `fill-none stroke-line` пунктир.
- `dict.pictures = { alt: (name) => …, caption: "Схематичный рисунок по характеристикам, не фото", official: "Фото на сайте производителя", search: "Найти фото" }`.
- [ ] **Тест** `ссылка на поиск закодирована`: `photoLink({brand: "be quiet!", model: "Pure Base 500DX", meta: {sources: []}})` → `href` содержит `be%20quiet!%20Pure%20Base%20500DX`, `official: false`; с `sources: ["https://x.example/p"]` → этот адрес, `official: true`. Запустить — падает; написать; зелёный.
- [ ] `PartRow`: миниатюра `sm` (56 px по ширине) слева. `CandidateCard`: рисунок `md` (до 200 px) + подпись `caption` + ссылка `↗` (новая вкладка). Ссылка внутри строки списка не выбирает деталь (в `PartRow` клики по `a` уже пропускаются).
- [ ] `npm run check` → зелёный. Коммит `feat(ui): рисунки деталей в списке и карточке, ссылка на фото`.

### Task 5: Авторы, документы, проверка

- [ ] README: раздел «Авторы» — [sanuax](https://github.com/sanuax), [GANDON32208](https://github.com/GANDON32208); помощники — Claude Code и OpenCode.
- [ ] CLAUDE.md: строка архитектуры `src/pictures/` и правило «никаких чужих картинок — только свои рисунки и ссылка».
- [ ] Браузер (localhost): список корпусов в панели, карточка выбранного корпуса, ссылка открывает новую вкладку; телефон 375 px; консоль без ошибок; скриншот.
- [ ] `npm run check` → зелёный. Коммит `docs: авторы и правило про картинки`.
- [ ] Спросить пользователя про слияние в `main`.
