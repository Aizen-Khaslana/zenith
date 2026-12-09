// Format nominal rupiah (PRD 5.1): Rp1.337.000 dan -Rp300.000.
// Masukan wajib bilangan bulat. Pembulatan dilakukan pemanggil (PRD 7.8).
// Tidak memakai Intl agar hasil sama di server dan browser apa pun lokalnya.

const THOUSANDS_SEPARATOR = ".";
const DIGIT_GROUP = /\B(?=(\d{3})+(?!\d))/g;

export function formatRupiah(value: number): string {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Nominal rupiah harus bilangan bulat: ${value}`);
  }
  const digits = Math.abs(value)
    .toString()
    .replace(DIGIT_GROUP, THOUSANDS_SEPARATOR);
  return value < 0 ? `-Rp${digits}` : `Rp${digits}`;
}

// Label sumbu grafik: ringkas dan tidak pasti, bukan pengganti formatRupiah.
const THOUSAND = 1_000;
const MILLION = 1_000_000;
const MILLION_DECIMALS = 1;

/** Contoh Rp160rb dan Rp1,5jt. */
export function formatRupiahCompact(value: number): string {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs >= MILLION) {
    const text = (abs / MILLION)
      .toFixed(MILLION_DECIMALS)
      .replace(/\.0$/, "")
      .replace(".", ",");
    return `${sign}Rp${text}jt`;
  }
  if (abs >= THOUSAND) {
    return `${sign}Rp${Math.round(abs / THOUSAND)}rb`;
  }
  return `${sign}Rp${Math.round(abs)}`;
}

/**
 * Label sumbu Y tanpa pembulatan menyesatkan (KD-21): desimal secukupnya agar
 * nilai titik sumbu tampil persis, contoh Rp2,25jt, Rp1,5jt, dan Rp500rb.
 */
export function formatRupiahAxis(value: number): string {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const unit = abs >= MILLION ? MILLION : abs >= THOUSAND ? THOUSAND : 1;
  const suffix = unit === MILLION ? "jt" : unit === THOUSAND ? "rb" : "";
  const exact = (abs / unit)
    .toFixed(6)
    .replace(/\.?0+$/, "")
    .replace(".", ",");
  return `${sign}Rp${exact}${suffix}`;
}
