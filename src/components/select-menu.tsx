"use client";

import { ChevronDownIcon } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type SelectMenuOption<V extends string> = { value: V; label: string };

type SelectMenuProps<V extends string> = {
  value: V;
  onValueChange: (value: V) => void;
  options: readonly SelectMenuOption<V>[];
  /** Judul kecil di atas daftar pilihan, seperti "Direktori berisi data". */
  menuLabel?: string;
  /** Nama aksesibel bila tidak ada <Label htmlFor>. */
  "aria-label"?: string;
  id?: string;
  /**
   * field: kotak bergaris seperti Input, untuk formulir.
   * inline: tombol teks seperti "Ganti direktori", untuk bar filter.
   */
  variant?: "field" | "inline";
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
};

const TRIGGER = {
  field:
    "border-input bg-card h-10 w-full min-w-0 justify-between rounded-lg border px-2.5 text-sm",
  inline: "hover:bg-accent h-9 gap-2 rounded-md px-2 text-sm font-medium",
} as const;

/**
 * Dropdown bersama (docs/KEPUTUSAN.md K17). Menu memakai gaya dropdown
 * "Ganti direktori" (DirectoryBarSection): label grup, butir dengan tanda
 * centang pada pilihan aktif, dan navigasi panah serta Escape dari Base UI.
 */
export function SelectMenu<V extends string>({
  value,
  onValueChange,
  options,
  menuLabel,
  id,
  variant = "field",
  invalid,
  disabled,
  className,
  ...aria
}: SelectMenuProps<V>) {
  const current = options.find((o) => o.value === value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        id={id}
        disabled={disabled}
        aria-label={aria["aria-label"]}
        aria-invalid={invalid ? true : undefined}
        className={cn(
          "focus-visible:ring-ring/50 aria-invalid:border-destructive inline-flex cursor-pointer items-center gap-2 outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50",
          TRIGGER[variant],
          className,
        )}
      >
        <span className="truncate">{current?.label ?? "Pilih"}</span>
        <ChevronDownIcon
          aria-hidden="true"
          className="text-muted-foreground size-4 shrink-0"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={variant === "inline" ? "end" : "start"}
        className={variant === "inline" ? "w-auto min-w-48" : undefined}
      >
        <DropdownMenuGroup>
          {menuLabel ? (
            <DropdownMenuLabel>{menuLabel}</DropdownMenuLabel>
          ) : null}
          <DropdownMenuRadioGroup
            value={value}
            onValueChange={(next) => onValueChange(next as V)}
          >
            {options.map((option) => (
              <DropdownMenuRadioItem
                key={option.value}
                value={option.value}
                className="cursor-pointer py-1.5"
              >
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
