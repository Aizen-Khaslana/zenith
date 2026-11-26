"use client";

import { EyeIcon, TriangleAlertIcon } from "lucide-react";
import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatDateRange } from "@/lib/format/date";
import { formatFileSize } from "@/lib/format/file-size";
import { checkUploadFile } from "@/lib/import/file-check";
import { readOpeningBalance } from "@/lib/import/opening-balance";
import { DATASET_MESSAGES } from "@/lib/messages";

import { ConfirmReplaceDialog } from "./confirm-replace-dialog";
import { Dropzone } from "./dropzone";
import { FileRow } from "./file-row";
import { ImportSteps, type ImportStep } from "./import-steps";
import { OpeningBalanceField } from "./opening-balance-field";
import { SampleResult, type SampleSummary } from "./sample-result";
import { useSaveNotice } from "./use-save-notice";

export type UploadSample = SampleSummary & {
  fileName: string;
  periodStart: string;
  periodEnd: string;
};

type UploadSectionProps = {
  hasData: boolean;
  sample: UploadSample;
};

type Selection =
  | { kind: "none" }
  | { kind: "file"; name: string; size: number }
  | { kind: "sample" };

/**
 * Tab Unggah File (PRD 5.2). F-01 dan F-02 diperiksa sungguhan. Isi berkas
 * belum dibaca (WP-04), sehingga Buka analisis untuk berkas pengguna
 * nonaktif. "Lihat contoh hasil" menampilkan keadaan siap dari D-01.
 */
export function UploadSection({ hasData, sample }: UploadSectionProps) {
  const [selection, setSelection] = useState<Selection>({ kind: "none" });
  const [fileError, setFileError] = useState<string | null>(null);
  const [balanceText, setBalanceText] = useState("");
  const balance = readOpeningBalance(balanceText);
  const save = useSaveNotice(hasData);

  function handleFile(file: File) {
    const code = checkUploadFile({ name: file.name, size: file.size });
    if (code) {
      setFileError(DATASET_MESSAGES[code]);
      setSelection({ kind: "none" });
      return;
    }
    setFileError(null);
    setSelection({ kind: "file", name: file.name, size: file.size });
  }

  function clear() {
    setSelection({ kind: "none" });
    setFileError(null);
  }

  const step: ImportStep =
    selection.kind === "sample" ? 3 : selection.kind === "file" ? 2 : 1;
  const canAnalyze = selection.kind === "sample" && balance.error === null;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <ImportSteps current={step} />
      <section className="bg-card text-card-foreground border-border flex min-w-0 flex-col gap-5 rounded-xl border p-5 sm:p-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Unggah riwayat transaksi</h2>
          <p className="text-muted-foreground text-sm">
            Unggahan baru menggantikan data pada direktori ini.
          </p>
        </div>

        {selection.kind === "none" ? <Dropzone onFile={handleFile} /> : null}

        {fileError ? (
          <Alert variant="destructive">
            <TriangleAlertIcon aria-hidden="true" />
            <AlertDescription>{fileError}</AlertDescription>
          </Alert>
        ) : null}

        {selection.kind === "file" ? (
          <>
            <FileRow
              name={selection.name}
              detail={formatFileSize(selection.size)}
              onRemove={clear}
              removeLabel="Batalkan berkas"
            />
            <p className="text-muted-foreground text-sm">
              Berkas lolos pemeriksaan format dan ukuran. Pembacaan isi berkas
              belum tersedia pada versi ini, sehingga data belum dapat
              divalidasi.
            </p>
          </>
        ) : null}

        {selection.kind === "sample" ? (
          <FileRow
            name={sample.fileName}
            detail={`${sample.rowCount} transaksi · ${formatDateRange(sample.periodStart, sample.periodEnd)}`}
            onRemove={clear}
            removeLabel="Tutup contoh hasil"
          />
        ) : null}

        <OpeningBalanceField
          value={balanceText}
          onChange={setBalanceText}
          error={balance.error}
        />

        {selection.kind === "sample" ? <SampleResult summary={sample} /> : null}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          {selection.kind === "sample" ? (
            <span />
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setFileError(null);
                setSelection({ kind: "sample" });
              }}
            >
              <EyeIcon aria-hidden="true" />
              Lihat contoh hasil
            </Button>
          )}
          <Button
            type="button"
            disabled={!canAnalyze}
            onClick={save.requestSave}
            className="h-10.5 min-w-37.5 rounded-sm text-[13px] font-semibold"
          >
            Buka analisis
          </Button>
        </div>
      </section>
      <ConfirmReplaceDialog
        open={save.confirmOpen}
        onOpenChange={save.setConfirmOpen}
        onConfirm={save.confirm}
      />
    </div>
  );
}
