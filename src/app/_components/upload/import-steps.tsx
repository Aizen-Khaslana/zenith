import { ArrowRightIcon } from "lucide-react";
import { Fragment } from "react";

import { cn } from "@/lib/utils";

const STEPS = ["Pilih berkas", "Validasi data", "Buka analisis"] as const;

export type ImportStep = 1 | 2 | 3;

/** Penunjuk langkah unggah (PRD 5.2 langkah 1). */
export function ImportSteps({ current }: { current: ImportStep }) {
  return (
    <ol
      aria-label="Langkah impor"
      className="bg-accent text-accent-foreground flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-5 py-3.5 text-sm"
    >
      {STEPS.map((title, index) => {
        const step = index + 1;
        const reached = step <= current;
        return (
          <Fragment key={title}>
            {index > 0 ? (
              <ArrowRightIcon
                aria-hidden="true"
                className={cn(
                  "size-4",
                  reached ? "text-accent-foreground" : "text-muted-foreground",
                )}
              />
            ) : null}
            <li
              aria-current={step === current ? "step" : undefined}
              className={cn(
                "flex items-center gap-2",
                reached ? "font-semibold" : "text-muted-foreground",
              )}
            >
              <span className="tabular-nums">{step}</span>
              {title}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
