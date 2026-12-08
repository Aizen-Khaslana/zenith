"use client";

import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  DownloadIcon,
  FileSpreadsheetIcon,
  PaletteIcon,
  PlusIcon,
  SaveIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { CardThemeIcon } from "@/components/card-theme-icon";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  HEALTHY_RATIO_PERCENT,
  MAX_MANUAL_ROWS_UI,
} from "@/lib/config/constants";
import { CARD_THEME_PRESETS } from "@/lib/domain/card-themes";
import {
  CARD_THEMES,
  EXPENSE_TIERS,
  INCOME_SOURCES,
  TRANSACTION_TYPES,
  type CardTheme,
  type ExpenseTier,
  type FileType,
  type IncomeSource,
  type TransactionType,
} from "@/lib/domain/enums";
import { formatRupiah } from "@/lib/format/rupiah";
import { checkUploadFile } from "@/lib/import/file-check";
import { amountTextToNumber, normalizeLabel } from "@/lib/import/normalize";
import {
  buildCsvTemplateBlob,
  buildXlsxTemplateBlob,
  parseSpreadsheetFile,
} from "@/lib/import/parser";
import { DATASET_MESSAGES } from "@/lib/messages";
import {
  MANUAL_FILE_NAME,
  createTransactionInputSchema,
} from "@/lib/schemas/dataset";
import { cn } from "@/lib/utils";
import { ConfirmReplaceDialog } from "@/app/_components/upload/confirm-replace-dialog";
import { api } from "@/trpc/react";

export type SheetRowState = {
  id: string;
  date: string;
  label: string;
  amount: string;
  type: TransactionType;
  expense_tier: ExpenseTier | "";
  income_source: IncomeSource | "";
};

type SheetsEditorProps = {
  today: string;
  directoryId?: string;
  initialName?: string;
  initialTheme?: CardTheme;
  initialOpeningBalance?: number;
  initialRows?: SheetRowState[];
  hasExistingBatch?: boolean;
};

function createEmptyRow(today: string): SheetRowState {
  return {
    id: crypto.randomUUID(),
    date: today,
    label: "",
    amount: "",
    type: "PENGELUARAN",
    expense_tier: "PRIMER",
    income_source: "",
  };
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SheetsEditor({
  today,
  directoryId,
  initialName = "",
  initialTheme = "daily",
  initialOpeningBalance = 0,
  initialRows,
  hasExistingBatch = false,
}: SheetsEditorProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"spreadsheet" | "upload">(
    "spreadsheet",
  );
  const [directoryName, setDirectoryName] = useState(initialName);
  const [cardTheme, setCardTheme] = useState<CardTheme>(initialTheme);
  const [openingBalance, setOpeningBalance] = useState(
    String(initialOpeningBalance),
  );
  const [rows, setRows] = useState<SheetRowState[]>(() =>
    initialRows && initialRows.length > 0
      ? initialRows
      : [createEmptyRow(today)],
  );
  const [sourceFileInfo, setSourceFileInfo] = useState<{
    fileName: string;
    fileType: FileType;
  }>({
    fileName: MANUAL_FILE_NAME,
    fileType: "MANUAL",
  });
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  // State Form Input Cepat
  const [quickDate, setQuickDate] = useState(today);
  const [quickLabel, setQuickLabel] = useState("");
  const [quickAmount, setQuickAmount] = useState("");
  const [quickType, setQuickType] = useState<TransactionType>("PENGELUARAN");
  const [quickTier, setQuickTier] = useState<ExpenseTier>("TERSIER");
  const [quickSource, setQuickSource] = useState<IncomeSource | "">("INTERNAL");

  const rowSchema = useMemo(
    () => createTransactionInputSchema({ today }),
    [today],
  );

  // Validasi real-time per sel/baris
  const rowValidations = useMemo(() => {
    return rows.map((r) => {
      const numAmount = amountTextToNumber(r.amount);
      const candidate = {
        date: r.date.trim(),
        label: normalizeLabel(r.label),
        amount: r.amount.trim() === "" ? Number.NaN : numAmount,
        type: r.type,
        expense_tier:
          r.type === "PENGELUARAN" ? r.expense_tier || null : null,
        income_source:
          r.type === "PEMASUKAN" ? r.income_source || null : null,
      };
      const parsed = rowSchema.safeParse(candidate);
      if (parsed.success) {
        return {
          valid: true as const,
          data: parsed.data,
          fields: new Set<string>(),
        };
      }
      const fields = new Set<string>();
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string") fields.add(key);
      }
      return { valid: false as const, data: null, fields };
    });
  }, [rows, rowSchema]);

  const invalidCount = rowValidations.filter((v) => !v.valid).length;

  // Ringkasan kalkulasi live untuk bilah bawah gelap
  const liveTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const v of rowValidations) {
      if (!v.valid) continue;
      if (v.data.type === "PEMASUKAN") income += v.data.amount;
      else expense += v.data.amount;
    }
    const openBal = Math.max(0, Math.floor(Number(openingBalance) || 0));
    return {
      income,
      expense,
      estimatedBalance: openBal + income - expense,
    };
  }, [rowValidations, openingBalance]);

  const saveMutation = api.dataset.save.useMutation({
    onSuccess: (res) => {
      toast.success(
        hasExistingBatch
          ? "Dataset berhasil diperbarui dan dianalisis."
          : "Dataset berhasil disimpan dan dianalisis.",
      );
      router.push(`/dashboard?dir=${encodeURIComponent(res.directoryId)}`);
      router.refresh();
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  function updateRow(id: string, patch: Partial<SheetRowState>) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...patch };
        if (patch.type === "PEMASUKAN") {
          next.expense_tier = "";
        } else if (patch.type === "PENGELUARAN") {
          next.income_source = "";
          if (!next.expense_tier) next.expense_tier = "PRIMER";
        }
        return next;
      }),
    );
  }

  function handleQuickAdd(e: FormEvent) {
    e.preventDefault();
    if (rows.length >= MAX_MANUAL_ROWS_UI) {
      toast.error(`Maksimal ${MAX_MANUAL_ROWS_UI} baris di editor ini.`);
      return;
    }
    const newRow: SheetRowState = {
      id: crypto.randomUUID(),
      date: quickDate,
      label: quickLabel,
      amount: quickAmount,
      type: quickType,
      expense_tier: quickType === "PENGELUARAN" ? quickTier : "",
      income_source: quickType === "PEMASUKAN" ? quickSource : "",
    };
    setRows((prev) => {
      // Ganti baris awal kosong jika masih 1 baris kosong
      if (
        prev.length === 1 &&
        prev[0]?.label.trim() === "" &&
        prev[0]?.amount.trim() === ""
      ) {
        return [newRow];
      }
      return [...prev, newRow];
    });
    setQuickLabel("");
    setQuickAmount("");
  }

  function addRow() {
    if (rows.length >= MAX_MANUAL_ROWS_UI) {
      toast.error(`Maksimal ${MAX_MANUAL_ROWS_UI} baris di editor ini.`);
      return;
    }
    setRows((prev) => [...prev, createEmptyRow(today)]);
  }

  function removeRow(id: string) {
    if (rows.length <= 1) {
      toast.error("Minimal harus ada 1 baris transaksi.");
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setUploadError(null);
    const errCode = checkUploadFile({ name: file.name, size: file.size });
    if (errCode) {
      setUploadError(DATASET_MESSAGES[errCode]);
      return;
    }
    const ext = file.name.split(".").pop()?.toUpperCase();
    const fileType: Exclude<FileType, "MANUAL"> =
      ext === "XLSX" ? "XLSX" : ext === "XLS" ? "XLS" : "CSV";
    try {
      const result = await parseSpreadsheetFile(file, fileType);
      if (!result.ok) {
        setUploadError(DATASET_MESSAGES["F-03"](result.missing));
        return;
      }
      const parsed = result.rows;
      if (parsed.length === 0) {
        setUploadError("Berkas tidak memiliki baris transaksi.");
        return;
      }
      const mapped: SheetRowState[] = parsed.map((raw) => {
        const typeStr = raw.type.toUpperCase();
        const type: TransactionType =
          typeStr === "PEMASUKAN" ? "PEMASUKAN" : "PENGELUARAN";
        const tierStr = (raw.expense_tier ?? "").toUpperCase();
        const srcStr = (raw.income_source ?? "").toUpperCase();
        return {
          id: crypto.randomUUID(),
          date: raw.date,
          label: raw.label,
          amount: raw.amount === "" ? "" : String(raw.amount),
          type,
          expense_tier:
            type === "PENGELUARAN" &&
            (EXPENSE_TIERS as readonly string[]).includes(tierStr)
              ? (tierStr as ExpenseTier)
              : "",
          income_source:
            type === "PEMASUKAN" &&
            (INCOME_SOURCES as readonly string[]).includes(srcStr)
              ? (srcStr as IncomeSource)
              : "",
        };
      });
      setRows(mapped);
      setSourceFileInfo({ fileName: file.name, fileType });
      setUploadedFileName(file.name);
      if (!directoryName.trim()) {
        setDirectoryName(file.name.replace(/\.[^.]+$/, ""));
      }
    } catch {
      setUploadError("Gagal membaca isi berkas. Pastikan format sesuai template.");
    }
  }

  function handleSave() {
    if (!directoryName.trim()) {
      toast.error("Nama dataset wajib diisi.");
      return;
    }
    const balNum = Number(openingBalance.trim() === "" ? "0" : openingBalance);
    if (!Number.isInteger(balNum) || balNum < 0) {
      toast.error("Saldo kas awal harus bilangan bulat 0 atau lebih.");
      return;
    }
    if (invalidCount > 0) {
      toast.error(
        `Masih ada ${invalidCount} baris tidak valid (ditandai merah). Perbaiki sebelum menyimpan.`,
      );
      setActiveTab("spreadsheet");
      return;
    }

    // K7: menimpa data yang sudah ada wajib dikonfirmasi lebih dahulu.
    if (hasExistingBatch) {
      setConfirmOpen(true);
      return;
    }
    submitSave(balNum);
  }

  function submitSave(balNum: number) {
    const validTransactions = rowValidations
      .map((v) => v.data)
      .filter((d): d is NonNullable<typeof d> => d !== null);

    saveMutation.mutate({
      directoryId,
      directoryName: directoryName.trim(),
      cardTheme,
      payload: {
        file_name: sourceFileInfo.fileName,
        file_type: sourceFileInfo.fileType,
        opening_balance: balNum,
        transactions: validTransactions,
      },
    });
  }

  const activePreset = CARD_THEME_PRESETS[cardTheme];

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      {/* Kolom Kiri: Tabs + Identitas + Input Cepat + Tabel + Bar Bawah */}
      <div className="flex min-w-0 flex-col gap-5">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "spreadsheet" | "upload")}
          className="gap-5"
        >
          <TabsList className="w-full justify-start">
            <TabsTrigger value="spreadsheet" className="flex-1 sm:flex-initial">
              Editor Spreadsheet &amp; Input Cepat
            </TabsTrigger>
            <TabsTrigger value="upload" className="flex-1 sm:flex-initial">
              Unggah Excel / CSV
            </TabsTrigger>
          </TabsList>

          {/* Identitas Dataset + Tema Kartu + Saldo Awal + Status Baris */}
          <section className="bg-card border-border grid gap-4 rounded-xl border p-5 sm:grid-cols-2 lg:grid-cols-[auto_1fr_170px_auto] lg:items-end">
            <div className="flex flex-col gap-1.5">
              <Label>Tema Kartu</Label>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      className={cn(
                        "justify-start gap-2 rounded-sm",
                        activePreset.bgClass,
                        activePreset.borderClass,
                      )}
                    />
                  }
                >
                  <CardThemeIcon theme={cardTheme} className="size-4" />
                  <span className="text-xs font-medium">
                    {activePreset.label.split("/")[0]?.trim()}
                  </span>
                  <PaletteIcon className="text-muted-foreground ml-1 size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-72 p-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    {CARD_THEMES.map((t) => {
                      const p = CARD_THEME_PRESETS[t];
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setCardTheme(t)}
                          className={cn(
                            "flex items-center gap-2 rounded-md border p-2 text-left text-xs transition",
                            p.bgClass,
                            cardTheme === t
                              ? "border-primary ring-primary/30 ring-2 font-semibold"
                              : p.borderClass,
                          )}
                        >
                          <CardThemeIcon theme={t} className="size-4 shrink-0" />
                          <span className="truncate">
                            {p.label.split("/")[0]?.trim()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dataset-name">Nama Dataset</Label>
              <Input
                id="dataset-name"
                value={directoryName}
                onChange={(e) => setDirectoryName(e.target.value)}
                maxLength={100}
                placeholder="Contoh: Keuangan November 2026"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="opening-balance">Saldo Kas Awal (S_0)</Label>
              <Input
                id="opening-balance"
                type="number"
                min={0}
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                placeholder="0"
              />
            </div>

            <div className="flex items-center">
              {invalidCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  <AlertCircleIcon className="size-4" />
                  {invalidCount} kesalahan
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                  <CheckCircle2Icon className="size-4" />
                  {rows.length} baris valid · 0 kesalahan
                </span>
              )}
            </div>
          </section>

          {/* TAB 1: SPREADSHEET INTERAKTIF + FORM INPUT CEPAT */}
          <TabsContent value="spreadsheet" className="flex flex-col gap-5">
            {/* Form Input Cepat */}
            <section className="bg-card border-border rounded-xl border p-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold">Form Input Cepat</h2>
                <p className="text-muted-foreground text-xs">
                  Tambah transaksi tanpa meninggalkan spreadsheet.
                </p>
              </div>
              <form
                onSubmit={handleQuickAdd}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
              >
                <div className="flex flex-col gap-1 lg:col-span-3">
                  <Label htmlFor="quick-date" className="text-xs">
                    Tanggal
                  </Label>
                  <Input
                    id="quick-date"
                    type="date"
                    value={quickDate}
                    max={today}
                    onChange={(e) => setQuickDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1 lg:col-span-6">
                  <Label htmlFor="quick-label" className="text-xs">
                    Nama Transaksi
                  </Label>
                  <Input
                    id="quick-label"
                    value={quickLabel}
                    maxLength={100}
                    onChange={(e) => setQuickLabel(e.target.value)}
                    placeholder="Contoh: Nongkrong kafe"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1 lg:col-span-3">
                  <Label htmlFor="quick-amount" className="text-xs">
                    Nominal IDR
                  </Label>
                  <Input
                    id="quick-amount"
                    type="number"
                    min={1}
                    value={quickAmount}
                    onChange={(e) => setQuickAmount(e.target.value)}
                    placeholder="45000"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1 lg:col-span-4">
                  <Label htmlFor="quick-type" className="text-xs">
                    Tipe
                  </Label>
                  <NativeSelect
                    id="quick-type"
                    value={quickType}
                    onChange={(e) =>
                      setQuickType(e.target.value as TransactionType)
                    }
                    className="h-9 text-xs"
                  >
                    {TRANSACTION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="flex flex-col gap-1 lg:col-span-5">
                  <Label htmlFor="quick-cat" className="text-xs">
                    Kategori / Jenis
                  </Label>
                  {quickType === "PENGELUARAN" ? (
                    <NativeSelect
                      id="quick-cat"
                      value={quickTier}
                      onChange={(e) =>
                        setQuickTier(e.target.value as ExpenseTier)
                      }
                      className="h-9 text-xs"
                    >
                      {EXPENSE_TIERS.map((tier) => (
                        <option key={tier} value={tier}>
                          {tier}
                        </option>
                      ))}
                    </NativeSelect>
                  ) : (
                    <NativeSelect
                      id="quick-cat"
                      value={quickSource}
                      onChange={(e) =>
                        setQuickSource(e.target.value as IncomeSource | "")
                      }
                      className="h-9 text-xs"
                    >
                      {INCOME_SOURCES.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </div>
                <Button
                  type="submit"
                  className="h-9 gap-1 rounded-sm bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700 lg:col-span-3"
                >
                  <PlusIcon className="size-3.5" />
                  Tambah
                </Button>
              </form>
            </section>

            {/* Tabel Transaksi */}
            <section className="bg-card border-border overflow-hidden rounded-xl border">
              <div className="border-border flex items-center justify-between border-b px-5 py-3.5">
                <h2 className="text-sm font-semibold">Transaksi</h2>
                <span className="text-muted-foreground text-xs">
                  Klik sel untuk mengedit
                </span>
              </div>
              <div className="max-h-[460px] overflow-auto">
                <table className="w-full min-w-[880px] border-collapse text-xs">
                  <thead className="bg-muted/95 sticky top-0 z-10 backdrop-blur-xs">
                    <tr className="border-border border-b text-left font-semibold">
                      <th className="w-10 px-3 py-2.5 text-center">#</th>
                      <th className="w-36 px-2 py-2.5">Tanggal</th>
                      <th className="min-w-[200px] px-2 py-2.5">Nama Transaksi</th>
                      <th className="w-32 px-2 py-2.5">Nominal</th>
                      <th className="w-44 px-2 py-2.5">Tipe</th>
                      <th className="w-48 px-2 py-2.5">Jenis / Sumber</th>
                      <th className="w-12 px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {rows.map((row, idx) => {
                      const val = rowValidations[idx];
                      const bad = val ? val.fields : new Set<string>();
                      return (
                        <tr
                          key={row.id}
                          className={cn(!val?.valid && "bg-red-50/40")}
                        >
                          <td className="text-muted-foreground px-3 py-2 text-center tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-2 py-1.5">
                            <Input
                              type="date"
                              value={row.date}
                              max={today}
                              onChange={(e) =>
                                updateRow(row.id, { date: e.target.value })
                              }
                              className={cn(
                                "h-8 text-xs",
                                bad.has("date") &&
                                  "border-red-500 ring-1 ring-red-400",
                              )}
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <Input
                              value={row.label}
                              maxLength={100}
                              placeholder="Contoh: Makan siang / Uang saku"
                              onChange={(e) =>
                                updateRow(row.id, { label: e.target.value })
                              }
                              className={cn(
                                "h-8 text-xs",
                                bad.has("label") &&
                                  "border-red-500 ring-1 ring-red-400",
                              )}
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <Input
                              type="number"
                              min={1}
                              value={row.amount}
                              placeholder="25000"
                              onChange={(e) =>
                                updateRow(row.id, { amount: e.target.value })
                              }
                              className={cn(
                                "h-8 text-xs tabular-nums",
                                bad.has("amount") &&
                                  "border-red-500 ring-1 ring-red-400",
                              )}
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <NativeSelect
                              value={row.type}
                              onChange={(e) =>
                                updateRow(row.id, {
                                  type: e.target.value as TransactionType,
                                })
                              }
                              className="h-8 text-xs"
                            >
                              {TRANSACTION_TYPES.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </NativeSelect>
                          </td>
                          <td className="px-2 py-1.5">
                            {row.type === "PENGELUARAN" ? (
                              <NativeSelect
                                value={row.expense_tier}
                                onChange={(e) =>
                                  updateRow(row.id, {
                                    expense_tier: e.target.value as ExpenseTier,
                                  })
                                }
                                className={cn(
                                  "h-8 text-xs",
                                  bad.has("expense_tier") &&
                                    "border-red-500 ring-1 ring-red-400",
                                )}
                              >
                                <option value="">Pilih kategori...</option>
                                {EXPENSE_TIERS.map((tier) => (
                                  <option key={tier} value={tier}>
                                    {tier}
                                  </option>
                                ))}
                              </NativeSelect>
                            ) : (
                              <NativeSelect
                                value={row.income_source}
                                onChange={(e) =>
                                  updateRow(row.id, {
                                    income_source: e.target
                                      .value as IncomeSource | "",
                                  })
                                }
                                className="h-8 text-xs"
                              >
                                <option value="">Opsional (Internal)</option>
                                {INCOME_SOURCES.map((src) => (
                                  <option key={src} value={src}>
                                    {src}
                                  </option>
                                ))}
                              </NativeSelect>
                            )}
                          </td>
                          <td className="px-2 py-1.5 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Hapus baris"
                              onClick={() => removeRow(row.id)}
                              className="text-muted-foreground hover:text-destructive size-7"
                            >
                              <Trash2Icon className="size-3.5" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="border-border bg-muted/30 flex items-center justify-between border-t px-4 py-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addRow}
                  className="gap-1.5 rounded-sm text-xs"
                >
                  <PlusIcon className="size-3.5" />
                  Tambah Baris Kosong
                </Button>
                <span className="text-muted-foreground text-xs">
                  {rows.length} baris transaksi
                </span>
              </div>
            </section>
          </TabsContent>

          {/* TAB 2: UNGGAH BERKAS */}
          <TabsContent value="upload">
            <section className="bg-card border-border flex flex-col gap-4 rounded-xl border p-6">
              <label className="border-border hover:border-primary/50 bg-muted/30 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition">
                <UploadIcon className="text-muted-foreground size-8" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">
                    Klik untuk memilih berkas .xlsx, .xls, atau .csv
                  </p>
                  <p className="text-muted-foreground text-xs">
                    Maksimal 5 MB dan 5.000 baris transaksi.
                  </p>
                </div>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files?.[0])}
                />
              </label>

              {uploadError ? (
                <div className="rounded-lg bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {uploadError}
                </div>
              ) : null}

              {uploadedFileName ? (
                <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-3 rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <FileSpreadsheetIcon className="size-5 text-emerald-700" />
                    <div>
                      <p className="text-sm font-semibold">
                        {uploadedFileName}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {rows.length} baris terbaca ·{" "}
                        {invalidCount === 0
                          ? "Seluruh baris valid"
                          : `${invalidCount} baris perlu diperbaiki`}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab("spreadsheet")}
                    className="gap-1.5 text-xs"
                  >
                    Buka di Spreadsheet
                    <ArrowRightIcon className="size-3.5" />
                  </Button>
                </div>
              ) : null}
            </section>
          </TabsContent>
        </Tabs>

        {/* Bilah Ringkasan Gelap Bawah (Sticky) + CTA Simpan */}
        <section className="bg-primary text-primary-foreground sticky bottom-20 z-20 flex flex-col items-stretch justify-between gap-4 rounded-xl px-5 py-4 shadow-lg sm:flex-row sm:items-center sm:px-6 md:bottom-4">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-panel-muted-foreground text-[11px]">
                Pemasukan
              </p>
              <p className="text-sm font-bold tabular-nums">
                {formatRupiah(liveTotals.income)}
              </p>
            </div>
            <div>
              <p className="text-panel-muted-foreground text-[11px]">
                Pengeluaran
              </p>
              <p className="text-sm font-bold tabular-nums">
                {formatRupiah(liveTotals.expense)}
              </p>
            </div>
            <div>
              <p className="text-panel-muted-foreground text-[11px]">
                Estimasi Saldo
              </p>
              <p className="text-sm font-bold tabular-nums">
                {formatRupiah(liveTotals.estimatedBalance)}
              </p>
            </div>
          </div>

          <Button
            type="button"
            disabled={saveMutation.isPending}
            onClick={handleSave}
            className="gap-2 rounded-sm bg-emerald-500 text-xs font-semibold text-white hover:bg-emerald-600"
          >
            <SaveIcon className="size-3.5" />
            {saveMutation.isPending
              ? "Menyimpan..."
              : "Simpan & Analisis ke Dashboard"}
          </Button>
          <ConfirmReplaceDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            onConfirm={() => {
              setConfirmOpen(false);
              submitSave(
                Number(openingBalance.trim() === "" ? "0" : openingBalance),
              );
            }}
          />
        </section>
      </div>

      {/* Panel Samping Kanan (Ringkas) */}
      <aside className="flex flex-col gap-4">
        <section className="bg-card border-border flex flex-col gap-3 rounded-xl border p-5">
          <h2 className="text-sm font-semibold">Parameter Kesehatan</h2>
          <ul className="space-y-2 text-xs">
            <li className="flex items-center justify-between gap-2">
              <span className="font-medium text-emerald-700">● HEALTHY</span>
              <span className="text-muted-foreground">
                Surplus paling sedikit {HEALTHY_RATIO_PERCENT}%
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="font-medium text-amber-600">● CAUTION</span>
              <span className="text-muted-foreground">
                Surplus 0% sampai di bawah {HEALTHY_RATIO_PERCENT}%
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="font-medium text-red-600">● CRITICAL</span>
              <span className="text-muted-foreground">Defisit</span>
            </li>
          </ul>
          <Link
            href="/about#parameter"
            className="text-brand-accent-strong inline-flex items-center gap-1 text-xs font-semibold hover:underline"
          >
            Lihat detail parameter di About
            <ArrowRightIcon className="size-3" />
          </Link>
        </section>

        <section className="bg-card border-border flex flex-col gap-3 rounded-xl border p-5">
          <h2 className="text-sm font-semibold">Template transaksi</h2>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                downloadBlob(
                  buildXlsxTemplateBlob(),
                  "template-zenith.xlsx",
                )
              }
              className="justify-center gap-2 text-xs"
            >
              <DownloadIcon className="size-3.5" />
              Unduh Template Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                downloadBlob(buildCsvTemplateBlob(), "template-zenith.csv")
              }
              className="justify-center gap-2 text-xs"
            >
              <DownloadIcon className="size-3.5" />
              Unduh Template CSV
            </Button>
          </div>
          <p className="text-muted-foreground text-[11px]">
            Kolom Nama Transaksi &amp; Nominal diketik manual.
          </p>
        </section>
      </aside>
    </div>
  );
}
