// Warna jenis pengeluaran dari token chart (globals.css), satu sumber untuk
// grafik alokasi dan batang per jenis.
import type { ExpenseTier } from "@/lib/domain/enums";

export const TIERS: readonly ExpenseTier[] = ["PRIMER", "SEKUNDER", "TERSIER"];

/** Untuk atribut SVG (Recharts). */
export const TIER_COLOR: Record<ExpenseTier, string> = {
  PRIMER: "var(--color-chart-1)",
  SEKUNDER: "var(--color-chart-2)",
  TERSIER: "var(--color-chart-3)",
};

/** Kelas latar untuk titik legenda dan batang. */
export const TIER_BG: Record<ExpenseTier, string> = {
  PRIMER: "bg-chart-1",
  SEKUNDER: "bg-chart-2",
  TERSIER: "bg-chart-3",
};
