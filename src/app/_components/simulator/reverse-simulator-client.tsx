"use client";

import {
  CheckCircle2Icon,
  CircleAlertIcon,
  FileDownIcon,
  LockIcon,
  SparklesIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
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
import { downloadSimulationPdf } from "@/lib/export/simulation-pdf";
import { formatRupiah } from "@/lib/format/rupiah";
import { simulationInputSchema } from "@/lib/schemas/simulation";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";

const QUICK_DAYS = [20, 35, 60, 90] as const;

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
  initialSimulation: {
    title: string;
    scenarioType: ScenarioType;
    targetAmount: number;
  } | null;
};

const VERDICT_META: Record<
  SimulationVerdict,
  { pillClass: string; label: string; headline: string; sub: string }
> = {
  REALISTIS: {
    pillClass: "bg-emerald-50 text-emerald-700",
    label: "Realistis · Tanpa Pemangkasan",
    headline: "Target dapat dicapai dengan surplus arus kas saat ini.",
    sub: "Kebutuhan Primer, Sekunder, dan Tersier Anda tetap aman.",
  },
  PERLU_HEMAT: {
    pillClass: "bg-emerald-50 text-emerald-700",
    label: "Realistis · Butuh Penyesuaian",
    headline: "Pangkas pengeluaran fleksibel sesuai resep di samping.",
    sub: "Target dapat dicapai tanpa mengorbankan kebutuhan pokok.",
  },
  TIDAK_REALISTIS: {
    pillClass: "bg-red-50 text-red-700",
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
    <div className="space-y-1.5 py-1">
      <div className="flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold">
            {step}. {label}
          </p>
          <p className="text-muted-foreground text-[11px]">{rangeNote}</p>
        </div>
        {locked ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            <LockIcon className="size-3" />
            Aman · 0%
          </span>
        ) : (
          <span className="text-foreground font-semibold tabular-nums">
            {cutLabel}
          </span>
        )}
      </div>
      <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
        <div
          className={cn("h-full rounded-full transition-all", barColor)}
          style={{ width: `${Math.min(100, Math.max(2, percent))}%` }}
        />
      </div>
      <p className="text-muted-foreground text-[11px]">{subNote}</p>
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
  initialSimulation,
}: ReverseSimulatorProps) {
  const [title, setTitle] = useState(initialSimulation?.title ?? "");
  const [scenarioType, setScenarioType] = useState<ScenarioType>(
    initialSimulation?.scenarioType ?? "BARANG_IMPIAN",
  );
  const [targetAmount, setTargetAmount] = useState(
    initialSimulation ? String(initialSimulation.targetAmount) : "",
  );
  const [targetDays, setTargetDays] = useState("60");
  const [outcome, setOutcome] = useState<{
    title: string;
    scenarioType: ScenarioType;
    targetAmount: number;
    targetDays: number;
    result: ReverseSimulationResult;
  } | null>(() => {
    if (!initialSimulation) return null;
    return {
      title: initialSimulation.title,
      scenarioType: initialSimulation.scenarioType,
      targetAmount: initialSimulation.targetAmount,
      targetDays: 60,
      result: computeReverseSimulation({
        ...base,
        targetAmount: initialSimulation.targetAmount,
        targetDays: 60,
      }),
    };
  });

  const saveMutation = api.simulation.save.useMutation({
    onSuccess: (res) => {
      setOutcome({
        title: res.input.title,
        scenarioType: res.input.scenarioType,
        targetAmount: res.input.targetAmount,
        targetDays: res.input.targetDays,
        result: res.result,
      });
      toast.success("Simulasi berhasil dihitung dan disimpan.");
    },
    onError: (err) => toast.error(err.message),
  });

  function handleSubmit(e: FormEvent) {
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
      input: parsed.data,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Kartu Input Horizontal: Uji Target Anda */}
      <section className="bg-card border-border rounded-xl border p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Uji Target Anda</h2>
            <p className="text-muted-foreground text-xs">
              Dihitung dari {directoryName} · Saldo saat ini{" "}
              {formatRupiah(base.currentBalance)}
            </p>
          </div>
          {outcome ? (
            <Button
              type="button"
              size="sm"
              onClick={() =>
                downloadSimulationPdf({
                  directoryName,
                  periodStart,
                  periodEnd,
                  currentBalance: base.currentBalance,
                  healthStatus,
                  targetTitle: outcome.title,
                  scenarioType: outcome.scenarioType,
                  targetAmount: outcome.targetAmount,
                  targetDays: outcome.targetDays,
                  result: outcome.result,
                  summaryNote,
                })
              }
              className="gap-1.5 rounded-sm text-xs font-semibold"
            >
              <FileDownIcon className="size-3.5" />
              Unduh Laporan PDF
            </Button>
          ) : null}
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid gap-4 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto] md:items-end"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sim-title">Nama Target</Label>
            <Input
              id="sim-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              placeholder="Contoh: Laptop untuk kuliah"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sim-type">Jenis skenario</Label>
            <NativeSelect
              id="sim-type"
              value={scenarioType}
              onChange={(e) => setScenarioType(e.target.value as ScenarioType)}
            >
              {SCENARIO_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t === "BARANG_IMPIAN" ? "Barang Impian" : "Utang"}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sim-amount">
              Nominal Target{" "}
              {Number(targetAmount) > 0 ? (
                <span className="text-muted-foreground font-normal">
                  ({formatRupiah(Math.floor(Number(targetAmount)))})
                </span>
              ) : null}
            </Label>
            <Input
              id="sim-amount"
              type="number"
              min={1}
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="3000000"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sim-days">Target Durasi (Hari)</Label>
            <Input
              id="sim-days"
              type="number"
              min={1}
              max={1825}
              value={targetDays}
              onChange={(e) => setTargetDays(e.target.value)}
            />
          </div>

          <Button
            type="submit"
            disabled={saveMutation.isPending}
            className="rounded-sm text-xs font-semibold"
          >
            {saveMutation.isPending ? "Menghitung..." : "Simulasikan"}
          </Button>
        </form>

        {/* Quick Chips Durasi */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-xs">
            Uji durasi cepat:
          </span>
          {QUICK_DAYS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setTargetDays(String(d))}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition",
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

      {outcome ? (
        <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
          {/* Kiri: Diagnosis Kelayakan */}
          <section className="bg-card border-border flex flex-col justify-between gap-5 rounded-xl border p-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Diagnosis Kelayakan</h2>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
                  VERDICT_META[outcome.result.verdict].pillClass,
                )}
              >
                {outcome.result.verdict === "REALISTIS" ? (
                  <CheckCircle2Icon className="size-3.5" />
                ) : outcome.result.verdict === "PERLU_HEMAT" ? (
                  <TriangleAlertIcon className="size-3.5" />
                ) : (
                  <CircleAlertIcon className="size-3.5" />
                )}
                {VERDICT_META[outcome.result.verdict].label}
              </span>

              <p className="text-foreground text-xl/7 font-bold">
                {outcome.result.verdict === "PERLU_HEMAT"
                  ? `Pangkas Tersier ${outcome.result.tersierCutPercent}% (${formatRupiah(outcome.result.tersierCutPerDay)}/hari)${
                      outcome.result.sekunderCutPercent > 0
                        ? ` dan Sekunder ${outcome.result.sekunderCutPercent}%`
                        : ""
                    }.`
                  : VERDICT_META[outcome.result.verdict].headline}
              </p>
              <p className="text-muted-foreground text-xs">
                {VERDICT_META[outcome.result.verdict].sub}
              </p>
            </div>

            {/* 3 Mini KPI */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="bg-muted/50 rounded-lg p-3.5">
                <p className="text-muted-foreground text-[11px]">
                  Sisa dana dibutuhkan
                </p>
                <p className="mt-1 text-base font-bold tabular-nums">
                  {formatRupiah(outcome.result.need)}
                </p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3.5">
                <p className="text-muted-foreground text-[11px]">
                  Tabungan harian wajib
                </p>
                <p className="mt-1 text-base font-bold tabular-nums">
                  {formatRupiah(Math.ceil(outcome.result.requiredDailySaving))}
                </p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3.5">
                <p className="text-muted-foreground text-[11px]">
                  Selisih harian
                </p>
                <p className="mt-1 text-base font-bold tabular-nums">
                  {formatRupiah(Math.ceil(outcome.result.dailyGap))}
                </p>
              </div>
            </div>

            {/* Catatan Simulasi */}
            <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/70 p-4 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-emerald-800">
                <SparklesIcon className="size-3.5" />
                Catatan Simulasi
              </p>
              <p className="text-foreground mt-1 leading-relaxed">
                Sisihkan{" "}
                <strong>
                  {formatRupiah(Math.ceil(outcome.result.requiredDailySaving))}
                </strong>{" "}
                setiap hari selama {outcome.targetDays} hari agar target{" "}
                <strong>{outcome.title}</strong> tercapai tepat waktu.
              </p>
            </div>
          </section>

          {/* Kanan: Resep Penyesuaian Pengeluaran */}
          <div className="flex flex-col gap-4">
            <section className="bg-card border-border flex flex-col gap-4 rounded-xl border p-6">
              <div>
                <h2 className="text-base font-semibold">
                  Resep Penyesuaian Pengeluaran
                </h2>
                <p className="text-muted-foreground text-xs">
                  Prioritaskan yang fleksibel. Lindungi yang esensial.
                </p>
              </div>

              <div className="divide-border divide-y space-y-2">
                <ProgressRow
                  step={1}
                  label="Tersier"
                  rangeNote="Fleksibel 0–100%"
                  percent={outcome.result.tersierCutPercent}
                  cutLabel={`Pangkas ${outcome.result.tersierCutPercent}%`}
                  subNote={`Hemat ${formatRupiah(outcome.result.tersierCutPerDay)}/hari`}
                  barColor="bg-primary"
                />
                <ProgressRow
                  step={2}
                  label="Sekunder"
                  rangeNote="Fleksibel 0–50%"
                  percent={outcome.result.sekunderCutPercent}
                  cutLabel={`Pangkas ${outcome.result.sekunderCutPercent}%`}
                  subNote={
                    outcome.result.sekunderCutPercent > 0
                      ? `Hemat ${formatRupiah(outcome.result.sekunderCutPerDay)}/hari`
                      : "Tidak perlu dipangkas pada skenario ini"
                  }
                  barColor="bg-amber-500"
                />
                <ProgressRow
                  step={3}
                  label="Primer"
                  rangeNote="Terkunci"
                  percent={0}
                  cutLabel="0%"
                  subNote="Kebutuhan pokok tidak pernah dipangkas"
                  locked
                  barColor="bg-emerald-500"
                />
              </div>

              <p className="bg-muted/50 text-muted-foreground rounded-lg p-3 text-[11px]">
                Nominal harian dibulatkan ke atas agar target tercapai.
              </p>
            </section>

            {outcome.result.verdict === "TIDAK_REALISTIS" ? (
              <section className="bg-card border-border flex flex-col gap-3 rounded-xl border p-5">
                <h3 className="text-sm font-semibold">Opsi Solusi Konkret</h3>
                <div className="bg-muted/50 rounded-lg p-3.5 text-xs">
                  <p className="font-semibold text-emerald-700">
                    Opsi A · Perpanjang Durasi
                  </p>
                  <p className="mt-1">
                    {outcome.result.minExtendedDays
                      ? `Perpanjang target minimal menjadi ${outcome.result.minExtendedDays} hari dengan penghematan maksimal.`
                      : "Arus kas masih defisit meski sudah hemat maksimal."}
                  </p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3.5 text-xs">
                  <p className="font-semibold text-emerald-700">
                    Opsi B · Tambahan Pemasukan
                  </p>
                  <p className="mt-1">
                    Tambah{" "}
                    <strong>
                      {formatRupiah(outcome.result.extraIncomePerDay)}/hari
                    </strong>{" "}
                    (total{" "}
                    <strong>
                      {formatRupiah(outcome.result.extraIncomeTotal)}
                    </strong>
                    ).
                  </p>
                </div>
              </section>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
