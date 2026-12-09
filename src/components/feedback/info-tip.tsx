"use client";

import { InfoIcon } from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type InfoTipProps = {
  /** Nama tombol untuk pembaca layar, misalnya "Cara menghitung saldo cukup untuk". */
  label: string;
  /** Isi penjelasan: rumus atau metode (KD-8). */
  children: React.ReactNode;
  className?: string;
};

/**
 * Tombol ikon kecil yang membuka penjelasan rumus atau metode. Terbuka saat
 * diarahkan dan saat menerima fokus papan ketik (KD-8).
 */
export function InfoTip({ label, children, className }: InfoTipProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={label}
        className={cn(
          "focus-visible:ring-ring inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-80 transition hover:opacity-100 focus-visible:ring-2 focus-visible:outline-none",
          className,
        )}
      >
        <InfoIcon aria-hidden="true" className="size-4" />
      </TooltipTrigger>
      <TooltipContent className="max-w-72 text-sm leading-snug">
        {children}
      </TooltipContent>
    </Tooltip>
  );
}
