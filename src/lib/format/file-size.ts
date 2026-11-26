// Ukuran berkas untuk baris berkas terpilih, contoh "18,0 KB".
import { formatDecimal } from "./number";

const KILOBYTE = 1_024;
const MEGABYTE = KILOBYTE * KILOBYTE;
const SIZE_DECIMALS = 1;
const SCALE = 10 ** SIZE_DECIMALS;

export function formatFileSize(bytes: number): string {
  if (bytes >= MEGABYTE) {
    return `${formatDecimal(Math.floor((bytes / MEGABYTE) * SCALE) / SCALE, SIZE_DECIMALS)} MB`;
  }
  if (bytes >= KILOBYTE) {
    return `${formatDecimal(Math.floor((bytes / KILOBYTE) * SCALE) / SCALE, SIZE_DECIMALS)} KB`;
  }
  return `${bytes} B`;
}
