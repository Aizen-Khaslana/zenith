// Pemeriksaan berkas sebelum parsing (PRD 5.2 langkah 2): ekstensi (F-01)
// lalu ukuran (F-02). Isi berkas tidak dibaca di sini.

import { MAX_FILE_BYTES } from "@/lib/config/constants";

/** Ekstensi yang didukung, juga dipakai atribut accept pada input berkas. */
export const UPLOAD_EXTENSIONS = [".xlsx", ".xls", ".csv"] as const;

export type UploadFileCode = "F-01" | "F-02";

export function checkUploadFile({
  name,
  size,
}: {
  name: string;
  size: number;
}): UploadFileCode | null {
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot).toLowerCase() : "";
  if (!UPLOAD_EXTENSIONS.some((ext) => ext === extension)) return "F-01";
  if (size > MAX_FILE_BYTES) return "F-02";
  return null;
}
