import type { WarningItem } from "@/components/feedback/warning-list";
import type { EngineResult } from "@/lib/engine/types";
import { basicWarnings } from "@/lib/engine/warnings";
import { WARNING_MESSAGES, formatBasicWarning } from "@/lib/messages";

export type DashboardWarnings = {
  /** Tab Ringkasan: W-01 dan W-02. */
  summary: WarningItem[];
  /** Tab Runway: W-01, W-02, W-03 bila tren tidak tersedia, lalu W-04. */
  runway: WarningItem[];
};

/**
 * Banner peringatan saat dibaca (PRD 7.5). `today` adalah tanggal hari ini
 * pada zona Asia/Jakarta (jakartaToday), diterima sebagai parameter.
 */
export function dashboardWarnings(
  analytics: Pick<EngineResult, "periodEnd" | "dayCount" | "regressionStatus">,
  today: string,
): DashboardWarnings {
  const summary: WarningItem[] = basicWarnings({
    periodEnd: analytics.periodEnd,
    dayCount: analytics.dayCount,
    today,
  }).map((w) => ({ code: w.code, message: formatBasicWarning(w) }));
  const runway: WarningItem[] = [...summary];
  if (analytics.regressionStatus === "DATA_TIDAK_CUKUP") {
    runway.push({ code: "W-03", message: WARNING_MESSAGES["W-03"]() });
  }
  runway.push({ code: "W-04", message: WARNING_MESSAGES["W-04"]() });
  return { summary, runway };
}
