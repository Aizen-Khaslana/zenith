// Teks status runway dan prediksi tanggal habis (PRD 5.4, AC-03.1 sampai
// AC-03.8). Dipakai kartu Dashboard dan halaman Runway agar teksnya satu.

import { HORIZON_DAYS } from "@/lib/config/constants";
import type { RegressionStatus, RunwayStatus } from "@/lib/domain/enums";
import { formatLongDate } from "@/lib/format/date";
import { formatDecimal } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/rupiah";

// Runway ditampilkan satu desimal (PRD 7.8).
const RUNWAY_DECIMALS = 1;

/** R sudah dibulatkan (roundRunwayDays). */
export function runwayHeadline(
  status: RunwayStatus,
  roundedDays: number | null,
): string {
  if (status === "HABIS") return "Kas sudah habis";
  if (status === "TIDAK_TERHINGGA" || roundedDays === null) {
    return "Tidak terhingga (tidak ada pengeluaran)";
  }
  return `${formatDecimal(roundedDays, RUNWAY_DECIMALS)} hari`;
}

/** B sudah dibulatkan (roundBurnRate). */
export function burnRateText(roundedBurnRate: number): string {
  return `${formatRupiah(roundedBurnRate)} per hari`;
}

/** Metode tanggal habis (AC-03.1, AC-03.6). */
export function predictionLabel(status: RegressionStatus): string {
  return status === "ESTIMASI_RATA_RATA"
    ? "Estimasi rata-rata"
    : "Prediksi tren (regresi)";
}

/** Nilai utama kartu tanggal habis. */
export function predictionHeadline(
  status: RegressionStatus,
  date: string | null,
): string {
  switch (status) {
    case "DIPREDIKSI":
    case "ESTIMASI_RATA_RATA":
      return date ? formatLongDate(date) : "Belum dapat diprediksi";
    case "TIDAK_HABIS":
      return `Tidak diprediksi habis dalam ${HORIZON_DAYS} hari`;
    case "SUDAH_HABIS":
      return "Kas sudah habis";
    case "DATA_TIDAK_CUKUP":
      return "Belum dapat diprediksi";
  }
}

/** Satu kalimat untuk kartu daya tahan Dashboard (K-89). */
export function predictionSentence(
  status: RegressionStatus,
  date: string | null,
): string | null {
  switch (status) {
    case "DIPREDIKSI":
    case "ESTIMASI_RATA_RATA":
      return date
        ? `${predictionLabel(status)}: ${formatLongDate(date)}`
        : null;
    case "TIDAK_HABIS":
      return predictionHeadline(status, date);
    case "DATA_TIDAK_CUKUP":
      return "Data pengeluaran belum cukup untuk memprediksi tanggal habis";
    case "SUDAH_HABIS":
      return null;
  }
}
