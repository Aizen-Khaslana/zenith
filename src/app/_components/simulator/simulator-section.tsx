"use client";

import { InfoIcon } from "lucide-react";
import { useId, useState, type FormEvent } from "react";

import { SummaryCardSection } from "@/app/_components/narasi/summary-card-section";
import { Banner } from "@/components/feedback/banner";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SCENARIO_TYPES, type ScenarioType } from "@/lib/domain/enums";
import { simulate } from "@/lib/engine/simulator";
import type {
  SimulationEngineInput,
  SimulationResult,
} from "@/lib/engine/types";
import { formatRupiah } from "@/lib/format/rupiah";
import { parseNumberInput } from "@/lib/import/input-parse";
import {
  simulationInputSchema,
  type SimulationInput,
} from "@/lib/schemas/simulation";

import { AssessmentCard } from "./assessment-card";
import { RecommendationCard } from "./recommendation-card";
import {
  CAUTION_TEXT,
  buildAssessment,
  buildStrategies,
  defaultStrategy,
  simulationNotes,
} from "./simulation-view";

const SCENARIO_LABELS: Record<ScenarioType, string> = {
  BARANG_IMPIAN: "Barang impian",
  UTANG: "Utang",
};

type Field = "title" | "scenarioType" | "targetAmount" | "targetDays";

export type SimulationBase = Omit<
  SimulationEngineInput,
  "targetAmount" | "targetDays"
>;

type SimulatorSectionProps = {
  directoryName: string;
  /** Data contoh D-01 (K-88). Hasil dihitung di klien. */
  base: SimulationBase;
};

/**
 * Formulir dan hasil simulasi (PRD 5.5). SEMENTARA (K-88): Simulasikan tidak
 * menyimpan; simulation.save dibuat pada WP-07.
 */
export function SimulatorSection({
  directoryName,
  base,
}: SimulatorSectionProps) {
  const id = useId();
  const [values, setValues] = useState({
    title: "",
    scenarioType: "BARANG_IMPIAN" as ScenarioType,
    targetAmount: "",
    targetDays: "",
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [outcome, setOutcome] = useState<{
    input: SimulationInput;
    result: SimulationResult;
    run: number;
  } | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = simulationInputSchema.safeParse({
      title: values.title,
      scenarioType: values.scenarioType,
      targetAmount: parseNumberInput(values.targetAmount),
      targetDays: parseNumberInput(values.targetDays),
    });
    if (!parsed.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Field;
        next[field] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    const input = parsed.data;
    setOutcome((prev) => ({
      input,
      result: simulate({
        ...base,
        targetAmount: input.targetAmount,
        targetDays: input.targetDays,
      }),
      run: (prev?.run ?? 0) + 1,
    }));
  }

  const field = (name: Field) => ({
    id: `${id}-${name}`,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${id}-${name}-error` : undefined,
  });
  const error = (name: Field) =>
    errors[name] ? (
      <p id={`${id}-${name}-error`} className="text-destructive text-xs">
        {errors[name]}
      </p>
    ) : null;

  const strategies = outcome
    ? buildStrategies(outcome.result, base.expenseTersier)
    : [];

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-card text-card-foreground border-border flex flex-col gap-5 rounded-xl border p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-lg font-semibold">Apa yang ingin Anda capai?</h2>
          <p className="text-muted-foreground text-sm">
            Direktori: {directoryName}
          </p>
        </div>
        <p className="text-muted-foreground text-sm">
          Isi target dan jumlah hari, lalu tekan Simulasikan untuk melihat
          penilaian dan strategi pencapaiannya.
        </p>
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-5"
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-title`}>Nama target</Label>
              <Input
                {...field("title")}
                value={values.title}
                onChange={(e) =>
                  setValues({ ...values, title: e.target.value })
                }
                placeholder="Contoh: Laptop untuk kuliah"
                className="h-10"
              />
              {error("title")}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-scenarioType`}>Jenis</Label>
              <NativeSelect
                {...field("scenarioType")}
                value={values.scenarioType}
                onChange={(e) =>
                  setValues({
                    ...values,
                    scenarioType: e.target.value as ScenarioType,
                  })
                }
              >
                {SCENARIO_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {SCENARIO_LABELS[t]}
                  </option>
                ))}
              </NativeSelect>
              {error("scenarioType")}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-targetAmount`}>Nominal target</Label>
              <Input
                {...field("targetAmount")}
                inputMode="numeric"
                value={values.targetAmount}
                onChange={(e) =>
                  setValues({ ...values, targetAmount: e.target.value })
                }
                placeholder="Rp0"
                className="h-10"
              />
              {error("targetAmount")}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-targetDays`}>Target hari</Label>
              <Input
                {...field("targetDays")}
                inputMode="numeric"
                value={values.targetDays}
                onChange={(e) =>
                  setValues({ ...values, targetDays: e.target.value })
                }
                placeholder="Contoh: 60"
                className="h-10"
              />
              {error("targetDays")}
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              type="submit"
              className="h-10.5 min-w-37.5 rounded-sm text-[13px] font-semibold"
            >
              Simulasikan
            </Button>
            <p className="text-muted-foreground flex items-start gap-2 text-xs">
              <InfoIcon
                aria-hidden="true"
                className="mt-px size-3.5 shrink-0"
              />
              Simulasi belum disimpan pada versi ini. Hasil dihitung dari data
              contoh.
            </p>
          </div>
        </form>
      </section>

      {outcome ? (
        <div className="flex flex-col gap-6" aria-live="polite">
          {outcome.result.caution ? <Banner message={CAUTION_TEXT} /> : null}
          <AssessmentCard
            assessment={buildAssessment(outcome.result)}
            summary={`${outcome.input.title} · ${formatRupiah(outcome.input.targetAmount)} dalam ${outcome.input.targetDays} hari`}
          />
          {outcome.result.verdict !== "REALISTIS" ? (
            <RecommendationCard
              // Kunci baru setiap simulasi agar pilihan kembali ke bawaan.
              key={outcome.run}
              strategies={strategies}
              initial={defaultStrategy(outcome.result.verdict, strategies)}
            />
          ) : null}
          <ul className="text-muted-foreground flex list-disc flex-col gap-1 pl-5 text-sm">
            {simulationNotes(outcome.input.scenarioType).map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          <SummaryCardSection scope="SIMULASI" />
        </div>
      ) : null}
    </div>
  );
}
