import { runwayHeadline } from "@/components/data-display/runway-text";
import type { RegressionStatus } from "@/lib/domain/enums";
import { roundBurnRate, roundRunwayDays } from "@/lib/engine/rounding";
import type { EngineResult } from "@/lib/engine/types";
import { formatLongDate } from "@/lib/format/date";
import { formatDecimal } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/rupiah";

// Slope dan intercept ditampilkan dua desimal seperti Lampiran D.
const COEFFICIENT_DECIMALS = 2;

const REGRESSION_STATUS_TEXT: Record<RegressionStatus, string> = {
  DIPREDIKSI: "Status regresi: tren ditemukan",
  ESTIMASI_RATA_RATA:
    "Status regresi: tren tidak naik, tanggal memakai estimasi rata-rata",
  TIDAK_HABIS: "Status regresi: tidak habis dalam cakrawala prediksi",
  DATA_TIDAK_CUKUP: "Status regresi: data pengeluaran belum cukup",
  SUDAH_HABIS: "Status regresi: kas sudah habis",
};

function regressionNote(a: EngineResult): string {
  if (a.regressionStatus === "DIPREDIKSI" && a.depletionDate) {
    return `Tren pengeluaran harian dipakai untuk memprediksi saldo habis pada ${formatLongDate(a.depletionDate)}.`;
  }
  if (a.regressionStatus === "ESTIMASI_RATA_RATA") {
    return "Tren pengeluaran tidak naik, sehingga tanggal habis memakai runway rata-rata.";
  }
  return "Tanggal habis dari regresi tidak tersedia untuk data ini.";
}

const CARD =
  "bg-card text-card-foreground border-border flex min-w-0 flex-col gap-3 rounded-xl border p-6";

/** Penjelasan dua metode: burn rate dan regresi (desain 05). */
export function MethodSection({ analytics }: { analytics: EngineResult }) {
  const runway = roundRunwayDays(analytics);
  const hasCoefficients =
    analytics.slopeM !== null && analytics.interceptC !== null;
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className={CARD}>
        <h2 className="text-lg font-semibold">
          01 / Runway berbasis burn rate
        </h2>
        <p className="text-muted-foreground text-sm">
          Saldo saat ini dibagi rata-rata pengeluaran harian
        </p>
        <p className="text-base font-semibold break-words tabular-nums">
          {analytics.runwayStatus === "NORMAL"
            ? `${formatRupiah(analytics.currentBalance)} ÷ ${formatRupiah(roundBurnRate(analytics))}/hari = ${runwayHeadline(analytics.runwayStatus, runway)}`
            : runwayHeadline(analytics.runwayStatus, runway)}
        </p>
        <p className="text-muted-foreground text-sm">
          Estimasi durasi dengan pola pengeluaran rata-rata tetap. Bukan tanggal
          habis dari regresi.
        </p>
      </div>
      <div className={CARD}>
        <h2 className="text-lg font-semibold">
          02 / Prediksi berbasis regresi
        </h2>
        <p className="text-brand-accent-strong text-sm font-medium">
          {REGRESSION_STATUS_TEXT[analytics.regressionStatus]}
        </p>
        {hasCoefficients ? (
          <p className="text-base font-semibold break-words tabular-nums">
            Slope {formatDecimal(analytics.slopeM!, COEFFICIENT_DECIMALS)} ·
            Intercept{" "}
            {formatDecimal(analytics.interceptC!, COEFFICIENT_DECIMALS)}
          </p>
        ) : null}
        <p className="text-muted-foreground text-sm">
          {regressionNote(analytics)}
        </p>
      </div>
    </section>
  );
}
