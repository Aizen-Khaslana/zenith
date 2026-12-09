"use client";

import { useLayoutEffect, useRef } from "react";

import { Input } from "@/components/ui/input";
import {
  applyNominalEdit,
  digitsToValue,
  formatNominalValue,
} from "@/lib/format/nominal-input";
import { cn } from "@/lib/utils";

type NominalInputProps = Omit<
  React.ComponentProps<typeof Input>,
  "value" | "defaultValue" | "onChange" | "type" | "inputMode"
> & {
  /** Nilai Rupiah bilangan bulat, null bila kosong. */
  value: number | null;
  onValueChange: (value: number | null) => void;
};

/**
 * Masukan nominal Rupiah dengan pemisah ribuan saat diketik (KD-5). Nilai keluar
 * berupa angka biasa, tampilan berupa "3.000.000". Dipakai ulang di Sheets
 * (KD-23).
 */
export function NominalInput({
  value,
  onValueChange,
  className,
  ...props
}: NominalInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const display = formatNominalValue(value);

  // Kursor dikembalikan setelah tampilan diformat ulang, agar mengetik di
  // tengah angka tidak melompat ke ujung.
  useLayoutEffect(() => {
    const el = ref.current;
    const caret = pendingCaret.current;
    if (!el || caret === null || document.activeElement !== el) return;
    pendingCaret.current = null;
    el.setSelectionRange(caret, caret);
  });

  return (
    <Input
      {...props}
      ref={ref}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={display}
      className={cn("tabular-nums", className)}
      onChange={(e) => {
        const el = e.currentTarget;
        const inputType = (e.nativeEvent as InputEvent).inputType ?? "";
        const result = applyNominalEdit({
          raw: el.value,
          caret: el.selectionStart ?? el.value.length,
          previous: display,
          deleteDirection: inputType.startsWith("deleteContentBackward")
            ? "backward"
            : inputType.startsWith("deleteContentForward")
              ? "forward"
              : undefined,
        });
        if (!result) {
          // Melebihi batas digit: tampilan lama dipertahankan.
          pendingCaret.current = Math.max(
            0,
            (el.selectionStart ?? display.length) -
              (el.value.length - display.length),
          );
          el.value = display;
          el.setSelectionRange(pendingCaret.current, pendingCaret.current);
          return;
        }
        pendingCaret.current = result.caret;
        const next = digitsToValue(result.digits);
        if (next === value) {
          // Nilai sama (misalnya huruf diabaikan): React tidak merender ulang,
          // jadi tampilan dan kursor dipulihkan langsung.
          el.value = result.display;
          el.setSelectionRange(result.caret, result.caret);
          return;
        }
        onValueChange(next);
      }}
    />
  );
}
