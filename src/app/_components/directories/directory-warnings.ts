import { type WarningItem } from "@/components/feedback/warning-list";
import { basicWarnings } from "@/lib/engine/warnings";
import type { EngineResult } from "@/lib/engine/types";
import { WARNING_MESSAGES, formatBasicWarning } from "@/lib/messages";

/**
 * Banner peringatan saat dibaca (PRD 7.5): W-01 dan W-02 dari engine, lalu
 * W-03 bila diminta (halaman Runway). `today` dari jakartaToday.
 */
export function directoryWarnings(
  analytics: EngineResult,
  today: string,
  { includeTrend = false }: { includeTrend?: boolean } = {},
): WarningItem[] {
  const items: WarningItem[] = basicWarnings({
    periodEnd: analytics.periodEnd,
    dayCount: analytics.dayCount,
    today,
  }).map((w) => ({ code: w.code, message: formatBasicWarning(w) }));
  if (includeTrend && analytics.regressionStatus === "DATA_TIDAK_CUKUP") {
    items.push({ code: "W-03", message: WARNING_MESSAGES["W-03"]() });
  }
  return items;
}
