import { CheckIcon } from "lucide-react";

import { SampleDataNotice } from "@/components/feedback/sample-data-notice";
import type { TransactionInput } from "@/lib/schemas/dataset";

import { PreviewTable } from "./preview-table";

export type SampleSummary = {
  rowCount: number;
  previewRows: readonly TransactionInput[];
};

/**
 * Contoh keadaan "Data siap dianalisis" dan pratinjau D-01 (K-88). Bukan isi
 * berkas pengguna, karena itu selalu disertai penanda Data contoh.
 */
export function SampleResult({ summary }: { summary: SampleSummary }) {
  return (
    <div className="flex flex-col gap-5">
      <SampleDataNotice />
      <div className="bg-status-sehat-soft text-status-sehat flex flex-col gap-1 rounded-xl px-5 py-4">
        <p className="flex items-center gap-2 text-base font-semibold">
          <CheckIcon aria-hidden="true" className="size-4" />
          Data siap dianalisis
        </p>
        <p className="text-sm">
          {summary.rowCount} dari {summary.rowCount} transaksi valid · 5 kolom
          wajib ditemukan.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-base font-semibold">Pratinjau data</h3>
        <p className="text-muted-foreground text-xs">
          {summary.previewRows.length} baris pertama dari {summary.rowCount}{" "}
          transaksi.
        </p>
        <PreviewTable rows={summary.previewRows} />
      </div>
    </div>
  );
}
