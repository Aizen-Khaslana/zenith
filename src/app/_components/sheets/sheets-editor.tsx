"use client";

import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  DownloadIcon,
  FileSpreadsheetIcon,
  PaletteIcon,
  PencilLineIcon,
  PlusIcon,
  SaveIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import { toast } from "sonner";

import { CardThemeIcon } from "@/components/card-theme-icon";
import { NominalInput } from "@/components/form/nominal-input";
import { SelectMenu } from "@/components/select-menu";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MAX_AMOUNT,
  MAX_FILE_BYTES,
  MAX_MANUAL_ROWS_UI,
  MAX_OPENING_BALANCE,
  MAX_ROWS,
} from "@/lib/config/constants";
import { BYTES_PER_MEGABYTE } from "@/lib/config/display";
import { CARD_THEME_PRESETS } from "@/lib/domain/card-themes";
import {
  CARD_THEMES,
  EXPENSE_TIERS,
  INCOME_SOURCES,
  TRANSACTION_TYPES,
  type CardTheme,
  type ExpenseTier,
  type FileType,
  type HealthStatus,
  type IncomeSource,
  type TransactionType,
} from "@/lib/domain/enums";
import { formatCompactDate } from "@/lib/format/date";
import {
  EXPENSE_TIER_LABELS,
  INCOME_SOURCE_LABELS,
  TRANSACTION_TYPE_LABELS,
  healthStatusBadgeLabel,
} from "@/lib/format/labels";
import { formatDecimal } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/rupiah";
import { checkUploadFile } from "@/lib/import/file-check";
import { amountTextToNumber, normalizeLabel } from "@/lib/import/normalize";
import {
  buildCsvTemplateBlob,
  buildXlsxTemplateBlob,
  parseSpreadsheetFile,
} from "@/lib/import/parser";
import { DATASET_MESSAGES, type RowIssueCode } from "@/lib/messages";
import {
  MANUAL_FILE_NAME,
  createTransactionInputSchema,
  getIssueCode,
} from "@/lib/schemas/dataset";
import { cn } from "@/lib/utils";
import { ConfirmReplaceDialog } from "@/app/_components/upload/confirm-replace-dialog";
import { api } from "@/trpc/react";

import {
  amountTextToInputValue,
  cellId,
  countFilledRows,
  editorSnapshot,
  firstInvalidCell,
  HEALTH_PARAMETER_ORDER,
  HEALTH_PARAMETER_TEXT,
  inputValueToAmountText,
  isBlankRow,
  isFieldErrorVisible,
  overLimitMessage,
  rowIssueMessages,
  rowsBadge,
  toRowIssueCode,
  touchKey,
  uploadReplaceNote,
  visibleErrors,
  wholeRowKey,
} from "./sheets-notes";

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

const SAVE_LABEL = "Simpan dan analisis";
const NAME_REQUIRED_MESSAGE = "Nama direktori wajib diisi.";
const NAME_KEY = "directory-name";
const BALANCE_KEY = "opening-balance";

const HEALTH_LABEL_CLASS: Record<HealthStatus, string> = {
  HEALTHY: "text-status-sehat",
  CAUTION: "text-status-rawan",
  CRITICAL: "text-status-kritis",
};
const MAX_FILE_MB = MAX_FILE_BYTES / BYTES_PER_MEGABYTE;

// KD-24: sel tabel tampil sebagai teks; garis muncul saat diarahkan atau
// difokus, dan tetap merah lewat aria-invalid bila isinya salah.
// KD-17: tinggi 44px di ponsel.
const CELL_CONTROL =
  "h-11 border-transparent bg-transparent text-sm shadow-none hover:border-input md:h-9";

const TYPE_OPTIONS = TRANSACTION_TYPES.map((t) => ({
  value: t,
  label: TRANSACTION_TYPE_LABELS[t],
}));
const TIER_OPTIONS = EXPENSE_TIERS.map((tier) => ({
  value: tier,
  label: EXPENSE_TIER_LABELS[tier],
}));
const SOURCE_OPTIONS = INCOME_SOURCES.map((src) => ({
  value: src,
  label: INCOME_SOURCE_LABELS[src],
}));
const SOURCE_OPTIONS_WITH_EMPTY: { value: IncomeSource | ""; label: string }[] =
  [{ value: "", label: "Opsional (Internal)" }, ...SOURCE_OPTIONS];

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

/** Keterangan tanggal Indonesia di samping input bawaan browser (KD-22). */
function DateCaption({ value, id }: { value: string; id?: string }) {
  const text = formatCompactDate(value);
  if (!text) return null;
  return (
    <span
      id={id}
      className="text-muted-foreground text-sm whitespace-nowrap tabular-nums"
    >
      {text}
    </span>
  );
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
  const [openingBalance, setOpeningBalance] = useState<number | null>(
    initialOpeningBalance,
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
  const [dragging, setDragging] = useState(false);
  // K32: sidik keadaan awal untuk peringatan keluar halaman. Diambil dari
  // nilai awal yang sama dengan state di atas.
  const [baseline] = useState(() =>
    editorSnapshot({
      name: initialName,
      theme: initialTheme,
      openingBalance: initialOpeningBalance,
      rows:
        initialRows && initialRows.length > 0
          ? initialRows
          : [createEmptyRow(today)],
    }),
  );
  const [saved, setSaved] = useState(false);
  // B1.5: galat tampil setelah sel ditinggalkan, setelah simpan ditekan, atau
  // untuk baris dari database dan berkas unggahan yang langsung dianggap
  // tersentuh. Baris kosong baru tetap netral sampai disentuh.
  const [touched, setTouched] = useState<ReadonlySet<string>>(
    () => new Set((initialRows ?? []).map((r) => wholeRowKey(r.id))),
  );
  const [focusRequest, setFocusRequest] = useState<{
    id: string;
    seq: number;
  } | null>(null);

  // State Form Input Cepat
  const [quickDate, setQuickDate] = useState(today);
  const [quickLabel, setQuickLabel] = useState("");
  const [quickAmount, setQuickAmount] = useState<number | null>(null);
  const [quickType, setQuickType] = useState<TransactionType>("PENGELUARAN");
  const [quickTier, setQuickTier] = useState<ExpenseTier>("TERSIER");
  const [quickSource, setQuickSource] = useState<IncomeSource>("INTERNAL");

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
        expense_tier: r.type === "PENGELUARAN" ? r.expense_tier || null : null,
        income_source: r.type === "PEMASUKAN" ? r.income_source || null : null,
      };
      const parsed = rowSchema.safeParse(candidate);
      if (parsed.success) {
        return {
          valid: true as const,
          data: parsed.data,
          fields: new Set<string>(),
          codes: [] as RowIssueCode[],
        };
      }
      const fields = new Set<string>();
      const codes: RowIssueCode[] = [];
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string") fields.add(key);
        const code = toRowIssueCode(getIssueCode(issue));
        if (code) codes.push(code);
      }
      return { valid: false as const, data: null, fields, codes };
    });
  }, [rows, rowSchema]);

  const invalidCount = rowValidations.filter((v) => !v.valid).length;
  const rowErrors = useMemo(
    () =>
      rows.map((r, i) => ({
        id: r.id,
        fields: rowValidations[i]?.fields ?? new Set<string>(),
      })),
    [rows, rowValidations],
  );
  const visible = useMemo(
    // Simpan dicatat lewat touched (semua kolom yang ada saat itu), bukan
    // bendera tetap, agar baris kosong yang ditambah sesudahnya tetap netral.
    () => visibleErrors(rowErrors, touched, false),
    [rowErrors, touched],
  );
  const badge = rowsBadge(rows.length, invalidCount, visible.size);
  const balanceMessage = overLimitMessage(
    openingBalance,
    MAX_OPENING_BALANCE,
    "Saldo awal",
  );
  const nameMissing = directoryName.trim() === "";
  const nameErrorVisible = isFieldErrorVisible(
    NAME_KEY,
    nameMissing,
    touched,
    false,
  );
  const balanceErrorVisible = isFieldErrorVisible(
    BALANCE_KEY,
    balanceMessage !== null,
    touched,
    false,
  );
  const quickAmountMessage = overLimitMessage(
    quickAmount,
    MAX_AMOUNT,
    "Nominal",
  );

  // Ringkasan kalkulasi live untuk bilah bawah gelap
  const liveTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const v of rowValidations) {
      if (!v.valid) continue;
      if (v.data.type === "PEMASUKAN") income += v.data.amount;
      else expense += v.data.amount;
    }
    return {
      income,
      expense,
      estimatedBalance: (openingBalance ?? 0) + income - expense,
    };
  }, [rowValidations, openingBalance]);

  const hasUnsavedChanges = useMemo(
    () =>
      editorSnapshot({
        name: directoryName,
        theme: cardTheme,
        openingBalance,
        rows,
      }) !== baseline,
    [directoryName, cardTheme, openingBalance, rows, baseline],
  );

  // K32: peringatan bawaan browser saat menutup tab, memuat ulang, atau
  // pindah ke alamat luar, hanya bila ada perubahan belum tersimpan. Klik
  // tautan di dalam aplikasi tidak tercegat: App Router Next.js 15 belum
  // punya API resmi untuk menahan navigasi klien.
  useEffect(() => {
    if (!hasUnsavedChanges || saved) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedChanges, saved]);

  function markTouched(...keys: string[]) {
    setTouched((prev) => {
      if (keys.every((k) => prev.has(k))) return prev;
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      return next;
    });
  }

  // Fokus dan gulir ke kolom bergalat pertama setelah render, karena panel
  // tab tabel bisa baru dipasang setelah setActiveTab.
  useEffect(() => {
    if (!focusRequest) return;
    const el = document.getElementById(focusRequest.id);
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusRequest]);

  function requestFocus(id: string) {
    setFocusRequest((prev) => ({ id, seq: (prev?.seq ?? 0) + 1 }));
  }

  const saveMutation = api.dataset.save.useMutation({
    onSuccess: (res) => {
      setSaved(true);
      toast.success(
        hasExistingBatch
          ? "Data transaksi berhasil diperbarui dan dianalisis."
          : "Data transaksi berhasil disimpan dan dianalisis.",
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
    if (quickAmountMessage) return;
    if (rows.length >= MAX_MANUAL_ROWS_UI) {
      toast.error(`Maksimal ${MAX_MANUAL_ROWS_UI} baris di editor ini.`);
      return;
    }
    const newRow: SheetRowState = {
      id: crypto.randomUUID(),
      date: quickDate,
      label: quickLabel,
      amount: inputValueToAmountText(quickAmount),
      type: quickType,
      expense_tier: quickType === "PENGELUARAN" ? quickTier : "",
      income_source: quickType === "PEMASUKAN" ? quickSource : "",
    };
    // Baris berisi dari input cepat langsung dianggap tersentuh; baris
    // kosong tetap netral sampai disentuh.
    if (!isBlankRow(newRow)) markTouched(wholeRowKey(newRow.id));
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
    setQuickAmount(null);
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
      markTouched(...mapped.map((r) => wholeRowKey(r.id)));
      setSourceFileInfo({ fileName: file.name, fileType });
      setUploadedFileName(file.name);
      if (!directoryName.trim()) {
        setDirectoryName(file.name.replace(/\.[^.]+$/, ""));
      }
    } catch {
      setUploadError(
        "Gagal membaca isi berkas. Pastikan format sesuai template.",
      );
    }
  }

  // KD-27: area unggah bergaris putus-putus kini benar-benar menerima berkas
  // yang diseret dan dilepas.
  function handleDragOver(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setDragging(true);
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    void handleFileSelect(e.dataTransfer.files[0]);
  }

  function handleSave() {
    // Simpan menandai semua kolom tersentuh: seluruh galat tampil, fokus ke
    // galat pertama, dan server tidak dipanggil selama masih ada galat.
    markTouched(NAME_KEY, BALANCE_KEY, ...rows.map((r) => wholeRowKey(r.id)));
    if (nameMissing) {
      toast.error(NAME_REQUIRED_MESSAGE);
      requestFocus(NAME_KEY);
      return;
    }
    if (balanceMessage) {
      toast.error(balanceMessage);
      requestFocus(BALANCE_KEY);
      return;
    }
    if (invalidCount > 0) {
      toast.error(
        `Masih ada ${invalidCount} baris tidak valid (ditandai merah). Perbaiki sebelum menyimpan.`,
      );
      setActiveTab("spreadsheet");
      const first = firstInvalidCell(rowErrors);
      if (first) requestFocus(cellId(first.rowId, first.field));
      return;
    }

    // K7: menimpa data yang sudah ada wajib dikonfirmasi lebih dahulu.
    if (hasExistingBatch) {
      setConfirmOpen(true);
      return;
    }
    submitSave();
  }

  function submitSave() {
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
        opening_balance: openingBalance ?? 0,
        transactions: validTransactions,
      },
    });
  }

  const activePreset = CARD_THEME_PRESETS[cardTheme];
  const filledRows = countFilledRows(rows);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      {/* Kolom Kiri: Tabs + Identitas + Input Cepat + Tabel + Bar Bawah */}
      <div className="flex min-w-0 flex-col gap-5">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "spreadsheet" | "upload")}
          className="gap-5"
        >
          <TabsList className="h-auto w-full justify-start">
            <TabsTrigger
              value="spreadsheet"
              className="min-h-11 flex-1 sm:min-h-9 sm:flex-initial sm:px-3"
            >
              Tabel transaksi
            </TabsTrigger>
            <TabsTrigger
              value="upload"
              className="min-h-11 flex-1 sm:min-h-9 sm:flex-initial sm:px-3"
            >
              Unggah berkas
            </TabsTrigger>
          </TabsList>

          {/* Identitas direktori, tema kartu, saldo awal, dan status baris */}
          <section className="bg-card border-border grid grid-cols-1 gap-4 rounded-xl border p-5 sm:grid-cols-2 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,13rem)_auto] lg:items-start">
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="card-theme">Tema kartu</Label>
              {/* K17, pengecualian: pilihan tema berupa kisi contoh warna dan
                  ikon, bukan daftar teks. Tetap memakai menu radio bersama agar
                  panah, Enter, dan Escape bekerja. */}
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      id="card-theme"
                      type="button"
                      variant="outline"
                      className={cn(
                        "h-11 justify-start gap-2 rounded-sm md:h-10",
                        activePreset.bgClass,
                        activePreset.borderClass,
                      )}
                    />
                  }
                >
                  <CardThemeIcon theme={cardTheme} className="size-4" />
                  <span className="text-sm font-medium">
                    {activePreset.label.split("/")[0]?.trim()}
                  </span>
                  <PaletteIcon
                    aria-hidden="true"
                    className="text-muted-foreground ml-1 size-4"
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-72 p-2">
                  <DropdownMenuRadioGroup
                    value={cardTheme}
                    onValueChange={(v) => setCardTheme(v as CardTheme)}
                    className="grid grid-cols-2 gap-1.5"
                  >
                    {CARD_THEMES.map((t) => {
                      const p = CARD_THEME_PRESETS[t];
                      return (
                        <DropdownMenuRadioItem
                          key={t}
                          value={t}
                          className={cn(
                            "data-checked:border-primary min-h-11 cursor-pointer gap-2 border p-2 pr-7 text-sm data-checked:font-semibold",
                            p.bgClass,
                            p.borderClass,
                          )}
                        >
                          <CardThemeIcon
                            theme={t}
                            className="size-4 shrink-0"
                          />
                          <span className="truncate">
                            {p.label.split("/")[0]?.trim()}
                          </span>
                        </DropdownMenuRadioItem>
                      );
                    })}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="directory-name">Nama direktori</Label>
              <Input
                id={NAME_KEY}
                value={directoryName}
                onChange={(e) => setDirectoryName(e.target.value)}
                onBlur={() => markTouched(NAME_KEY)}
                maxLength={100}
                placeholder="Contoh: Keuangan November 2026"
                aria-invalid={nameErrorVisible ? true : undefined}
                aria-describedby={
                  nameErrorVisible ? "directory-name-error" : undefined
                }
                className="h-11 md:h-10"
              />
              {nameErrorVisible ? (
                <p
                  id="directory-name-error"
                  role="alert"
                  className="text-status-kritis text-sm"
                >
                  {NAME_REQUIRED_MESSAGE}
                </p>
              ) : null}
            </div>

            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="opening-balance">Saldo awal (Rp)</Label>
              <NominalInput
                id={BALANCE_KEY}
                value={openingBalance}
                onValueChange={setOpeningBalance}
                onBlur={() => markTouched(BALANCE_KEY)}
                placeholder="0"
                aria-invalid={balanceErrorVisible ? true : undefined}
                aria-describedby={
                  balanceErrorVisible ? "opening-balance-error" : undefined
                }
                className="h-11 md:h-10"
              />
              {balanceErrorVisible ? (
                <p
                  id="opening-balance-error"
                  role="alert"
                  className="text-status-kritis text-sm"
                >
                  {balanceMessage}
                </p>
              ) : null}
            </div>

            <div
              className="flex min-w-0 items-center sm:col-span-2 lg:col-span-1 lg:self-end"
              aria-live="polite"
            >
              {badge.kind === "error" ? (
                <span className="bg-status-kritis-soft text-status-kritis inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold">
                  <AlertCircleIcon aria-hidden="true" className="size-4" />
                  {badge.count} baris perlu diperbaiki
                </span>
              ) : badge.kind === "neutral" ? (
                <span className="bg-muted text-muted-foreground inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold">
                  <PencilLineIcon aria-hidden="true" className="size-4" />
                  Lengkapi tabel transaksi
                </span>
              ) : (
                <span className="bg-status-sehat-soft text-status-sehat inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold">
                  <CheckCircle2Icon aria-hidden="true" className="size-4" />
                  {badge.count} baris, semua valid
                </span>
              )}
            </div>
          </section>

          {/* TAB 1: TABEL TRANSAKSI + FORM INPUT CEPAT */}
          <TabsContent value="spreadsheet" className="flex flex-col gap-5">
            {/* Form Input Cepat */}
            <section className="bg-card border-border rounded-xl border p-5">
              <div className="mb-4">
                <h2 className="text-base font-semibold">Input cepat</h2>
                <p className="text-muted-foreground text-sm">
                  Tambah satu transaksi ke tabel di bawah.
                </p>
              </div>
              <form
                onSubmit={handleQuickAdd}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-start"
              >
                <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <Label htmlFor="quick-date">Tanggal</Label>
                    <DateCaption value={quickDate} id="quick-date-caption" />
                  </div>
                  <Input
                    id="quick-date"
                    type="date"
                    value={quickDate}
                    max={today}
                    onChange={(e) => setQuickDate(e.target.value)}
                    aria-describedby="quick-date-caption"
                    className="h-11 md:h-10"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-6">
                  <Label htmlFor="quick-label">Nama transaksi</Label>
                  <Input
                    id="quick-label"
                    value={quickLabel}
                    maxLength={100}
                    onChange={(e) => setQuickLabel(e.target.value)}
                    placeholder="Contoh: Nongkrong kafe"
                    className="h-11 md:h-10"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
                  <Label htmlFor="quick-amount">Nominal (Rp)</Label>
                  <NominalInput
                    id="quick-amount"
                    value={quickAmount}
                    onValueChange={setQuickAmount}
                    placeholder="45.000"
                    aria-invalid={quickAmountMessage ? true : undefined}
                    aria-describedby={
                      quickAmountMessage ? "quick-amount-error" : undefined
                    }
                    className="h-11 md:h-10"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-4">
                  <Label htmlFor="quick-type">Tipe</Label>
                  <SelectMenu<TransactionType>
                    id="quick-type"
                    value={quickType}
                    onValueChange={setQuickType}
                    options={TYPE_OPTIONS}
                    className="h-11 md:h-10"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-5">
                  <Label htmlFor="quick-cat">
                    {quickType === "PENGELUARAN"
                      ? "Jenis pengeluaran"
                      : "Sumber pemasukan"}
                  </Label>
                  {quickType === "PENGELUARAN" ? (
                    <SelectMenu<ExpenseTier>
                      id="quick-cat"
                      value={quickTier}
                      onValueChange={setQuickTier}
                      options={TIER_OPTIONS}
                      className="h-11 md:h-10"
                    />
                  ) : (
                    <SelectMenu<IncomeSource>
                      id="quick-cat"
                      value={quickSource}
                      onValueChange={setQuickSource}
                      options={SOURCE_OPTIONS}
                      className="h-11 md:h-10"
                    />
                  )}
                </div>
                <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
                  {/* Pengganti tinggi label agar tombol sejajar kotak di lg. */}
                  <span
                    aria-hidden="true"
                    className="hidden text-sm leading-none select-none lg:block"
                  >
                    &nbsp;
                  </span>
                  <Button
                    type="submit"
                    disabled={quickAmountMessage !== null}
                    className="h-11 gap-1.5 md:h-10"
                  >
                    <PlusIcon aria-hidden="true" className="size-4" />
                    Tambah ke tabel
                  </Button>
                </div>
                {quickAmountMessage ? (
                  <p
                    id="quick-amount-error"
                    role="alert"
                    className="text-status-kritis text-sm sm:col-span-2 lg:col-span-12"
                  >
                    {quickAmountMessage} Tombol Tambah aktif lagi setelah
                    nominal diperbaiki.
                  </p>
                ) : null}
              </form>
            </section>

            {/* Tabel Transaksi */}
            <section className="bg-card border-border overflow-hidden rounded-xl border">
              <div className="border-border flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5">
                <h2 className="text-base font-semibold">Transaksi</h2>
                <span className="text-muted-foreground text-sm">
                  Klik sel untuk mengedit. Tabel bergulir ke samping di layar
                  kecil.
                </span>
              </div>
              {/* KD-30 ditunda (K26): tabel tetap bergulir di dalam kotaknya. */}
              <div
                className="max-h-[460px] overflow-auto"
                role="region"
                aria-label="Tabel transaksi"
                tabIndex={0}
              >
                <table className="w-full min-w-[1000px] border-collapse text-sm">
                  <thead className="bg-muted/95 sticky top-0 z-10 backdrop-blur-xs">
                    <tr className="border-border border-b text-left font-semibold">
                      <th scope="col" className="w-12 px-3 py-2.5 text-center">
                        #
                      </th>
                      <th scope="col" className="w-60 px-2 py-2.5">
                        Tanggal
                      </th>
                      <th scope="col" className="min-w-[200px] px-2 py-2.5">
                        Nama transaksi
                      </th>
                      <th scope="col" className="w-40 px-2 py-2.5">
                        Nominal (Rp)
                      </th>
                      <th scope="col" className="w-40 px-2 py-2.5">
                        Tipe
                      </th>
                      <th scope="col" className="w-48 px-2 py-2.5">
                        Jenis atau sumber
                      </th>
                      <th scope="col" className="w-14 px-2 py-2.5">
                        <span className="sr-only">Aksi</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {rows.map((row, idx) => {
                      const val = rowValidations[idx];
                      // Hanya galat yang sudah boleh terlihat (B1.5).
                      const bad = visible.get(row.id) ?? new Set<string>();
                      const n = idx + 1;
                      const messages =
                        val && bad.size > 0
                          ? rowIssueMessages(row, n, val.codes)
                          : [];
                      const errorId =
                        messages.length > 0
                          ? `row-${row.id}-errors`
                          : undefined;
                      const invalid = (field: string) =>
                        bad.has(field) ? true : undefined;
                      return [
                        <tr
                          key={row.id}
                          className={cn(
                            bad.size > 0 && "bg-status-kritis-soft/40",
                          )}
                        >
                          <td className="text-muted-foreground px-3 py-2 text-center tabular-nums">
                            {n}
                          </td>
                          <td className="px-2 py-1.5">
                            <div className="flex items-center gap-2">
                              <Input
                                id={cellId(row.id, "date")}
                                type="date"
                                value={row.date}
                                max={today}
                                aria-label={`Tanggal baris ${n}`}
                                aria-invalid={invalid("date")}
                                aria-describedby={errorId}
                                onChange={(e) =>
                                  updateRow(row.id, { date: e.target.value })
                                }
                                onBlur={() =>
                                  markTouched(touchKey(row.id, "date"))
                                }
                                className={cn(CELL_CONTROL, "w-36 shrink-0")}
                              />
                              <DateCaption value={row.date} />
                            </div>
                          </td>
                          <td className="px-2 py-1.5">
                            <Input
                              id={cellId(row.id, "label")}
                              value={row.label}
                              maxLength={100}
                              placeholder="Contoh: Makan siang"
                              aria-label={`Nama transaksi baris ${n}`}
                              aria-invalid={invalid("label")}
                              aria-describedby={errorId}
                              onChange={(e) =>
                                updateRow(row.id, { label: e.target.value })
                              }
                              onBlur={() =>
                                markTouched(touchKey(row.id, "label"))
                              }
                              className={CELL_CONTROL}
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <NominalInput
                              id={cellId(row.id, "amount")}
                              value={amountTextToInputValue(row.amount)}
                              onValueChange={(v) =>
                                updateRow(row.id, {
                                  amount: inputValueToAmountText(v),
                                })
                              }
                              onBlur={() =>
                                markTouched(touchKey(row.id, "amount"))
                              }
                              placeholder="25.000"
                              aria-label={`Nominal baris ${n}`}
                              aria-invalid={invalid("amount")}
                              aria-describedby={errorId}
                              className={cn(CELL_CONTROL, "text-right")}
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <SelectMenu<TransactionType>
                              value={row.type}
                              id={cellId(row.id, "type")}
                              onValueChange={(v) => {
                                markTouched(touchKey(row.id, "type"));
                                updateRow(row.id, { type: v });
                              }}
                              options={TYPE_OPTIONS}
                              aria-label={`Tipe baris ${n}`}
                              invalid={bad.has("type")}
                              className={CELL_CONTROL}
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            {row.type === "PENGELUARAN" ? (
                              <SelectMenu<ExpenseTier | "">
                                value={row.expense_tier}
                                id={cellId(row.id, "expense_tier")}
                                onValueChange={(v) => {
                                  markTouched(touchKey(row.id, "expense_tier"));
                                  updateRow(row.id, { expense_tier: v });
                                }}
                                options={TIER_OPTIONS}
                                aria-label={`Jenis pengeluaran baris ${n}`}
                                invalid={bad.has("expense_tier")}
                                className={CELL_CONTROL}
                              />
                            ) : (
                              <SelectMenu<IncomeSource | "">
                                value={row.income_source}
                                id={cellId(row.id, "income_source")}
                                onValueChange={(v) => {
                                  markTouched(
                                    touchKey(row.id, "income_source"),
                                  );
                                  updateRow(row.id, { income_source: v });
                                }}
                                options={SOURCE_OPTIONS_WITH_EMPTY}
                                aria-label={`Sumber pemasukan baris ${n}`}
                                invalid={bad.has("income_source")}
                                className={CELL_CONTROL}
                              />
                            )}
                          </td>
                          <td className="px-2 py-1.5 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Hapus baris ${n}`}
                              onClick={() => removeRow(row.id)}
                              className="text-muted-foreground hover:text-destructive size-11 md:size-9"
                            >
                              <Trash2Icon
                                aria-hidden="true"
                                className="size-4"
                              />
                            </Button>
                          </td>
                        </tr>,
                        messages.length > 0 ? (
                          <tr
                            key={`${row.id}-errors`}
                            className="bg-status-kritis-soft/40"
                          >
                            <td />
                            <td colSpan={6} className="px-2 pb-2">
                              <ul
                                id={errorId}
                                className="text-status-kritis flex flex-col gap-0.5 text-sm"
                              >
                                {messages.map((m) => (
                                  <li key={m}>{m}</li>
                                ))}
                              </ul>
                            </td>
                          </tr>
                        ) : null,
                      ];
                    })}
                  </tbody>
                </table>
              </div>
              <div className="border-border bg-muted/30 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={addRow}
                  className="h-11 gap-1.5 md:h-9"
                >
                  <PlusIcon aria-hidden="true" className="size-4" />
                  Tambah baris kosong
                </Button>
                <span className="text-muted-foreground text-sm">
                  {formatDecimal(rows.length, 0)} baris transaksi
                </span>
              </div>
            </section>
          </TabsContent>

          {/* TAB 2: UNGGAH BERKAS */}
          <TabsContent value="upload">
            <section className="bg-card border-border flex flex-col gap-4 rounded-xl border p-5 sm:p-6">
              <label
                onDragOver={handleDragOver}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={cn(
                  "border-border hover:border-primary/50 bg-muted/30 has-[:focus-visible]:ring-ring/50 has-[:focus-visible]:border-ring flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-10 text-center transition has-[:focus-visible]:ring-3 sm:px-6 sm:py-12",
                  dragging && "border-primary bg-secondary",
                )}
              >
                <UploadIcon
                  aria-hidden="true"
                  className="text-muted-foreground size-8"
                />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">
                    Pilih atau seret berkas .xlsx, .xls, atau .csv ke sini
                  </p>
                  <p className="text-muted-foreground text-sm">
                    Maksimal {formatDecimal(MAX_FILE_MB, 0)} MB dan{" "}
                    {formatDecimal(MAX_ROWS, 0)} baris transaksi.
                  </p>
                </div>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="sr-only"
                  onChange={(e) => {
                    void handleFileSelect(e.target.files?.[0]);
                    // Memilih berkas yang sama lagi tetap memicu pembacaan.
                    e.target.value = "";
                  }}
                />
              </label>

              <p className="text-muted-foreground text-sm">
                {uploadReplaceNote(filledRows, SAVE_LABEL)}
              </p>

              {uploadError ? (
                <div
                  role="alert"
                  className="bg-status-kritis-soft text-status-kritis rounded-lg px-4 py-3 text-sm font-medium"
                >
                  {uploadError}
                </div>
              ) : null}

              {uploadedFileName ? (
                <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-3 rounded-lg p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileSpreadsheetIcon
                      aria-hidden="true"
                      className="text-status-sehat size-5 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {uploadedFileName}
                      </p>
                      <p className="text-muted-foreground text-sm">
                        {formatDecimal(rows.length, 0)} baris terbaca,{" "}
                        {invalidCount === 0
                          ? "semua valid"
                          : `${invalidCount} baris perlu diperbaiki`}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setActiveTab("spreadsheet")}
                    className="h-11 gap-1.5 md:h-9"
                  >
                    Periksa di tabel
                    <ArrowRightIcon aria-hidden="true" className="size-4" />
                  </Button>
                </div>
              ) : null}
            </section>
          </TabsContent>
        </Tabs>

        {/* Bilah ringkasan gelap bawah (sticky) dan tombol simpan (KD-28) */}
        <section
          aria-label="Ringkasan data di tabel"
          className="bg-primary text-primary-foreground sticky bottom-20 z-20 flex flex-col items-stretch justify-between gap-4 rounded-xl px-5 py-4 shadow-lg sm:flex-row sm:items-center sm:px-6 md:bottom-4"
        >
          <div className="flex min-w-0 flex-col gap-2">
            {activeTab === "upload" ? (
              <p className="text-panel-muted-foreground text-sm">
                Data di tabel saat ini
              </p>
            ) : null}
            <dl className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div className="min-w-0">
                <dt className="text-panel-muted-foreground text-sm">
                  Pemasukan
                </dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {formatRupiah(liveTotals.income)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-panel-muted-foreground text-sm">
                  Pengeluaran
                </dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {formatRupiah(liveTotals.expense)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-panel-muted-foreground text-sm">
                  Estimasi saldo
                </dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {formatRupiah(liveTotals.estimatedBalance)}
                </dd>
              </div>
            </dl>
          </div>

          <Button
            type="button"
            variant="secondary"
            disabled={saveMutation.isPending}
            onClick={handleSave}
            className="h-11 shrink-0 gap-2 px-4 font-semibold md:h-10"
          >
            <SaveIcon aria-hidden="true" className="size-4" />
            {saveMutation.isPending ? "Menyimpan" : SAVE_LABEL}
          </Button>
          <ConfirmReplaceDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            onConfirm={() => {
              setConfirmOpen(false);
              submitSave();
            }}
          />
        </section>
      </div>

      {/* Panel Samping Kanan (Ringkas) */}
      <aside className="flex min-w-0 flex-col gap-4">
        <section className="bg-card border-border flex flex-col gap-3 rounded-xl border p-5">
          <h2 className="text-base font-semibold">Parameter kesehatan</h2>
          {/* B1.5: dua kolom, label status selebar tetap dan keterangan rata kiri. */}
          <ul className="flex flex-col gap-2 text-sm">
            {HEALTH_PARAMETER_ORDER.map((status) => (
              <li
                key={status}
                className="grid grid-cols-[5rem_minmax(0,1fr)] items-baseline gap-x-3"
              >
                <span
                  className={cn("font-semibold", HEALTH_LABEL_CLASS[status])}
                >
                  {healthStatusBadgeLabel(status)}
                </span>
                <span className="text-muted-foreground">
                  {HEALTH_PARAMETER_TEXT[status]}
                </span>
              </li>
            ))}
          </ul>
          <Link
            href="/about#parameter"
            className="text-brand-accent-strong inline-flex min-h-11 items-center gap-1 text-sm font-semibold hover:underline md:min-h-0"
          >
            Lihat penjelasan status
            <ArrowRightIcon aria-hidden="true" className="size-4" />
          </Link>
        </section>

        <section className="bg-card border-border flex flex-col gap-3 rounded-xl border p-5">
          <h2 className="text-base font-semibold">Template transaksi</h2>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                downloadBlob(buildXlsxTemplateBlob(), "template-zenith.xlsx")
              }
              className="h-11 justify-center gap-2 md:h-9"
            >
              <DownloadIcon aria-hidden="true" className="size-4" />
              Unduh template Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                downloadBlob(buildCsvTemplateBlob(), "template-zenith.csv")
              }
              className="h-11 justify-center gap-2 md:h-9"
            >
              <DownloadIcon aria-hidden="true" className="size-4" />
              Unduh template CSV
            </Button>
          </div>
          <p className="text-muted-foreground text-sm">
            Isi nama dan nominal sendiri; kolom lain berupa pilihan.
          </p>
        </section>
      </aside>
    </div>
  );
}
