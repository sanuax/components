/**
 * Все тексты интерфейса на русском.
 *
 * Чтобы добавить английский: скопируй файл в en.ts, переведи и укажи тип `Dictionary` —
 * TypeScript покажет всё, что забыл перевести.
 */
import type { PartKind } from "@/domain/schemas";
import type { AirflowDirectionT, CasePositionT, PanelTypeT } from "@/domain/types";
import type { IssueCode, IssueParams, PowerItemKey, Pressure, Severity, ThermalRating, Verdict } from "@/engine";

export interface IssueText {
  title: string;
  /** Что сделать, чтобы исправить. */
  fix?: string;
}

const positions: Record<CasePositionT, string> = {
  front: "спереди",
  top: "сверху",
  rear: "сзади",
  bottom: "снизу",
  side: "сбоку",
};
const pos = (p: IssueParams) => positions[p.position as CasePositionT] ?? String(p.position);

const issues: Record<IssueCode, (p: IssueParams) => IssueText> = {
  // Комплектность
  "unknown-part": (p) => ({
    title: `Деталь «${p.id}» не найдена в каталоге`,
    fix: "Выберите деталь заново — возможно, её удалили из каталога.",
  }),
  "missing-cpu": () => ({ title: "Не выбран процессор" }),
  "missing-motherboard": () => ({ title: "Не выбрана материнская плата" }),
  "missing-ram": () => ({ title: "Не выбрана оперативная память" }),
  "missing-gpu": () => ({
    title: "Нужна видеокарта",
    fix: "У процессора нет встроенной графики — без видеокарты не будет изображения.",
  }),
  "missing-psu": () => ({ title: "Не выбран блок питания" }),
  "missing-case": () => ({ title: "Не выбран корпус" }),
  "missing-storage": () => ({ title: "Не выбран накопитель", fix: "Добавьте хотя бы один SSD под систему." }),
  "missing-cooler": () => ({ title: "Не выбран кулер процессора", fix: "Этот процессор продаётся без кулера." }),
  "boxed-cooler-used": () => ({
    title: "Используется боксовый кулер",
    fix: "Для тишины и запаса по температуре лучше взять недорогой башенный кулер.",
  }),
  "missing-radiator-position": () => ({ title: "Укажите, куда ставится радиатор СЖО" }),

  // Совместимость
  "cpu-socket-mismatch": (p) => ({
    title: `Процессор (${p.cpuSocket}) не встанет в плату (${p.mbSocket})`,
    fix: "Выберите плату с тем же сокетом, что у процессора.",
  }),
  "cpu-memory-type-unsupported": (p) => ({ title: `${p.cpu} не поддерживает ${p.ramType}` }),
  "ram-type-mismatch": (p) => ({
    title: `Память ${p.ramType} не подходит к плате с ${p.mbType}`,
    fix: `Возьмите память ${p.mbType}.`,
  }),
  "ram-slots-exceeded": (p) => ({ title: `${p.modules} планок памяти, а слотов только ${p.slots}` }),
  "ram-capacity-exceeded": (p) => ({
    title: `${p.totalGb} ГБ памяти — больше, чем поддерживает плата (${p.maxGb} ГБ)`,
  }),
  "case-mb-form-factor": (p) => ({
    title: `Плата ${p.formFactor} не помещается в корпус`,
    fix: `Корпус поддерживает: ${p.supported}.`,
  }),
  "gpu-too-long": (p) => ({
    title: `Видеокарта ${p.gpuMm} мм не влезет (максимум ${p.maxMm} мм)`,
    fix: "Выберите карту короче или корпус просторнее.",
  }),
  "gpu-length-tight": (p) => ({
    title: `Видеокарта встанет впритык — запас ${p.spareMm} мм`,
    fix: "Проверьте, не мешают ли фронтальные вентиляторы или радиатор.",
  }),
  "cooler-socket-unsupported": (p) => ({
    title: `Кулер ${p.cooler} не поддерживает сокет ${p.socket}`,
    fix: "Иногда производитель высылает крепление отдельно — уточните.",
  }),
  "cooler-too-tall": (p) => ({ title: `Кулер ${p.coolerMm} мм не влезет (максимум ${p.maxMm} мм)` }),
  "cooler-height-tight": (p) => ({ title: `Кулер встанет впритык — запас ${p.spareMm} мм` }),
  "psu-form-factor-unsupported": (p) => ({
    title: `Блок питания ${p.psuFormFactor} не подходит корпусу`,
    fix: `Корпус поддерживает: ${p.supported}.`,
  }),
  "psu-sfx-in-atx-case": () => ({
    title: "SFX-блок в ATX-корпусе",
    fix: "Встанет через переходную рамку SFX→ATX (часто идёт в комплекте с БП).",
  }),
  "psu-too-long": (p) => ({ title: `Блок питания ${p.psuMm} мм длиннее допустимого (${p.maxMm} мм)` }),
  "m2-slots-exceeded": (p) => ({ title: `${p.count} M.2-накопителя, а слотов M.2 только ${p.slots}` }),
  "sata-ports-exceeded": (p) => ({ title: `${p.count} SATA-накопителя, а портов только ${p.ports}` }),
  "fan-mount-unavailable": (p) => ({ title: `Нет крепления под ${p.size} мм ${pos(p)}` }),
  "fan-mount-overfilled": (p) => ({
    title: `${pos(p)[0].toUpperCase()}${pos(p).slice(1)} не хватает места под все вентиляторы и радиатор`,
  }),
  "radiator-not-supported": (p) => ({ title: `Радиатор ${p.size} мм нельзя поставить ${pos(p)}` }),

  // Питание
  "psu-overloaded": (p) => ({
    title: `Блока питания не хватит: пик ${p.peakW} Вт при ${p.psuW} Вт`,
    fix: `Возьмите БП от ${p.recommendedW} Вт.`,
  }),
  "psu-load-high": (p) => ({
    title: `Блок питания работает на ${p.loadPct}% на пике`,
    fix: `Будет шумно и без запаса. Лучше от ${p.recommendedW} Вт.`,
  }),
  "psu-oversized": (p) => ({
    title: `Блок питания с большим запасом (${p.loadPct}% на пике)`,
    fix: `Хватит и ${p.recommendedW} Вт — можно сэкономить.`,
  }),
  "psu-below-gpu-recommendation": (p) => ({
    title: `Производитель видеокарты рекомендует БП от ${p.gpuRecW} Вт`,
    fix: `Сейчас ${p.psuW} Вт.`,
  }),
  "psu-transient-risk": (p) => ({
    title: "Риск отключения при скачках нагрузки видеокарты",
    fix: `Кратковременные пики до ~${p.transientW} Вт. Лучше БП стандарта ATX 3.0/3.1.`,
  }),
  "gpu-connectors-missing": (p) => ({
    title: `Не хватает разъёмов питания видеокарты (${p.connector})`,
    fix: `Нужно ${p.need}, у блока питания ${p.have}.`,
  }),
  "gpu-needs-adapter": (p) => ({
    title: "Видеокарта подключится через переходник",
    fix: `Нужно ${p.pins}× PCIe 8-pin. Лучше БП с родным разъёмом 12V-2x6.`,
  }),

  // Охлаждение
  "no-case-fans": () => ({
    title: "В корпусе нет вентиляторов",
    fix: "Минимум — 2 на вдув спереди и 1 на выдув сзади.",
  }),
  "no-intake-fans": () => ({ title: "Нет вентиляторов на вдув", fix: "Поставьте 2–3 вентилятора спереди на вдув." }),
  "no-exhaust-fans": () => ({
    title: "Нет вентиляторов на выдув",
    fix: "Поставьте вентилятор сзади и/или сверху на выдув.",
  }),
  "airflow-insufficient": (p) => ({
    title: `Слабый продув: воздух в корпусе на ${p.deltaTC}°C теплее комнаты`,
    fix: `Сейчас ~${p.throughputCfm} CFM, желательно ~${p.requiredCfm} CFM.`,
  }),
  "airflow-critical": (p) => ({
    title: `Корпус будет перегреваться: +${p.deltaTC}°C к температуре комнаты`,
    fix: `Сейчас ~${p.throughputCfm} CFM, нужно ~${p.requiredCfm} CFM. Добавьте вентиляторы или смените корпус.`,
  }),
  "negative-pressure": () => ({
    title: "Отрицательное давление в корпусе",
    fix: "Выдув сильнее вдува — пыль будет затягивать через щели. Добавьте вентилятор на вдув.",
  }),
  "top-intake": () => ({
    title: "Верхние вентиляторы на вдув",
    fix: "Тёплый воздух поднимается вверх — сверху обычно ставят на выдув.",
  }),
  "bottom-exhaust": () => ({
    title: "Нижние вентиляторы на выдув",
    fix: "Снизу обычно ставят на вдув — так холодный воздух идёт прямо к видеокарте.",
  }),
  "rear-intake": () => ({
    title: "Задний вентилятор на вдув",
    fix: "Сзади обычно ставят на выдув, иначе потоки спереди и сзади мешают друг другу.",
  }),
  "fans-behind-restricted-panel": (p) => ({
    title: `Вентиляторы ${pos(p)} за почти глухой панелью`,
    fix: "Они теряют больше половины потока. Ищите корпус с сетчатой панелью.",
  }),
  "cooler-underpowered": (p) => ({
    title: `Кулер рассчитан на ${p.coolerW} Вт, а процессор выделяет до ${p.cpuW} Вт`,
    fix: "Под полной нагрузкой процессор будет сбрасывать частоты. Возьмите кулер мощнее.",
  }),
  "aio-small-radiator": (p) => ({
    title: `Радиатора 120/140 мм мало для процессора на ${p.cpuW} Вт`,
    fix: "Возьмите СЖО 240 мм или больше.",
  }),
  "aio-front-intake": () => ({
    title: "Радиатор СЖО спереди на вдув",
    fix: "Видеокарта получит подогретый процессором воздух. Нормально, но сверху на выдув — обычно лучше.",
  }),
};

export const ru = {
  app: {
    title: "Сборка ПК",
    subtitle: "Проверка совместимости, блока питания и продува корпуса",
    reset: "Очистить сборку",
  },
  parts: {
    cpu: "Процессор",
    motherboard: "Материнская плата",
    ram: "Оперативная память",
    gpu: "Видеокарта",
    psu: "Блок питания",
    case: "Корпус",
    cooler: "Кулер процессора",
    fan: "Вентилятор",
    storage: "Накопители",
  } satisfies Record<PartKind, string>,
  picker: {
    notSelected: "— не выбрано —",
    unverified: "данные не сверены",
    ramKits: "Комплектов",
    addStorage: "Добавить накопитель",
    remove: "Убрать",
  },
  positions,
  directions: { intake: "Вдув", exhaust: "Выдув" } satisfies Record<AirflowDirectionT, string>,
  panels: {
    open: "открыто",
    mesh: "сетка",
    "filtered-mesh": "сетка с фильтром",
    vented: "прорези",
    restricted: "почти глухая",
  } satisfies Record<PanelTypeT, string>,
  fans: {
    title: "Вентиляторы корпуса",
    hint: "При выборе корпуса подставляются комплектные вентиляторы — меняйте как у вас.",
    add: "Добавить группу",
    resetToStock: "Вернуть комплектные",
    position: "Где",
    direction: "Направление",
    model: "Модель",
    count: "Шт.",
    radiator: "Радиатор СЖО",
    selectCaseFirst: "Сначала выберите корпус.",
  },
  ambient: "Температура в комнате, °C",
  verdict: {
    incomplete: "Сборка не завершена",
    errors: "Есть ошибки — так собрать нельзя",
    warnings: "Соберётся, но есть что улучшить",
    ok: "Всё отлично",
  } satisfies Record<Verdict, string>,
  severity: { error: "Ошибка", warning: "Внимание", info: "Совет" } satisfies Record<Severity, string>,
  power: {
    title: "Питание",
    peak: "Пиковое потребление",
    recommended: "Рекомендуемый БП",
    load: "Загрузка БП на пике",
    items: {
      cpu: "Процессор",
      gpu: "Видеокарта",
      motherboard: "Материнская плата",
      ram: "Память",
      storage: "Накопители",
      fans: "Вентиляторы",
      pump: "Помпа СЖО",
      peripherals: "USB и прочее",
    } satisfies Record<PowerItemKey, string>,
    empty: "Выберите процессор или видеокарту.",
  },
  thermal: {
    title: "Продув корпуса",
    scenario: "Расчёт для полной нагрузки на процессор и видеокарту одновременно.",
    heat: "Тепло внутри корпуса",
    intake: "Вдув (реально)",
    exhaust: "Выдув (реально)",
    throughput: "Проходит через корпус",
    required: "Нужно для +8°C",
    deltaT: "Нагрев воздуха",
    internal: "Воздух внутри",
    pressureLabel: "Давление",
    pressure: { positive: "положительное", balanced: "сбалансированное", negative: "отрицательное" } satisfies Record<
      Pressure,
      string
    >,
    rating: {
      excellent: "Отличный продув",
      good: "Хороший продув",
      ok: "Нормальный продув",
      poor: "Слабый продув",
      bad: "Перегрев",
    } satisfies Record<ThermalRating, string>,
    empty: "Выберите корпус и процессор или видеокарту.",
  },
  issuesTitle: "Что проверили",
  noIssues: "Замечаний нет.",
  disclaimer:
    "Расчёты — инженерная оценка, а не измерение. Реальные цифры зависят от конкретных моделей, кабель-менеджмента и настроек.",
  issues,
};

export type Dictionary = typeof ru;
