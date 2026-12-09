"use client";

import { Popover } from "@base-ui/react/popover";
import { InfoIcon } from "lucide-react";

import {
  INFO_TIP_HOVER_DELAY_MS,
  INFO_TIP_SIDE_OFFSET_PX,
  INFO_TIP_VIEWPORT_MARGIN_PX,
} from "@/lib/config/display";
import { cn } from "@/lib/utils";

type InfoTipProps = {
  /** Nama tombol untuk pembaca layar, misalnya "Cara menghitung saldo cukup untuk". */
  label: string;
  /** Isi penjelasan: rumus atau metode (KD-8). */
  children: React.ReactNode;
  className?: string;
};

/**
 * Tombol ikon kecil yang membuka penjelasan rumus atau metode (KD-8, K32).
 * Popover Base UI: terbuka dengan klik, sentuhan, Enter, atau Spasi, dan
 * juga saat diarahkan penunjuk. Tertutup dengan Escape atau klik di luar,
 * lalu fokus kembali ke tombol. Tooltip lama tidak dapat dibuka dengan
 * sentuhan.
 */
export function InfoTip({ label, children, className }: InfoTipProps) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={INFO_TIP_HOVER_DELAY_MS}
        aria-label={label}
        className={cn(
          // Ikon 24px, area sentuh 44px di ponsel lewat pseudo-elemen agar
          // tata letak kartu tidak bergeser (KD-17).
          "focus-visible:ring-ring relative inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-80 transition after:absolute after:-inset-2.5 hover:opacity-100 focus-visible:ring-2 focus-visible:outline-none data-popup-open:opacity-100 md:after:inset-0",
          className,
        )}
      >
        <InfoIcon aria-hidden="true" className="size-4" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          sideOffset={INFO_TIP_SIDE_OFFSET_PX}
          collisionPadding={INFO_TIP_VIEWPORT_MARGIN_PX}
          className="isolate z-50"
        >
          <Popover.Popup className="bg-foreground text-background data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 max-w-[min(18rem,var(--available-width))] origin-(--transform-origin) rounded-md px-3 py-2 text-sm leading-snug shadow-md outline-none">
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
