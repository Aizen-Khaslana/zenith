"use client";

import { useId } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type OpeningBalanceFieldProps = {
  value: string;
  onChange: (value: string) => void;
  /** Pesan V-14 bila isian tidak sah. */
  error: string | null;
};

/** Saldo Kas Awal, opsional, bawaan 0 (PRD 5.2 langkah 6). */
export function OpeningBalanceField({
  value,
  onChange,
  error,
}: OpeningBalanceFieldProps) {
  const id = useId();
  const hintId = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Saldo Kas Awal (opsional)</Label>
      <Input
        id={id}
        inputMode="numeric"
        placeholder="Rp0"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
        className="h-10"
      />
      <p id={hintId} className="text-muted-foreground text-xs">
        Uang yang dipegang sebelum transaksi pertama. Bila dikosongkan, saldo
        awal Rp0.
      </p>
      {error ? (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}
