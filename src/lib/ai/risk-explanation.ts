// Penjelasan risiko tab Runway ditulis server, bukan Gemini (docs/KEPUTUSAN.md
// K28). Kalimat disusun dari kode alasan risiko dan tidak memakai kata dari chip
// risiko ("Risiko saldo habis: Tinggi/Sedang/Rendah") maupun angka yang sudah
// tampil di kartu Runway (umur saldo, tanggal habis, rata-rata per hari).
// Jumlah sisa hari tidak disebut "sampai akhir bulan" karena H_sisa bisa
// mencakup bulan berikutnya (computeRemainingDays).
// Fungsi murni.

import { RISK_HIGH_RUNWAY_DAYS } from "@/lib/config/constants";
import { formatDecimal } from "@/lib/format/number";

import type { RunwayPayload } from "./payload";

export function riskExplanation(
  p: Pick<RunwayPayload, "alasan_risiko" | "status_runway" | "sisa_hari">,
): string {
  switch (p.alasan_risiko) {
    case "SALDO_HABIS":
      return "Pengeluaran sudah melampaui seluruh dana yang tersedia dan belum ada pemasukan baru yang menutupnya.";
    case "RUNWAY_SANGAT_PENDEK":
      return `Dengan pola belanja sekarang, dana yang tersisa tidak cukup untuk ${formatDecimal(RISK_HIGH_RUNWAY_DAYS, 0)} hari ke depan.`;
    case "RUNWAY_KURANG_DARI_SISA_HARI":
      return `Dengan pola belanja sekarang, dana yang tersisa tidak cukup untuk ${formatDecimal(p.sisa_hari, 0)} hari yang menjadi acuan batas aman.`;
    default:
      return p.status_runway === "DATA_TIDAK_CUKUP"
        ? "Data pengeluaran belum cukup untuk memperkirakan daya tahan dana."
        : "Dengan pola belanja sekarang, dana yang tersisa cukup sampai akhir bulan.";
  }
}
