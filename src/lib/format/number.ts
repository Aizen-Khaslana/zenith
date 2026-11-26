// Angka desimal gaya Indonesia: koma desimal dan titik ribuan (PRD 5.1).
// Nilai sudah dibulatkan pemanggil sesuai PRD 7.8. Tanpa Intl agar hasil sama
// di server dan browser apa pun lokalnya.

const THOUSANDS_SEPARATOR = ".";
const DECIMAL_SEPARATOR = ",";
const DIGIT_GROUP = /\B(?=(\d{3})+(?!\d))/g;

export function formatDecimal(value: number, decimals: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Angka tidak valid: ${value}`);
  }
  const fixed = Math.abs(value).toFixed(decimals);
  const [whole = "0", fraction] = fixed.split(".");
  const grouped = whole.replace(DIGIT_GROUP, THOUSANDS_SEPARATOR);
  const text = fraction ? `${grouped}${DECIMAL_SEPARATOR}${fraction}` : grouped;
  const isZero = Number(fixed) === 0;
  return value < 0 && !isZero ? `-${text}` : text;
}

// Persentase pada antarmuka selalu satu desimal (PRD 7.8).
const PERCENT_DECIMALS = 1;

export function formatPercent(value: number): string {
  return `${formatDecimal(value, PERCENT_DECIMALS)}%`;
}
