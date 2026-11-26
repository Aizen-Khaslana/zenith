// Isian angka pada formulir: "200000", "200.000", "Rp200.000", "1.500,5".
// Titik pemisah ribuan harus per tiga digit. Teks yang tidak dikenali
// dikembalikan apa adanya agar skema Zod memberi kode yang tepat (V-06/V-14).

const RUPIAH_PREFIX = /^rp\s*/i;
const GROUPED = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/;
const PLAIN = /^-?\d+(,\d+)?$/;

export function parseNumberInput(text: string): number | string | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return undefined;
  const body = trimmed.replace(RUPIAH_PREFIX, "");
  if (!GROUPED.test(body) && !PLAIN.test(body)) return text;
  return Number(body.replaceAll(".", "").replace(",", "."));
}
