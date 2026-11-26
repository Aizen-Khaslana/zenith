"use client";

import { PlusIcon, TriangleAlertIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { MAX_MANUAL_ROWS_UI } from "@/lib/config/constants";
import {
  emptyManualRow,
  toRawTransaction,
  validateManualRow,
  type ManualField,
  type ManualRow,
} from "@/lib/import/manual-row";
import { readOpeningBalance } from "@/lib/import/opening-balance";
import { DATASET_MESSAGES } from "@/lib/messages";
import {
  createDatasetPayloadSchema,
  getIssueCode,
} from "@/lib/schemas/dataset";

import { ConfirmReplaceDialog } from "./confirm-replace-dialog";
import { ManualRowFields } from "./manual-row-fields";
import { OpeningBalanceField } from "./opening-balance-field";
import { useSaveNotice } from "./use-save-notice";

// PRD 6.1 butir 3: file_name untuk input manual.
const MANUAL_FILE_NAME = "Input manual";
const HEADERS = [
  "Tanggal",
  "Nama Transaksi",
  "Nominal",
  "Tipe",
  "Jenis Pengeluaran",
];

type ManualSectionProps = { hasData: boolean; today: string };

/**
 * Tab Input Manual (PRD 5.2). Validasi per sel memakai skema Zod bersama dan
 * pesan Lampiran B. SEMENTARA (K-88): Simpan hanya menampilkan toast. Draf
 * localStorage dikerjakan WP-04.
 */
export function ManualSection({ hasData, today }: ManualSectionProps) {
  const nextKey = useRef(1);
  const newRow = () => emptyManualRow(`baris-${nextKey.current++}`);
  const [rows, setRows] = useState<ManualRow[]>(() => [
    emptyManualRow("baris-0"),
  ]);
  const [touched, setTouched] = useState<Record<string, Set<ManualField>>>({});
  const [showAll, setShowAll] = useState(false);
  const [balanceText, setBalanceText] = useState("");
  const balance = readOpeningBalance(balanceText);
  const save = useSaveNotice(hasData);

  const errors = useMemo(
    () => rows.map((row, i) => validateManualRow(row, i + 1, today)),
    [rows, today],
  );
  const rowsValid =
    rows.length > 0 && errors.every((e) => Object.keys(e).length === 0);

  // F-08 hanya dapat diperiksa pada seluruh baris sekaligus.
  const datasetError = useMemo(() => {
    if (!rowsValid || balance.value === null) return null;
    const result = createDatasetPayloadSchema({ today }).safeParse({
      file_name: MANUAL_FILE_NAME,
      file_type: "MANUAL",
      opening_balance: balance.value,
      transactions: rows.map(toRawTransaction),
    });
    if (result.success) return null;
    const codes = result.error.issues.map(getIssueCode);
    return codes.includes("F-08") ? DATASET_MESSAGES["F-08"] : null;
  }, [rows, rowsValid, balance.value, today]);

  const canSave = rowsValid && balance.error === null && datasetError === null;
  const atLimit = rows.length >= MAX_MANUAL_ROWS_UI;

  function visibleErrors(row: ManualRow, index: number) {
    if (showAll) return errors[index] ?? {};
    const seen = touched[row.key];
    const all = errors[index] ?? {};
    return Object.fromEntries(
      Object.entries(all).filter(([field]) => seen?.has(field as ManualField)),
    );
  }

  return (
    <section className="bg-card text-card-foreground border-border flex min-w-0 flex-col gap-5 rounded-xl border p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Isi transaksi manual</h2>
        <p className="text-muted-foreground text-sm">
          Isi satu baris per transaksi. Pilih Tipe lebih dulu: Jenis Pengeluaran
          hanya diisi untuk Pengeluaran. Simpan aktif setelah semua sel valid.
        </p>
      </div>

      <OpeningBalanceField
        value={balanceText}
        onChange={setBalanceText}
        error={balance.error}
      />

      <div className="flex flex-col gap-3">
        <div
          aria-hidden="true"
          className="text-muted-foreground hidden text-xs font-semibold lg:grid lg:grid-cols-[2.5rem_9.5rem_minmax(0,1fr)_8.5rem_8.5rem_8.5rem_2.5rem] lg:gap-3"
        >
          <span>No</span>
          {HEADERS.map((h) => (
            <span key={h}>{h}</span>
          ))}
          <span />
        </div>
        {rows.length === 0 ? (
          <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm">
            Belum ada baris. Tekan Tambah baris untuk mulai mengisi.
          </p>
        ) : (
          <ol className="flex flex-col gap-3">
            {rows.map((row, index) => (
              <ManualRowFields
                key={row.key}
                row={row}
                rowNumber={index + 1}
                today={today}
                errors={visibleErrors(row, index)}
                onChange={(patch) =>
                  setRows((all) =>
                    all.map((r) =>
                      r.key === row.key ? { ...r, ...patch } : r,
                    ),
                  )
                }
                onBlur={(field) =>
                  setTouched((t) => ({
                    ...t,
                    [row.key]: new Set([...(t[row.key] ?? []), field]),
                  }))
                }
                onRemove={() =>
                  setRows((all) => all.filter((r) => r.key !== row.key))
                }
              />
            ))}
          </ol>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={atLimit}
            onClick={() => setRows((all) => [...all, newRow()])}
          >
            <PlusIcon aria-hidden="true" />
            Tambah baris
          </Button>
          <span className="text-muted-foreground text-xs tabular-nums">
            {rows.length} dari {MAX_MANUAL_ROWS_UI} baris
            {atLimit ? ". Batas baris tercapai." : ""}
          </span>
        </div>
      </div>

      {datasetError ? (
        <Alert variant="destructive">
          <TriangleAlertIcon aria-hidden="true" />
          <AlertDescription>{datasetError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        {!canSave && !showAll && rows.length > 0 ? (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="text-brand-accent-strong rounded-sm text-sm font-medium hover:underline sm:mr-auto"
          >
            Tampilkan semua kesalahan
          </button>
        ) : null}
        <Button
          type="button"
          disabled={!canSave}
          onClick={save.requestSave}
          className="h-10.5 min-w-37.5 rounded-sm text-[13px] font-semibold"
        >
          Simpan dan Analisis
        </Button>
      </div>
      <ConfirmReplaceDialog
        open={save.confirmOpen}
        onOpenChange={save.setConfirmOpen}
        onConfirm={save.confirm}
      />
    </section>
  );
}
