# Понятный новичку конфигуратор — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Превратить конфигуратор в пошаговый мастер для человека, не разбирающегося в компьютерах: карточки вместо списков, только совместимое, подсказки по терминам, итог светофором.

**Architecture:** Движок проверок не меняется. Новая чистая функция `evaluateCandidates` подставляет каждую деталь-кандидата в сборку, прогоняет существующий `analyzeBuild` и сравнивает с базой — так фильтр совместимости не дублирует правила. Интерфейс: мастер из 8 шагов слева, итог справа (на телефоне — полоска снизу); цифры и настройка вентиляторов уходят в раскрывающийся блок «для опытных». Термины объясняются через словарь и разметку `[[id|слово]]` в текстах.

**Tech Stack:** Next.js 16 (App Router, статический экспорт для Pages), React 19, TypeScript strict, Tailwind 4, zustand, vitest. Новых зависимостей нет: подсказки — нативный HTML `popover`.

**Spec:** `docs/superpowers/specs/2026-12-11-novice-friendly-configurator-design.md`

## Global Constraints

- Все тексты интерфейса — только в `src/i18n/`; русский; компоненты текстов не содержат.
- Движок (`src/engine/checks/*`, формулы, `constants.ts`), схемы и каталог **не меняются**. Новый код в движке — только `candidates.ts`, чистый (без React, fetch, localStorage).
- Новых npm-зависимостей нет. Цвета — только токены из `globals.css`.
- Не выдумывать характеристики и оценки пригодности деталей («подойдёт для игр» запрещено): в карточках только факты из каталога.
- Ошибки не прячутся: смягчается язык, а не серьёзность.
- Перед каждым коммитом зелёный `npm run check`. Коммит-сообщения на русском, в конце строка `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; автор: `-c user.name=dev -c user.email=dev@example.com`.
- **Не делать `git push` до задачи 8:** пуш в `main` перепубликует публичный сайт.
- Next.js 16 отличается от обучающих данных: перед работой с его API смотреть `node_modules/next/dist/docs/`.
- Нормальная работа на экране шириной 360 px без горизонтальной прокрутки.

## Review Focus

Вход/ситуации, которые спека подразумевает, а базовые тесты не покрывают; у каждой есть тест или проверка в браузере в указанной задаче.

1. **Устаревший id из localStorage** (деталь удалена из каталога): шаг показывает «деталь не найдена, выберите заново», сайт не падает. — задача 5 (поведение), задача 2 (тест: `evaluateCandidates` не бросает исключение).
2. **Нет ни одной подходящей детали** (например, под сокет процессора нет плат): вместо пустого списка — объяснение и все варианты с причинами. — задача 2 (тест), задача 5.
3. **Смена раннего шага ломает поздние** (сменили процессор — плата стала несовместимой): выбранная деталь не удаляется молча, шаг помечается, проблема видна в итоге с понятным «что сделать». — задача 5, 7.
4. **Подсказки без мыши:** открываются нажатием и с клавиатуры (Enter/Space), закрываются Esc и кликом вне, на телефоне работают. — задача 3 (нативный `popover`), проверка в задаче 8.
5. **Первый визит, ничего не выбрано:** ни одной красной ошибки, понятно, что делать первым. — задача 7.
6. **Накопители:** при заполненных слотах M.2 дополнительный M.2 помечается неподходящим; количество не меньше 1. — задача 2, 6.

---

## Карта файлов

| Файл                                               | Ответственность                                                                                                                                                              |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/domain/build-helpers.ts`                      | + `SinglePartKind`, `SINGLE_PART_FIELD`, `applyPart`                                                                                                                         |
| `src/domain/steps.ts` (новый)                      | порядок шагов, состояние шага, прогресс, список кодов «не выбрано»                                                                                                           |
| `src/engine/candidates.ts` (новый)                 | `evaluateCandidates`                                                                                                                                                         |
| `src/i18n/glossary.ts`, `src/i18n/rich.ts` (новые) | словарь терминов, разбор разметки `[[id\|слово]]`                                                                                                                            |
| `src/i18n/facts.ts` (новый)                        | факты о детали простыми словами (замена `components/part-format.ts`)                                                                                                         |
| `src/i18n/ru.ts`                                   | переписать тексты: проблемы (что/чем грозит/что делать), шаги, вердикты                                                                                                      |
| `src/components/wizard/*` (новые)                  | `Wizard`, `StepPanel`, `CandidateCard`, `StorageStep`, `Term`, `RichText`                                                                                                    |
| `src/components/report/*` (новые)                  | `VerdictBanner`, `IssueList`, `ExpertDetails`, `MobileBar`                                                                                                                   |
| `BuildPage.tsx`                                    | собрать мастер + итог; удалить `PartPicker.tsx`, `StoragePicker.tsx`, `ReportPanel.tsx`, `part-format.ts`; `FanConfigurator.tsx` переезжает в `report/` без изменения логики |

---

### Task 1: Домен — `applyPart` и шаги мастера

**Files:**

- Create: `src/domain/steps.ts`
- Modify: `src/domain/build-helpers.ts`, `src/store/build-store.ts`
- Test: `src/domain/build-helpers.test.ts`, `src/domain/steps.test.ts`

**Interfaces:**

- Produces:
  - `type SinglePartKind = "cpu" | "motherboard" | "ram" | "gpu" | "psu" | "case" | "cooler"` и `SINGLE_PART_FIELD: Record<SinglePartKind, keyof Build>` (перенести из store).
  - `applyPart(build: Build, kind: SinglePartKind, id: string | undefined, catalog: Catalog): Build` — чистая; логика та же, что сейчас в `setPart`: при `case` подставляются комплектные вентиляторы, при `case`/`cooler` пересчитывается `radiator`.
  - В `src/domain/steps.ts`:
    ```ts
    export const STEP_ORDER = ["cpu", "motherboard", "ram", "gpu", "cooler", "psu", "case", "storage"] as const;
    export type StepId = (typeof STEP_ORDER)[number];
    export type StepState = "done" | "todo" | "skippable";
    export function stepState(id: StepId, build: Build, catalog: Catalog): StepState;
    export function buildProgress(build: Build, catalog: Catalog): { done: number; total: number; remaining: StepId[] };
    export const MISSING_PART_CODES: readonly IssueCode[]; // missing-cpu … missing-storage
    ```
    `skippable` — `gpu`, если у выбранного процессора есть встроенная графика, и `cooler`, если у процессора боксовый кулер (и деталь не выбрана). Выбранная деталь, которой нет в каталоге (устаревший id), — состояние `todo`. `storage` — `done`, если есть хотя бы один накопитель.

- [ ] **Step 1: Тесты** в `build-helpers.test.ts` (фикстуры из `@/engine/__tests__/fixtures`): `applyPart(..., "case", caseMesh.id)` даёт `fans` = комплектные вентиляторы корпуса; смена `cooler` на `coolerAio240` при корпусе с радиатором сверху даёт `radiator = {position:"top", direction:"exhaust"}`; `applyPart(..., "cpu", id)` не трогает `fans` и `radiator`; `id = undefined` очищает поле; исходный объект не мутируется.
- [ ] **Step 1b: Тесты `steps.test.ts`:** пустая сборка — все `todo`, `remaining` из 8; `gpu` без видеокарты при процессоре со встроенной графикой — `skippable` и не в `remaining`; устаревший `cpuId` — `todo`; `done + remaining.length === total`.
- [ ] **Step 2:** `npx vitest run src/domain` — падает (`applyPart` и `steps.ts` не определены).
- [ ] **Step 3:** Реализовать `steps.ts` и `applyPart` в `build-helpers.ts`; в `build-store.ts` `setPart` вызывает `applyPart(get().build, kind, id, catalog)`; `SinglePartKind`/`SINGLE_PART_FIELD` импортировать из домена (реэкспорт из store не нужен — поправить импорты в `PartPicker.tsx`).
- [ ] **Step 4:** `npm run check` — зелёный; в браузере выбор корпуса по-прежнему подставляет вентиляторы.
- [ ] **Step 5:** Коммит «Домен: applyPart и шаги мастера».

---

### Task 2: `evaluateCandidates` — какие детали подходят

**Files:**

- Create: `src/engine/candidates.ts`
- Modify: `src/engine/index.ts` (экспорт)
- Test: `src/engine/__tests__/candidates.test.ts`

**Interfaces:**

- Consumes: `analyzeBuild`, `applyPart`, `Issue`, `Catalog`, `PartOf`.
- Produces:
  ```ts
  export type CandidateKind = SinglePartKind | "storage";
  export type CandidateStatus = "ok" | "warn" | "blocked";
  export interface CandidateResult {
    part: PartOf<K>;
    status: CandidateStatus;
    reasons: Issue[];
  } // K выводится из kind
  export function evaluateCandidates<K extends CandidateKind>(
    kind: K,
    build: Build,
    catalog: Catalog,
  ): CandidateResult<K>[];
  ```
  Порядок результата = порядок каталога (сортировку делает UI).

**Правила (уточнение спеки):** база — `applyPart(build, kind, undefined)` (для `storage` — сборка как есть); кандидат — база с подставленной деталью (для `storage` — добавляется `{id, qty:1}`). «Новая» проблема — та, чьего ключа `code + JSON(params)` нет среди проблем базы. `blocked` — есть новая `error` категории `compatibility` или `power`. `warn` — иначе, если есть новая проблема любой серьёзности из категорий `compatibility`/`power`/`thermal` (термика **никогда не блокирует**, только предупреждает). Категория `completeness` игнорируется. `reasons` — эти новые проблемы, ошибки первыми.

- [ ] **Step 1: Тесты** (фикстуры `fixtures.ts`, расширить каталог при необходимости через `createCustom`):
  - `cpu` при `motherboardId = mbAm5`: `cpu65` → `ok`; `cpuHot` → `blocked`, причины содержат `cpu-socket-mismatch`.
  - `psu` при `cpuId = cpuHot`, `gpuId = gpuMid` (остальное из `goodBuild`): `psu500old` → `blocked` с `psu-overloaded`; `psu750` → `ok`. Заодно доказывает, что уже существующий конфликт сокетов в базе не блокирует все БП.
  - `gpu`: `gpuHuge` → `blocked` (`gpu-too-long`); видеокарта длиной 325 мм при корпусе 330 мм → `warn` (`gpu-length-tight`).
  - `case`: `caseSolid` при `goodBuild` → `warn` или `ok`, но не `blocked`.
  - `storage`: при двух накопителях M.2 в сборке и плате с двумя слотами добавление `nvme` → `blocked` с `m2-slots-exceeded`.
  - Нет подходящих: `motherboard` при `cpuId = cpuHot` и каталоге только с AM5-платами → все результаты `blocked` (результат не пуст).
  - Устаревший id: `build.gpuId = "ghost"` — вызов не бросает исключение для любого `kind`.
- [ ] **Step 2:** `npx vitest run src/engine/__tests__/candidates.test.ts` — падает.
- [ ] **Step 3:** Реализовать `evaluateCandidates`.
- [ ] **Step 4:** тесты проходят; `npm run check` зелёный.
- [ ] **Step 5:** Коммит «Движок: оценка совместимости деталей-кандидатов».

---

### Task 3: Словарь терминов и разметка подсказок

**Files:**

- Create: `src/i18n/glossary.ts`, `src/i18n/rich.ts`, `src/components/wizard/Term.tsx`, `src/components/wizard/RichText.tsx`
- Test: `src/i18n/glossary.test.ts`

**Interfaces:**

- Produces:
  - `GLOSSARY: Record<TermId, { name: string; explain: string }>`, `type TermId` (union ключей). Обязательные термины: `socket`, `chipset`, `form-factor`, `ddr`, `memory-kit` (комплект планок), `integrated-graphics`, `psu-power` (мощность блока и пик потребления), `psu-efficiency` (80+), `atx3`, `gpu-power-connector`, `adapter`, `air-cooler`, `liquid-cooler`, `radiator`, `case-fan`, `intake`, `exhaust`, `airflow`, `pressure`, `m2`, `sata`, `max-power` (потребление под нагрузкой), `gpu-length`, `cooler-height`, `box-cooler`.
  - `parseRich(text: string): Segment[]` где `Segment = {type:"text", text:string} | {type:"term", id:string, label:string}`; разметка `[[id|слово]]`. `stripRich(text: string): string` — оставляет только слова. `richTermIds(text: string): string[]`.
  - `<Term id={TermId}>слово</Term>` — кнопка с `popovertarget`, рядом `div popover` с названием и объяснением; доступна с клавиатуры, закрывается Esc и кликом вне (нативное поведение popover). `<RichText text={string} />` — рендерит сегменты, термины через `Term`.

- [ ] **Step 1: Тесты:** `parseRich("а [[socket|сокет]] б")` даёт 3 сегмента; текст без разметки — один; `stripRich` убирает разметку; `richTermIds` находит ids; у каждого термина `name`/`explain` непустые, `explain` ≤ 280 символов; в объяснениях нет неразмеченных аббревиатур из списка `FORBIDDEN` (общая константа, объявляется в этом тесте и переиспользуется в задаче 4: `CFM`, `TBP`, `ΔT`, `СЖО`, `PPT`, `PL2`, `TDP`, `12V-2x6`, `PCIe`).
- [ ] **Step 2:** запуск — падает.
- [ ] **Step 3:** Реализовать `glossary.ts` (объяснения писать как другу, который не разбирается: что это, зачем, на что смотреть; без выдуманных цифр), `rich.ts`, `Term.tsx`, `RichText.tsx`. Стиль подсказки — токены цветов, читаемо на телефоне.
- [ ] **Step 4:** `npm run check`; в браузере временно показать `RichText` на любой странице и убедиться, что подсказка открывается мышью, Enter/Space и закрывается Esc.
- [ ] **Step 5:** Коммит «Словарь терминов и подсказки по нажатию».

---

### Task 4: Тексты простым языком

**Files:**

- Modify: `src/i18n/ru.ts`, `src/i18n/index.ts`, `src/i18n/i18n.test.ts`
- Create: `src/i18n/facts.ts`
- Test: `src/i18n/i18n.test.ts`, `src/i18n/facts.test.ts`

**Interfaces:**

- Consumes: `GLOSSARY`, `parseRich`, `richTermIds`, `stripRich`.
- Produces:
  - `IssueText = { title: string; why?: string; fix?: string }` (добавить `why` — «чем это грозит»); переписать **все** коды из `ISSUE_CODES` по схеме «что не так → чем грозит → что сделать», без аббревиатур вне разметки `[[…]]`.
  - `dict.severity = { error: "Не заработает", warning: "Лучше исправить", info: "Совет" }`.
  - `dict.verdict` — тексты светофора: `ok` «Всё подходит друг другу», `warnings` «Будет работать, но есть что улучшить», `errors` «Так собрать нельзя — детали не подходят друг к другу», `incomplete` — функция `(done, total) => string` «Выбрано {done} из {total} деталей».
  - `dict.steps: Record<StepId, { title: string; what: string; lookFor?: string; skippable?: string }>` — заголовок («Процессор»), «что это и зачем» (с разметкой терминов), «на что смотреть», текст пропуска («Можно пропустить: у процессора есть встроенная графика»).
  - `partFacts<K>(kind: K, part: PartOf<K>): string[]` в `facts.ts` — факты простыми словами из полей каталога (например «8 ядер», «потребляет до 162 Вт», «разъём [[socket|сокет]] AM5»), строки могут содержать разметку.
- Параметры движка, содержащие жаргон (`connector: "12V-2x6"`/`"PCIe 8-pin"` и т.п.), не менять в движке: переводить в тексте ru.ts по значению.

- [ ] **Step 1: Тесты** в `i18n.test.ts`: для каждого кода из `ISSUE_CODES` и набора реалистичных параметров: `title` непустой; во всех строках (`title`/`why`/`fix`) все id терминов есть в `GLOSSARY`; после удаления разметки `[[...]]` целиком в тексте нет ни одного токена из `FORBIDDEN`. Такая же проверка для `dict.steps`. В `facts.test.ts`: для первой детали каждой категории каталога `partFacts` возвращает ≥ 1 непустой факт, термины существуют.
- [ ] **Step 2:** запуск — падает на жаргоне и отсутствии `why`/`steps`.
- [ ] **Step 3:** Переписать `ru.ts`, добавить `facts.ts`, обновить `issueText`. Каждая формулировка проверяется вопросом «поймёт ли человек без знаний, что делать?».
- [ ] **Step 4:** `npm run check` зелёный (старый UI ещё использует часть ключей — не удалять, что используется; доработка UI в следующих задачах).
- [ ] **Step 5:** Коммит «Тексты проблем, шагов и характеристик простым языком».

---

### Task 5: Мастер — шаги с карточками выбора

**Files:**

- Create: `src/components/wizard/Wizard.tsx`, `StepPanel.tsx`, `CandidateCard.tsx`
- Modify: `src/components/BuildPage.tsx`; удалить `PartPicker.tsx`, `part-format.ts`

**Interfaces:**

- Consumes: `evaluateCandidates`, `partFacts`, `dict.steps`, `RichText`, `useBuildStore`.
- Consumes из задачи 1: `STEP_ORDER`, `StepId`, `stepState`.
- Produces: `Wizard`, `StepPanel`; `CandidateCard` props: `{ kind; result: CandidateResult; selected: boolean; onSelect: () => void }`. Показывает название (`brand model`), факты через `RichText`, значок «подходит» / «подойдёт, но…» / «не подходит» + причины (`issueText`).

- [ ] **Step 1:** Логика состояний и фильтра уже покрыта тестами задач 1–2; для UI тестов нет (jsdom не подключаем), проверка — в браузере на шаге 4.
- [ ] **Step 3:** Реализовать `Wizard` (открыт один шаг, по умолчанию первый `todo`; свёрнутые шаги показывают выбор и значок состояния: ✓ / ⚠ если по детали есть проблема / — ; переход на любой шаг свободен), `StepPanel` (заголовок, `what`, `lookFor`, список карточек: сначала `ok`, потом `warn`; кнопка «Показать и неподходящие» включает `blocked`; если подходящих нет — пояснение «Под выбранные детали вариантов нет» и неподходящие показаны сразу; выбранная деталь, которой нет в каталоге, — сообщение «Выбранной детали нет в каталоге, выберите заново»; кнопка «Дальше →» к следующему шагу; для `skippable` — текст из `dict.steps`). Шаг `storage` пока рендерит заглушку (делается в задаче 6). `BuildPage` рендерит `Wizard` слева, старый `ReportPanel` справа без изменений.
- [ ] **Step 4:** `npm run check`; в браузере пройти шаги 1–7: у несовместимых деталей есть причина, смена процессора на шаге 1 не удаляет выбранную плату, а помечает её ⚠.
- [ ] **Step 5:** Коммит «Пошаговый мастер с карточками выбора».

---

### Task 6: Шаг «Накопители»

**Files:**

- Create: `src/components/wizard/StorageStep.tsx`
- Modify: `StepPanel.tsx` (подключить), удалить `src/components/StoragePicker.tsx`

**Interfaces:**

- Consumes: `evaluateCandidates("storage", …)`, `useBuildStore` (`addStorage`, `setStorageQty`, `removeStorage`).
- Produces: `StorageStep` — список уже добавленных накопителей (название, количество ± с минимумом 1, «Убрать») и карточки доступных (`evaluateCandidates("storage", …)`) с кнопкой «Добавить»; неподходящие (нет слота) — по кнопке «Показать и неподходящие», с причиной.

- [ ] **Step 1:** Логика доступности уже покрыта тестом задачи 2 (M.2 при заполненных слотах). Добавить в `build-store` проверку нижней границы количества в тесте `src/store/build-store.test.ts` (запускается в node без DOM; `persist` с `skipHydration`): `setStorageQty(0, 0)` оставляет `qty = 1`.
- [ ] **Step 2:** запуск — тест новый, должен пройти (поведение уже есть) или упасть при расхождении; зафиксировать результат.
- [ ] **Step 3:** Реализовать `StorageStep`, подключить в `StepPanel` вместо заглушки, удалить старый `StoragePicker`.
- [ ] **Step 4:** `npm run check`; в браузере: добавить накопители до заполнения слотов M.2 — следующий M.2 помечен как неподходящий с причиной.
- [ ] **Step 5:** Коммит «Шаг накопителей: добавление, количество, слоты».

---

### Task 7: Итог — светофор, понятные проблемы, блок для опытных

**Files:**

- Create: `src/components/report/VerdictBanner.tsx`, `IssueList.tsx`, `ExpertDetails.tsx`, `MobileBar.tsx`
- Move: `src/components/FanConfigurator.tsx` → `src/components/report/FanConfigurator.tsx` (логика без изменений, поправить импорты)
- Modify: `BuildPage.tsx`; удалить `ReportPanel.tsx`

**Interfaces:**

- Consumes: `BuildReport`, `buildProgress`, `MISSING_PART_CODES`, `issueText`, `dict.verdict`, `dict.severity`.
- Produces:
  - `VerdictBanner({ report, progress })` — цвет по вердикту (токены `good`/`warn`/`bad`); для `incomplete` — «Выбрано N из 8 деталей» и «Осталось: …» (названия шагов из `dict.steps`); счётчики проблем простыми словами.
  - `IssueList({ issues })` — без `MISSING_PART_CODES`; у каждой проблемы метка важности, `title`, `why`, `fix` через `RichText`; пустой список — «Замечаний нет».
  - `ExpertDetails` — `<details>` «Подробности для опытных»: разбор потребления (ватты по деталям), числа продува, `FanConfigurator`, температура в комнате, количество комплектов памяти; закрыт по умолчанию.
  - `MobileBar` — прилипшая нижняя полоска на экранах уже `lg`: цвет и короткая фраза вердикта + ссылка «Подробнее» на блок итога; скрыта на `lg` и шире.
  - Отдельная спокойная строка «Каталог пока тестовый — данные ещё не сверены» вместо значка на каждой карточке (если есть хоть одна позиция `verified: false` в выбранных деталях).

- [ ] **Step 1: Тест** (логика без DOM) в `steps.test.ts` или `report`-хелпере: пустая сборка → `report.verdict === "incomplete"` и после фильтра `MISSING_PART_CODES` в списке проблем нет красных пунктов (Review Focus 5); сборка с устаревшим кулером/деталью даёт проблему `unknown-part`, не падение.
- [ ] **Step 2:** запуск — падает/проходит как ожидается; зафиксировать.
- [ ] **Step 3:** Реализовать компоненты и подключить в `BuildPage`; удалить `ReportPanel.tsx`; вынести из мастера всё, что осталось для опытных.
- [ ] **Step 4:** `npm run check`; в браузере: пустая страница без красного; сборка с ошибкой даёт красный светофор и понятное «что сделать»; блок для опытных раскрывается и показывает прежние цифры.
- [ ] **Step 5:** Коммит «Итог светофором, понятные проблемы, подробности для опытных».

---

### Task 8: Проверка целиком, документация, публикация

**Files:**

- Modify: `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `README.md` (при необходимости)

- [ ] **Step 1: Сквозная проверка в браузере (dev-сервер), по сценариям:**
  1. Новичок с нуля до зелёного светофора: процессор → … → накопители, на каждом шаге есть пояснение; ни одной непонятной аббревиатуры вне подсказки.
  2. Сценарий с ошибкой: процессор AM5 + плата LGA1700 через «Показать и неподходящие» → красный итог с «что сделать».
  3. Смена процессора на шаге 1 после выбора платы: плата остаётся, помечена ⚠, итог объясняет проблему (Review Focus 3).
  4. Устаревший id: вручную записать в `localStorage["pc-build"]` деталь `ghost`, перезагрузить — сайт не падает, шаг просит выбрать заново (Review Focus 1).
  5. Подсказки: открыть мышью, Enter/Space, закрыть Esc и кликом вне (Review Focus 4).
  6. Телефон 360×740 (`resize_window`): без горизонтальной прокрутки, нижняя полоска итога, карточки читаются.
  7. В консоли нет ошибок.
- [ ] **Step 2:** Проверить статический экспорт для Pages: `GITHUB_ACTIONS=true GITHUB_REPOSITORY=sanuax/components npx next build` проходит; `popover` работает под `/components/` (быстрый просмотр `out/` через временный сервер; затем остановить его и удалить `out/` и `.next/`).
- [ ] **Step 3:** Обновить документацию: в `CLAUDE.md` — принцип понятности, разметка `[[id|слово]]`, правило «новая деталь/проблема → факты и тексты простым языком, термин в `glossary.ts`», где лежат `candidates.ts` и `steps.ts`; в `ARCHITECTURE.md` — схема «кандидат → analyzeBuild»; в `ROADMAP.md` — отметить выполненное (понятный интерфейс), добавить «замены вместо X возьмите Y» и вариант А.
- [ ] **Step 4:** `npm run check` и `npm run build` зелёные; коммит «Документация: понятный конфигуратор».
- [ ] **Step 5:** Спросить пользователя, можно ли запушить (перепубликация сайта); после «да» — `git push origin main`, дождаться зелёного деплоя через публичное API Actions, открыть https://sanuax.github.io/components/ и повторить сценарий 1 коротко.
