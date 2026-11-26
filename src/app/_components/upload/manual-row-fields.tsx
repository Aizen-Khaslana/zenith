"use client";

import { Trash2Icon } from "lucide-react";
import { useId } from "react";

import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EXPENSE_TIERS, TRANSACTION_TYPES } from "@/lib/domain/enums";
import { EXPENSE_TIER_LABELS } from "@/lib/format/labels";
import type {
  ManualField,
  ManualRow,
  ManualRowErrors,
} from "@/lib/import/manual-row";
import { cn } from "@/lib/utils";

const TYPE_LABELS = { PEMASUKAN: "Pemasukan", PENGELUARAN: "Pengeluaran" };

type ManualRowFieldsProps = {
  row: ManualRow;
  rowNumber: number;
  today: string;
  /** Pesan hanya untuk sel yang sudah disentuh atau setelah mencoba simpan. */
  errors: ManualRowErrors;
  onChange: (patch: Partial<ManualRow>) => void;
  onBlur: (field: ManualField) => void;
  onRemove: () => void;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="text-destructive text-xs">
      {message}
    </p>
  ) : null;
}

/**
 * Satu baris Input Manual. Layar sempit: kartu bertumpuk. Layar lebar: satu
 * baris berkolom (PRD 5.2 Input Manual).
 */
export function ManualRowFields({
  row,
  rowNumber,
  today,
  errors,
  onChange,
  onBlur,
  onRemove,
}: ManualRowFieldsProps) {
  const base = useId();
  const id = (field: ManualField) => `${base}-${field}`;
  const errorId = (field: ManualField) => `${base}-${field}-error`;
  const aria = (field: ManualField) => ({
    id: id(field),
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? errorId(field) : undefined,
    onBlur: () => onBlur(field),
  });
  const isIncome = row.type === "PEMASUKAN";

  return (
    <li className="border-border flex flex-col gap-3 rounded-xl border p-4 lg:grid lg:grid-cols-[2.5rem_9.5rem_minmax(0,1fr)_8.5rem_8.5rem_8.5rem_2.5rem] lg:items-start lg:gap-3 lg:rounded-none lg:border-0 lg:border-t lg:p-0 lg:pt-3">
      <div className="flex items-center justify-between lg:h-10">
        <span className="text-muted-foreground text-sm font-semibold tabular-nums">
          <span className="lg:sr-only">Baris </span>
          {rowNumber}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onRemove}
          aria-label={`Hapus baris ${rowNumber}`}
          className="lg:hidden"
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("date")} className="lg:sr-only">
          Tanggal
        </Label>
        <Input
          type="date"
          max={today}
          value={row.date}
          onChange={(e) => onChange({ date: e.target.value })}
          className="h-10"
          {...aria("date")}
        />
        <FieldError id={errorId("date")} message={errors.date} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("label")} className="lg:sr-only">
          Nama Transaksi
        </Label>
        <Input
          value={row.label}
          onChange={(e) => onChange({ label: e.target.value })}
          placeholder="Contoh: Makan siang"
          className="h-10"
          {...aria("label")}
        />
        <FieldError id={errorId("label")} message={errors.label} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("amount")} className="lg:sr-only">
          Nominal
        </Label>
        <Input
          inputMode="numeric"
          value={row.amount}
          onChange={(e) => onChange({ amount: e.target.value })}
          placeholder="Rp0"
          className="h-10"
          {...aria("amount")}
        />
        <FieldError id={errorId("amount")} message={errors.amount} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("type")} className="lg:sr-only">
          Tipe
        </Label>
        <NativeSelect
          value={row.type}
          onChange={(e) => {
            const type = e.target.value as ManualRow["type"];
            // Jenis dikosongkan saat Tipe menjadi Pemasukan (PRD 5.2).
            onChange(type === "PEMASUKAN" ? { type, tier: "" } : { type });
          }}
          {...aria("type")}
        >
          <option value="">Pilih tipe</option>
          {TRANSACTION_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABELS[t]}
            </option>
          ))}
        </NativeSelect>
        <FieldError id={errorId("type")} message={errors.type} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("tier")} className="lg:sr-only">
          Jenis Pengeluaran
        </Label>
        <NativeSelect
          value={isIncome ? "" : row.tier}
          disabled={isIncome}
          onChange={(e) =>
            onChange({ tier: e.target.value as ManualRow["tier"] })
          }
          {...aria("tier")}
        >
          <option value="">{isIncome ? "-" : "Pilih jenis"}</option>
          {EXPENSE_TIERS.map((t) => (
            <option key={t} value={t}>
              {EXPENSE_TIER_LABELS[t]}
            </option>
          ))}
        </NativeSelect>
        <FieldError id={errorId("tier")} message={errors.tier} />
      </div>
      <div className={cn("hidden lg:flex lg:h-10 lg:items-center")}>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onRemove}
          aria-label={`Hapus baris ${rowNumber}`}
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
