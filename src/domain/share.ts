/**
 * «Поделиться сборкой»: ссылка вида `?build=<строка>`.
 *
 * В ссылке только id деталей и настройки — характеристики и цены берутся из каталога заново,
 * поэтому она короткая и не устаревает вместе с ценами. Строка закодирована base64url,
 * чтобы в адресе не было пробелов и кавычек.
 *
 * Каталог может измениться, а старая ссылка остаться: незнакомые id отбрасываем и считаем,
 * сколько их было, — человеку честно скажем, что часть деталей пришлось выкинуть.
 */
import { z } from "zod";
import type { Catalog } from "@/catalog/catalog";
import type { SinglePartKind } from "./build-helpers";
import { AirflowDirection, CasePosition } from "./schemas";
import type { AirflowDirectionT, Build, CasePositionT, FanGroup } from "./types";

const ShareSchema = z.object({
  v: z.literal(1),
  cpu: z.string().min(1).max(80).optional(),
  motherboard: z.string().min(1).max(80).optional(),
  ram: z.string().min(1).max(80).optional(),
  kits: z.number().optional(),
  gpu: z.string().min(1).max(80).optional(),
  psu: z.string().min(1).max(80).optional(),
  pcCase: z.string().min(1).max(80).optional(),
  cooler: z.string().min(1).max(80).optional(),
  storage: z.array(z.tuple([z.string().min(1).max(80), z.number()])).optional(),
  fans: z.array(z.tuple([z.string().min(1).max(80), z.number(), CasePosition, AirflowDirection])).optional(),
  radiator: z.tuple([CasePosition, AirflowDirection]).optional(),
  ambientC: z.number().optional(),
});

type Shared = z.infer<typeof ShareSchema>;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

/** Сборка, прочитанная из ссылки, и сколько деталей пришлось выкинуть (их больше нет в каталоге). */
export interface SharedBuild {
  build: Build;
  dropped: number;
}

export function encodeBuild(build: Build): string {
  const payload: Shared = { v: 1 };
  if (build.cpuId) payload.cpu = build.cpuId;
  if (build.motherboardId) payload.motherboard = build.motherboardId;
  if (build.ramId) payload.ram = build.ramId;
  if (build.ramKits !== 1) payload.kits = build.ramKits;
  if (build.gpuId) payload.gpu = build.gpuId;
  if (build.psuId) payload.psu = build.psuId;
  if (build.caseId) payload.pcCase = build.caseId;
  if (build.coolerId) payload.cooler = build.coolerId;
  if (build.storage.length > 0) payload.storage = build.storage.map((s) => [s.id, s.qty]);
  if (build.fans.length > 0) {
    payload.fans = build.fans.map((f): [string, number, CasePositionT, AirflowDirectionT] => [
      f.fanId,
      f.count,
      f.position,
      f.direction,
    ]);
  }
  if (build.radiator) payload.radiator = [build.radiator.position, build.radiator.direction];
  if (build.ambientC !== 25) payload.ambientC = build.ambientC;
  return toBase64Url(JSON.stringify(payload));
}

export function decodeBuild(raw: string | null | undefined, catalog: Catalog): SharedBuild | undefined {
  if (!raw) return undefined;

  let json: unknown;
  try {
    json = JSON.parse(fromBase64Url(raw));
  } catch {
    return undefined;
  }
  const parsed = ShareSchema.safeParse(json);
  if (!parsed.success) return undefined;
  const shared = parsed.data;

  let dropped = 0;
  const pick = (kind: SinglePartKind, id: string | undefined) => {
    if (!id) return undefined;
    if (catalog.get(kind, id)) return id;
    dropped++;
    return undefined;
  };

  const storage: Build["storage"] = [];
  for (const [id, qty] of shared.storage ?? []) {
    if (catalog.get("storage", id)) storage.push({ id, qty: clamp(qty, 1, 8) });
    else dropped++;
  }

  const fans: FanGroup[] = [];
  for (const [fanId, count, position, direction] of shared.fans ?? []) {
    if (catalog.get("fan", fanId)) fans.push({ fanId, count: clamp(count, 1, 10), position, direction });
    else dropped++;
  }

  const build: Build = {
    cpuId: pick("cpu", shared.cpu),
    motherboardId: pick("motherboard", shared.motherboard),
    ramId: pick("ram", shared.ram),
    ramKits: clamp(shared.kits ?? 1, 1, 4),
    gpuId: pick("gpu", shared.gpu),
    psuId: pick("psu", shared.psu),
    caseId: pick("case", shared.pcCase),
    coolerId: pick("cooler", shared.cooler),
    storage,
    fans,
    radiator: shared.radiator ? { position: shared.radiator[0], direction: shared.radiator[1] } : undefined,
    ambientC: clamp(shared.ambientC ?? 25, 10, 45),
  };

  // Совсем пустую сборку по ссылке не применяем: перепутанный адрес не должен стирать выбранное.
  const hasParts = Boolean(
    build.cpuId ||
    build.motherboardId ||
    build.ramId ||
    build.gpuId ||
    build.psuId ||
    build.caseId ||
    build.coolerId ||
    storage.length > 0,
  );
  return hasParts ? { build, dropped } : undefined;
}

/** base64url: те же байты, что base64, но без символов + / = — их можно ставить прямо в адрес. */
function toBase64Url(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): string {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(base64);
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}
