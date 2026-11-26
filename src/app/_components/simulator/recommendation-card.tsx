"use client";

import { useId, useState } from "react";

import { cn } from "@/lib/utils";

import type { Strategy, StrategyId } from "./simulation-view";

type RecommendationCardProps = {
  strategies: Strategy[];
  initial: StrategyId;
};

/**
 * Card rekomendasi dengan empat strategi (PRD 5.5 butir 4 sampai 6).
 * Pergantian pilihan hanya mengubah tampilan dan tidak disimpan (AC-04.10).
 */
export function RecommendationCard({
  strategies,
  initial,
}: RecommendationCardProps) {
  const name = useId();
  const [selected, setSelected] = useState<StrategyId>(initial);
  const current = strategies.find((s) => s.id === selected) ?? strategies[0];

  return (
    <section className="bg-card text-card-foreground border-border flex flex-col gap-5 rounded-xl border p-6">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-lg font-semibold">Rekomendasi</h2>
        <p className="text-muted-foreground text-sm">
          Pilih satu strategi untuk melihat angkanya. Pilihan tidak disimpan.
        </p>
      </div>
      <fieldset className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <legend className="sr-only">Strategi</legend>
        {strategies.map((s) => (
          <label
            key={s.id}
            className={cn(
              "border-border has-focus-visible:ring-ring/50 flex cursor-pointer items-center justify-center rounded-lg border px-3 py-2.5 text-center text-sm font-medium transition-colors has-focus-visible:ring-3",
              s.id === selected
                ? "bg-primary text-primary-foreground border-primary"
                : "hover:bg-accent",
            )}
          >
            <input
              type="radio"
              name={name}
              value={s.id}
              checked={s.id === selected}
              onChange={() => setSelected(s.id)}
              className="sr-only"
            />
            {s.title}
          </label>
        ))}
      </fieldset>
      {current ? (
        <div
          aria-live="polite"
          className="bg-accent text-accent-foreground flex flex-col gap-1.5 rounded-lg px-5 py-4"
        >
          <p className="text-base font-semibold tabular-nums">{current.main}</p>
          {current.second ? (
            <p className="text-muted-foreground text-sm tabular-nums">
              {current.second}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
