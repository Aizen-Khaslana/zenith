import { InfoIcon } from "lucide-react";

import { Banner, type WarningCode } from "./banner";

export type WarningItem = { code: WarningCode; message: string };

// W-04 adalah keterangan metode, bukan masalah data, sehingga tampil sebagai
// catatan abu-abu 14px, bukan spanduk kuning (KD-14). Teksnya tidak berubah.
const NOTE_CODES: readonly WarningCode[] = ["W-04"];

/** Banner peringatan berurutan (PRD 5.1, 7.5). Kosong: tidak merender apa pun. */
export function WarningList({ warnings }: { warnings: WarningItem[] }) {
  if (warnings.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {warnings.map((w) =>
        NOTE_CODES.includes(w.code) ? (
          <p
            key={w.code}
            data-code={w.code}
            className="text-muted-foreground flex items-start gap-2 text-sm"
          >
            <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {w.message}
          </p>
        ) : (
          <Banner key={w.code} code={w.code} message={w.message} />
        ),
      )}
    </div>
  );
}
