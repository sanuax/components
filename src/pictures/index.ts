/** Рисунок любой детали каталога: выбираем нужный по категории. */
import type { PartKind } from "@/domain/schemas";
import type { PartOf } from "@/domain/types";
import { casePicture } from "./case";
import {
  coolerPicture,
  cpuPicture,
  fanPicture,
  gpuPicture,
  motherboardPicture,
  psuPicture,
  ramPicture,
  storagePicture,
} from "./parts";
import type { Picture } from "./types";

export type { Picture, Shape, ShapeRole } from "./types";

export function partPicture<K extends PartKind>(kind: K, part: PartOf<K>): Picture {
  const p = part as PartOf<PartKind>;
  switch (kind) {
    case "case":
      return casePicture(p as PartOf<"case">);
    case "gpu":
      return gpuPicture(p as PartOf<"gpu">);
    case "cpu":
      return cpuPicture(p as PartOf<"cpu">);
    case "motherboard":
      return motherboardPicture(p as PartOf<"motherboard">);
    case "ram":
      return ramPicture(p as PartOf<"ram">);
    case "cooler":
      return coolerPicture(p as PartOf<"cooler">);
    case "psu":
      return psuPicture(p as PartOf<"psu">);
    case "fan":
      return fanPicture(p as PartOf<"fan">);
    default:
      return storagePicture(p as PartOf<"storage">);
  }
}
