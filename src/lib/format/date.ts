// Format tanggal panjang Indonesia, contoh "14 November 2026" (K-70).
// Dihitung dari teks YYYY-MM-DD tanpa Date atau Intl, sehingga hasil sama
// di server dan browser apa pun zona waktunya.

import { diffDays, parseIsoDate } from "@/lib/date/calendar";

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export function formatLongDate(value: string): string {
  const { year, month, day } = parseIsoDate(value);
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

/** Bulan rekap "2026-11" menjadi "November 2026" (KD-11). */
export function formatMonthYear(value: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  const month = match ? Number(match[2]) : 0;
  if (!match || month < 1 || month > 12) {
    throw new RangeError(`Bulan harus YYYY-MM: ${value}`);
  }
  return `${MONTH_NAMES[month - 1]} ${match[1]}`;
}

/**
 * Tanggal ringkas "1 Nov 2026" untuk keterangan di samping input tanggal
 * bawaan browser (KD-22). Teks yang bukan tanggal sah menjadi null.
 */
export function formatCompactDate(value: string): string | null {
  try {
    const { year, month, day } = parseIsoDate(value);
    return `${day} ${SHORT_MONTH_NAMES[month - 1]} ${year}`;
  } catch {
    return null;
  }
}

/** Label sumbu grafik, contoh "1 Nov". */
export function formatShortDate(value: string): string {
  const { month, day } = parseIsoDate(value);
  return `${day} ${SHORT_MONTH_NAMES[month - 1]}`;
}

/**
 * Rentang tanggal "1 sampai 14 November 2026" (PRD 5.8, tanpa tanda hubung).
 * Bulan dan tahun yang sama tidak diulang.
 */
export function formatDateRange(start: string, end: string): string {
  if (diffDays(end, start) < 0) {
    throw new RangeError(`Rentang terbalik: ${start} sampai ${end}`);
  }
  if (start === end) return formatLongDate(start);
  const a = parseIsoDate(start);
  const b = parseIsoDate(end);
  if (a.year !== b.year) {
    return `${formatLongDate(start)} sampai ${formatLongDate(end)}`;
  }
  if (a.month !== b.month) {
    return `${a.day} ${MONTH_NAMES[a.month - 1]} sampai ${formatLongDate(end)}`;
  }
  return `${a.day} sampai ${formatLongDate(end)}`;
}
