"use client";

import {
  CheckCircle2Icon,
  CircleAlertIcon,
  FileDownIcon,
  LockIcon,
  PlusIcon,
  ReceiptIcon,
  SaveIcon,
  NotebookPenIcon,
  TargetIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Banner } from "@/components/feedback/banner";
import { SelectMenu } from "@/components/select-menu";
import { Button } from "@/components/ui/button";
import { NominalInput } from "@/components/form/nominal-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SCENARIO_TYPES,
  type HealthStatus,
  type ScenarioType,
  type SimulationVerdict,
} from "@/lib/domain/enums";
import {
  computeReverseSimulation,
  type ReverseSimulationResult,
} from "@/lib/engine/reverse-simulation";
import {
  MAX_SEKUNDER_CUT_PERCENT,
  MAX_TERSIER_CUT_PERCENT,
} from "@/lib/engine/constants";
import { MAX_AMOUNT, MAX_TARGET_DAYS } from "@/lib/config/constants";
import {
  SIM_AMOUNT_SLIDER_MAX,
  SIM_AMOUNT_SLIDER_MIN,
  SIM_AMOUNT_SLIDER_STEP,
  SIM_DAYS_SLIDER_MAX,
  SIM_DAYS_SLIDER_MIN,
} from "@/lib/config/display";
import { downloadSimulationPdf } from "@/lib/export/simulation-pdf";
import { TIER_BG } from "@/components/data-display/tier-style";
import { SCENARIO_TYPE_LABELS } from "@/lib/format/labels";
import { formatRupiah, formatRupiahCompact } from "@/lib/format/rupiah";
import { simulationInputSchema } from "@/lib/schemas/simulation";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";

import {
  feasibilityNote,
  formatDailySaving,
  nominalLimitMessage,
  simulationNotes,
  sliderPosition,
} from "./simulation-notes";

const QUICK_DAYS = [20, 35, 60, 90] as const;

export type SavedSimulationItem = {
  id: string;
  title: string;
  scenarioType: ScenarioType;
  targetAmount: number;
  targetDays: number;
};

type ReverseSimulatorProps = {
  directoryId: string;
  directoryName: string;
  periodStart: string;
  periodEnd: string;
  healthStatus: HealthStatus;
  summaryNote: string;
  base: {
    totalIncome: number;
    totalExpense: number;
    expenseSekunder: number;
    expenseTersier: number;
    currentBalance: number;
    dayCount: number;
  };
  initialSimulations: SavedSimulationItem[];
};

const VERDICT_META: Record<
  SimulationVerdict,
  {
    pillClass: string;
    shortLabel: string;
    label: string;
    headline: string;
    sub: string;
  }
> = {
  REALISTIS: {
    pillClass: "bg-status-sehat-soft text-status-sehat",
    shortLabel: "Realistis",
    label: "Realistis · Tanpa Pemangkasan",
    headline: "Target dapat dicapai dengan surplus arus kas saat ini.",
    sub: "Kebutuhan Primer, Sekunder, dan Tersier Anda tetap aman.",
  },
  PERLU_HEMAT: {
    pillClass: "bg-status-rawan-soft text-status-rawan",
    shortLabel: "Perlu Hemat",
    label: "Realistis · Butuh Penyesuaian",
    headline: "Pangkas pengeluaran fleksibel sesuai resep di samping.",
    sub: "Target dapat dicapai tanpa mengorbankan kebutuhan pokok.",
  },
  TIDAK_REALISTIS: {
    pillClass: "bg-status-kritis-soft text-status-kritis",
    shortLabel: "Tidak Realistis",
    label: "Tidak Realistis · Perlu Opsi Lain",
    headline: "Target melampaui kapasitas penghematan maksimal saat ini.",
    sub: "Gunakan opsi perpanjang durasi atau tambah pemasukan di bawah.",
  },
};

function ProgressRow({
  step,
  label,
  rangeNote,
  percent,
  cutLabel,
  subNote,
  locked = false,
  barColor,
}: {
  step: number;
  label: string;
  rangeNote: string;
  percent: number;
  cutLabel: string;
  subNote: string;
  locked?: boolean;
  barColor: string;
}) {
  return (
    <div className="space-y-1.5 py-1.5">
      <div className="flex items-center justify-between text-sm">
        <div>
          <p className="font-semibold">
            {step}. {label}
          </p>
          <p className="text-muted-foreground text-sm">{rangeNote}</p>
        </div>
        {locked ? (
          <span className="bg-status-sehat-soft text-status-sehat inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold">
            <LockIcon className="size-3" />
            Aman · 0%
          </span>
        ) : (
          <span className="text-foreground font-semibold tabular-nums">
            {cutLabel}
          </span>
        )}
      </div>
      <div className="bg-muted h-2.5 w-full overflow-hidden rounded-full">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300",
            barColor,
          )}
          style={{ width: `${Math.min(100, Math.max(2, percent))}%` }}
        />
      </div>
      <p className="text-muted-foreground text-sm">{subNote}</p>
    </div>
  );
}

export function ReverseSimulatorClient({
  directoryId,
  directoryName,
  periodStart,
  periodEnd,
  healthStatus,
  summaryNote,
  base,
  initialSimulations,
}: ReverseSimulatorProps) {
  const router = useRouter();
  const [scenarios, setScenarios] =
    useState<SavedSimulationItem[]>(initialSimulations);
  const [activeId, setActiveId] = useState<string | null>(
    initialSimulations[0]?.id ?? null,
  );

  const first = initialSimulations[0];
  const [title, setTitle] = useState(first?.title ?? "");
  const [scenarioType, setScenarioType] = useState<ScenarioType>(
    first?.scenarioType ?? "BARANG_IMPIAN",
  );
  const [targetAmount, setTargetAmount] = useState(
    first ? String(first.targetAmount) : "3000000",
  );
  const [targetDays, setTargetDays] = useState(
    first ? String(first.targetDays) : "60",
  );

  // Hitung live hasil simulasi setiap kali slider atau input berubah
  const liveResult = useMemo<ReverseSimulationResult | null>(() => {
    const amt = Math.floor(Number(targetAmount));
    const days = Math.floor(Number(targetDays));
    if (
      !Number.isFinite(amt) ||
      !Number.isFinite(days) ||
      amt < 1 ||
      days < 1 ||
      amt > MAX_AMOUNT ||
      days > MAX_TARGET_DAYS
    ) {
      return null;
    }
    return computeReverseSimulation({
      ...base,
      targetAmount: amt,
      targetDays: days,
    });
  }, [base, targetAmount, targetDays]);

  const saveMutation = api.simulation.save.useMutation({
    onSuccess: (res) => {
      const saved: SavedSimulationItem = {
        id: res.simulation.id,
        title: res.simulation.title,
        scenarioType: res.simulation.scenarioType,
        targetAmount: res.simulation.targetAmount,
        targetDays: res.simulation.targetDays,
      };
      setScenarios((prev) => {
        const exists = prev.some((s) => s.id === saved.id);
        return exists
          ? prev.map((s) => (s.id === saved.id ? saved : s))
          : [saved, ...prev];
      });
      setActiveId(saved.id);
      toast.success("Skenario berhasil disimpan.");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = api.simulation.delete.useMutation({
    onSuccess: (_res, vars) => {
      setScenarios((prev) => {
        const next = prev.filter((s) => s.id !== vars.simulationId);
        if (activeId === vars.simulationId) {
          const fallback = next[0];
          if (fallback) {
            selectScenario(fallback);
          } else {
            startNewScenario();
          }
        }
        return next;
      });
      toast.success("Skenario dihapus.");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  function selectScenario(item: SavedSimulationItem) {
    setActiveId(item.id);
    setTitle(item.title);
    setScenarioType(item.scenarioType);
    setTargetAmount(String(item.targetAmount));
    setTargetDays(String(item.targetDays));
  }

  function startNewScenario() {
    setActiveId(null);
    setTitle("");
    setScenarioType("BARANG_IMPIAN");
    setTargetAmount("3000000");
    setTargetDays("60");
  }

  function handleSave(e: FormEvent) {
    e.preventDefault();
    const parsed = simulationInputSchema.safeParse({
      title,
      scenarioType,
      targetAmount: Number(targetAmount),
      targetDays: Number(targetDays),
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Periksa input simulasi.");
      return;
    }

    saveMutation.mutate({
      directoryId,
      simulationId: activeId ?? undefined,
      input: parsed.data,
    });
  }

  const parsedAmountNum = Math.max(0, Math.floor(Number(targetAmount) || 0));
  const amountLimitMessage = nominalLimitMessage(
    targetAmount === "" ? null : parsedAmountNum,
    MAX_AMOUNT,
  );
  const parsedDaysNum = Math.max(1, Math.floor(Number(targetDays) || 60));

  return (
    <div className="flex flex-col gap-6">
      {/* Strip Multi-Skenario Tersimpan */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">
              Daftar Skenario ({scenarios.length})
            </h2>
            <p className="text-muted-foreground text-sm">
              Bandingkan beberapa target dalam direktori {directoryName}.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={startNewScenario}
            className="gap-1.5 rounded-sm text-sm font-semibold"
          >
            <PlusIcon className="size-3.5" />
            Skenario Baru
          </Button>
        </div>

        {scenarios.length > 0 ? (
          <div className="zenith-stagger grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {scenarios.map((item) => {
              const isSelected = item.id === activeId;
              const simRes = computeReverseSimulation({
                ...base,
                targetAmount: item.targetAmount,
                targetDays: item.targetDays,
              });
              const meta = VERDICT_META[simRes.verdict];
              return (
                <div
                  key={item.id}
                  onClick={() => selectScenario(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      selectScenario(item);
                    }
                  }}
                  className={cn(
                    "bg-card zenith-card-interactive relative flex cursor-pointer flex-col gap-2 rounded-xl border p-4 text-left",
                    isSelected
                      ? "border-primary ring-primary/25 ring-2"
                      : "border-border",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <div className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg">
                        {item.scenarioType === "BARANG_IMPIAN" ? (
                          <TargetIcon className="text-status-sehat size-4" />
                        ) : (
                          <ReceiptIcon className="text-status-rawan size-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {item.title}
                        </p>
                        <p className="text-muted-foreground text-sm">
                          {formatRupiahCompact(item.targetAmount)} ·{" "}
                          {item.targetDays} hari
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`Hapus skenario ${item.title}`}
                      disabled={deleteMutation.isPending}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteMutation.mutate({
                          directoryId,
                          simulationId: item.id,
                        });
                      }}
                      className="text-muted-foreground hover:text-destructive rounded-md p-1 transition"
                    >
                      <Trash2Icon className="size-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-sm font-semibold",
                        meta.pillClass,
                      )}
                    >
                      {meta.shortLabel}
                    </span>
                    <span className="text-muted-foreground text-sm">
                      {isSelected ? "Sedang dibuka" : "Klik untuk uji"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="bg-card border-border text-muted-foreground rounded-xl border border-dashed px-4 py-5 text-sm">
            Belum ada skenario tersimpan. Simpan target di bawah untuk
            membandingkannya.
          </p>
        )}
      </section>

      {/* Kartu Input + Live Sliders */}
      <section className="bg-card border-border rounded-xl border p-6 shadow-2xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              {activeId ? "Edit Skenario Terpilih" : "Uji Target Baru"}
            </h2>
            <p className="text-muted-foreground text-sm">
              Geser slider di bawah untuk melihat simulasi real-time dari{" "}
              {directoryName} (Saldo: {formatRupiah(base.currentBalance)})
            </p>
          </div>
          {liveResult ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                downloadSimulationPdf({
                  directoryName,
                  periodStart,
                  periodEnd,
                  currentBalance: base.currentBalance,
                  healthStatus,
                  targetTitle: title.trim() || "Simulasi Target",
                  scenarioType,
                  targetAmount: parsedAmountNum,
                  targetDays: parsedDaysNum,
                  result: liveResult,
                  summaryNote,
                })
              }
              className="gap-1.5 rounded-sm text-sm font-semibold"
            >
              <FileDownIcon className="size-3.5" />
              Unduh Laporan PDF
            </Button>
          ) : null}
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* B2.1 T7: dua kolom mulai sm, lima kolom mulai lg. Kolom minmax(0)
              agar isi tidak melebarkan grid; items-start agar pesan galat di
              bawah nominal tidak menggeser kotak lain. */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-start">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sim-title">Nama target</Label>
              <Input
                id="sim-title"
                className="h-10"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={60}
                placeholder="Contoh: Laptop untuk kuliah"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sim-type">Jenis skenario</Label>
              <SelectMenu<ScenarioType>
                id="sim-type"
                value={scenarioType}
                onValueChange={setScenarioType}
                options={SCENARIO_TYPES.map((t) => ({
                  value: t,
                  label: SCENARIO_TYPE_LABELS[t],
                }))}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sim-amount">Nominal target (Rp)</Label>
              <NominalInput
                id="sim-amount"
                aria-invalid={amountLimitMessage ? true : undefined}
                aria-describedby={
                  amountLimitMessage ? "sim-amount-error" : undefined
                }
                value={targetAmount === "" ? null : Number(targetAmount)}
                onValueChange={(next) =>
                  setTargetAmount(next === null ? "" : String(next))
                }
                placeholder="3.000.000"
                className="h-10"
              />
              {amountLimitMessage ? (
                <p
                  id="sim-amount-error"
                  role="alert"
                  className="text-status-kritis text-sm"
                >
                  {amountLimitMessage}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sim-days">Durasi target (hari)</Label>
              <Input
                id="sim-days"
                className="h-10 tabular-nums"
                type="number"
                min={1}
                max={MAX_TARGET_DAYS}
                value={targetDays}
                onChange={(e) => setTargetDays(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
              {/* Pengganti tinggi label agar tombol sejajar kotak isian di lg. */}
              <span
                aria-hidden="true"
                className="hidden text-sm leading-none select-none lg:block"
              >
                &nbsp;
              </span>
              <Button
                type="submit"
                disabled={saveMutation.isPending}
                className="h-10 gap-1.5 rounded-sm text-sm font-semibold"
              >
                <SaveIcon className="size-3.5" />
                {saveMutation.isPending
                  ? "Menyimpan..."
                  : activeId
                    ? "Perbarui Skenario"
                    : "Simpan Skenario"}
              </Button>
            </div>
          </div>

          {/* Interactive Live Sliders */}
          <div className="bg-muted/40 grid gap-5 rounded-xl p-4 sm:grid-cols-2">
            <div className="space-y-2">
              {/* KD-5: nilai tidak diulang di atas slider; angkanya ada di kotak isian. */}
              <span className="text-sm font-medium">Geser nominal target</span>
              <input
                type="range"
                aria-label="Slider nominal target"
                min={SIM_AMOUNT_SLIDER_MIN}
                max={SIM_AMOUNT_SLIDER_MAX}
                step={SIM_AMOUNT_SLIDER_STEP}
                value={sliderPosition(
                  parsedAmountNum,
                  SIM_AMOUNT_SLIDER_MIN,
                  SIM_AMOUNT_SLIDER_MAX,
                )}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="accent-primary h-2 w-full cursor-pointer rounded-lg"
              />
            </div>

            <div className="space-y-2">
              <span className="text-sm font-medium">Geser durasi target</span>
              <input
                type="range"
                aria-label="Slider target durasi"
                min={SIM_DAYS_SLIDER_MIN}
                max={SIM_DAYS_SLIDER_MAX}
                step={1}
                value={sliderPosition(
                  parsedDaysNum,
                  SIM_DAYS_SLIDER_MIN,
                  SIM_DAYS_SLIDER_MAX,
                )}
                onChange={(e) => setTargetDays(e.target.value)}
                className="accent-primary h-2 w-full cursor-pointer rounded-lg"
              />
            </div>
          </div>
        </form>

        {/* Quick Chips Durasi */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-sm">
            Uji durasi cepat:
          </span>
          {QUICK_DAYS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setTargetDays(String(d))}
              className={cn(
                "min-h-11 cursor-pointer rounded-full border px-3 py-1 text-sm font-medium transition sm:min-h-0",
                targetDays === String(d)
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border hover:bg-muted",
              )}
            >
              {d} hari
            </button>
          ))}
        </div>
      </section>

      {liveResult && feasibilityNote(healthStatus, liveResult.verdict) ? (
        <Banner message={feasibilityNote(healthStatus, liveResult.verdict)!} />
      ) : null}

      {liveResult ? (
        <div className="zenith-enter grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          {/* Kiri: Diagnosis Kelayakan. Tanpa justify-between dan tanpa
              stretch grid, agar jarak antarblok tetap saat kolom kanan
              memanjang (kartu Opsi Solusi pada Tidak Realistis, K18). */}
          <section className="bg-card border-border flex flex-col gap-5 rounded-xl border p-6 shadow-2xs lg:self-start">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Diagnosis Kelayakan</h2>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold",
                  VERDICT_META[liveResult.verdict].pillClass,
                )}
              >
                {liveResult.verdict === "REALISTIS" ? (
                  <CheckCircle2Icon className="size-3.5" />
                ) : liveResult.verdict === "PERLU_HEMAT" ? (
                  <TriangleAlertIcon className="size-3.5" />
                ) : (
                  <CircleAlertIcon className="size-3.5" />
                )}
                {VERDICT_META[liveResult.verdict].label}
              </span>

              <p className="text-foreground text-xl/7 font-bold">
                {liveResult.verdict === "PERLU_HEMAT"
                  ? `Pangkas Tersier ${liveResult.tersierCutPercent}% (${formatRupiah(liveResult.tersierCutPerDay)}/hari)${
                      liveResult.sekunderCutPercent > 0
                        ? ` dan Sekunder ${liveResult.sekunderCutPercent}%`
                        : ""
                    }.`
                  : VERDICT_META[liveResult.verdict].headline}
              </p>
              <p className="text-muted-foreground text-sm">
                {VERDICT_META[liveResult.verdict].sub}
              </p>
            </div>

            {/* Mini KPI */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="bg-muted/50 min-w-0 rounded-lg p-3.5">
                <p className="text-muted-foreground text-sm">
                  Sisa dana dibutuhkan
                </p>
                <p className="mt-1 text-base font-bold [overflow-wrap:anywhere] tabular-nums">
                  {formatRupiah(liveResult.need)}
                </p>
              </div>
              <div className="bg-muted/50 min-w-0 rounded-lg p-3.5">
                <p className="text-muted-foreground text-sm">
                  Tabungan harian wajib
                </p>
                <p className="mt-1 text-base font-bold [overflow-wrap:anywhere] tabular-nums">
                  {formatRupiah(Math.ceil(liveResult.requiredDailySaving))}
                </p>
              </div>
              <div className="bg-muted/50 min-w-0 rounded-lg p-3.5">
                <p className="text-muted-foreground text-sm">
                  Sisihan saat ini
                </p>
                <p className="mt-1 text-base font-bold [overflow-wrap:anywhere] tabular-nums">
                  {formatDailySaving(liveResult.currentDailySaving)}
                </p>
              </div>
              <div className="bg-muted/50 min-w-0 rounded-lg p-3.5">
                <p className="text-muted-foreground text-sm">Selisih harian</p>
                <p className="mt-1 text-base font-bold [overflow-wrap:anywhere] tabular-nums">
                  {formatRupiah(Math.ceil(liveResult.dailyGap))}
                </p>
              </div>
            </div>

            {/* Catatan Simulasi */}
            <div className="border-status-sehat/20 bg-status-sehat-soft rounded-lg border p-4 text-sm">
              <p className="text-status-sehat flex items-center gap-1.5 font-semibold">
                <NotebookPenIcon aria-hidden="true" className="size-3.5" />
                Catatan Simulasi
              </p>
              {liveResult.verdict === "TIDAK_REALISTIS" ? (
                // K20: jangan menyuruh menyisihkan nominal di luar kemampuan.
                <p className="text-foreground mt-1 leading-relaxed">
                  Target{" "}
                  {title.trim() ? <strong>{title.trim()}</strong> : "Anda"}{" "}
                  belum terjangkau dalam <strong>{parsedDaysNum} hari</strong>,
                  bahkan dengan pemangkasan maksimal. Pilih Opsi A untuk
                  memperpanjang durasi atau Opsi B untuk menambah pemasukan pada
                  bagian Opsi Solusi Konkret.
                </p>
              ) : (
                <p className="text-foreground mt-1 leading-relaxed">
                  Sisihkan{" "}
                  <strong>
                    {formatRupiah(Math.ceil(liveResult.requiredDailySaving))}
                  </strong>{" "}
                  setiap hari selama <strong>{parsedDaysNum} hari</strong> agar
                  target{" "}
                  {title.trim() ? <strong>{title.trim()}</strong> : "Anda"}{" "}
                  tercapai tepat waktu.
                </p>
              )}
            </div>
          </section>

          {/* Kanan: Resep Penyesuaian Pengeluaran */}
          <div className="flex flex-col gap-4">
            <section className="bg-card border-border flex flex-col gap-4 rounded-xl border p-6 shadow-2xs">
              <div>
                <h2 className="text-base font-semibold">
                  Resep Penyesuaian Pengeluaran
                </h2>
                <p className="text-muted-foreground text-sm">
                  Prioritaskan yang fleksibel. Lindungi yang esensial.
                </p>
              </div>

              {liveResult.verdict !== "TIDAK_REALISTIS" &&
              liveResult.tersierCutPercent === 0 &&
              liveResult.sekunderCutPercent === 0 ? (
                // KD-10: tanpa pemangkasan, tiga batang nol diganti satu kalimat.
                <p className="bg-status-sehat-soft text-status-sehat flex items-start gap-2 rounded-lg p-4 text-sm font-medium">
                  <CheckCircle2Icon
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0"
                  />
                  Tidak perlu memangkas kategori apa pun untuk target ini.
                </p>
              ) : (
                <div className="divide-border space-y-2 divide-y">
                  <ProgressRow
                    step={1}
                    label="Tersier"
                    rangeNote={`Fleksibel 0 sampai ${MAX_TERSIER_CUT_PERCENT}%`}
                    percent={liveResult.tersierCutPercent}
                    cutLabel={`Pangkas ${liveResult.tersierCutPercent}%`}
                    subNote={`Hemat ${formatRupiah(liveResult.tersierCutPerDay)}/hari`}
                    barColor={TIER_BG.TERSIER}
                  />
                  <ProgressRow
                    step={2}
                    label="Sekunder"
                    rangeNote={`Fleksibel 0 sampai ${MAX_SEKUNDER_CUT_PERCENT}%`}
                    percent={liveResult.sekunderCutPercent}
                    cutLabel={`Pangkas ${liveResult.sekunderCutPercent}%`}
                    subNote={
                      liveResult.sekunderCutPercent > 0
                        ? `Hemat ${formatRupiah(liveResult.sekunderCutPerDay)}/hari`
                        : "Tidak perlu dipangkas pada skenario ini"
                    }
                    barColor={TIER_BG.SEKUNDER}
                  />
                  <ProgressRow
                    step={3}
                    label="Primer"
                    rangeNote="Terkunci"
                    percent={0}
                    cutLabel="0%"
                    subNote="Kebutuhan pokok tidak pernah dipangkas"
                    locked
                    barColor={TIER_BG.PRIMER}
                  />
                </div>
              )}

              <p className="bg-muted/50 text-muted-foreground rounded-lg p-3 text-sm">
                Nominal harian dibulatkan ke atas agar target tercapai.
              </p>
            </section>

            {liveResult.verdict === "TIDAK_REALISTIS" ? (
              <section className="bg-card border-border flex flex-col gap-3 rounded-xl border p-5 shadow-2xs">
                <h3 className="text-base font-semibold">Opsi solusi konkret</h3>
                {/* Rancangan 16: Opsi A dan B berdampingan, angka utama 20px. */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="bg-muted/50 flex min-w-0 flex-col gap-1 rounded-lg p-4 text-sm">
                    <p className="text-status-sehat font-semibold">
                      Opsi A · Perpanjang durasi
                    </p>
                    {liveResult.minExtendedDays ? (
                      <>
                        <p className="text-xl font-semibold [overflow-wrap:anywhere] tabular-nums">
                          {liveResult.minExtendedDays} hari
                        </p>
                        <p className="text-muted-foreground">
                          Durasi minimal dengan penghematan maksimal.
                        </p>
                      </>
                    ) : (
                      <p>Arus kas masih defisit meski sudah hemat maksimal.</p>
                    )}
                  </div>
                  <div className="bg-muted/50 flex min-w-0 flex-col gap-1 rounded-lg p-4 text-sm">
                    <p className="text-status-sehat font-semibold">
                      Opsi B · Tambahan pemasukan
                    </p>
                    <p className="text-xl font-semibold [overflow-wrap:anywhere] tabular-nums">
                      {formatRupiah(liveResult.extraIncomePerDay)} per hari
                    </p>
                    <p className="text-muted-foreground">
                      Total {formatRupiah(liveResult.extraIncomeTotal)} selama
                      durasi target.
                    </p>
                  </div>
                </div>
              </section>
            ) : null}
          </div>
        </div>
      ) : null}

      {liveResult ? (
        <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
          {simulationNotes(scenarioType).map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
