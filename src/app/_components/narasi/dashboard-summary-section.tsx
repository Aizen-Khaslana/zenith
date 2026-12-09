"use client";

import {
  HourglassIcon,
  PiggyBankIcon,
  TrendingUpIcon,
  TriangleAlertIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import type { DashboardOutput, PointIcon } from "@/lib/ai/schema";
import { cn } from "@/lib/utils";
import type { NarrativeView } from "@/server/services/narrative-service";
import { api } from "@/trpc/react";

import { useAiConsent } from "./ai-consent";
import { NarrativeSourceBadge, narrativeStatusText } from "./narrative-parts";
import { NarrativeText } from "./narrative-text";

// Ikon dipilih menurut isi poin: dompet untuk nominal, jam pasir untuk umur
// saldo, segitiga untuk peringatan, grafik naik untuk tren, celengan untuk hemat.
const POINT_ICONS: Record<PointIcon, LucideIcon> = {
  UANG: WalletIcon,
  RUNWAY: HourglassIcon,
  PERINGATAN: TriangleAlertIcon,
  TREN: TrendingUpIcon,
  HEMAT: PiggyBankIcon,
};

type DashboardView = NarrativeView<"DASHBOARD">;

/**
 * Kartu Ringkasan AI di tab Ringkasan (K9). narrative.ensure dipanggil sekali
 * per pemuatan bila pengguna sudah setuju; selama proses, template tampil.
 */
export function DashboardSummarySection({
  directoryId,
  initial,
}: {
  directoryId: string;
  initial: DashboardView;
}) {
  const { consent, available, requestConsent, setConsent, pending } =
    useAiConsent();
  const [view, setView] = useState(initial);
  const router = useRouter();
  // K35: onSuccess di opsi useMutation tetap berjalan walau tab sudah
  // dilepas; router.refresh() memperbarui props `initial` dari server.
  const ensure = api.narrative.ensure.useMutation({
    onSuccess: (next) => {
      const refresh = next.status !== view.status || next.status === "DONE";
      setView(next);
      if (refresh) router.refresh();
    },
  });
  const utils = api.useUtils();
  const started = useRef<string | null>(null);

  // Setelah dimatikan, hasil Gemini tidak lagi ditampilkan: muat ulang template.
  const turnOff = async () => {
    try {
      await setConsent("DECLINED");
    } catch {
      return;
    }
    started.current = null;
    const next = await utils.client.narrative.get
      .query({ directoryId, scope: "DASHBOARD" })
      .catch(() => null);
    if (next) setView(next as DashboardView);
  };

  const run = useCallback(() => {
    ensure.mutate({ directoryId });
  }, [directoryId, ensure]);

  // Ref mencegah panggilan ganda saat React Strict Mode menjalankan efek dua kali.
  useEffect(() => {
    if (consent !== "GRANTED" || view.status === "DONE") return;
    if (view.status === "UNAVAILABLE" && view.consent === "GRANTED") return;
    if (view.status === "COOLDOWN") return;
    if (started.current === directoryId) return;
    started.current = directoryId;
    run();
  }, [consent, directoryId, run, view.status, view.consent]);

  const content: DashboardOutput = view.content;
  const loading = ensure.isPending;
  const statusText = narrativeStatusText(view, {
    failedRequest: ensure.isError,
  });

  return (
    <section
      aria-busy={loading}
      className="from-secondary via-card to-secondary border-border flex flex-col gap-4 rounded-xl border bg-gradient-to-br p-6 shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-muted-foreground text-sm font-medium">
          Ringkasan arus kas
        </h2>
        <NarrativeSourceBadge source={view.source} />
      </div>

      {/* Rancangan 6 (B2.1): judul 22px/28px. Judul terpanjang 80 karakter
          kira-kira tiga baris di 1024px dan dua baris di 1280px ke atas. */}
      <p className="text-foreground text-[22px]/7 font-semibold text-balance">
        <NarrativeText text={content.judul} />
      </p>

      {/* B2.1 T3: poin tanpa kotak latar; ikon dan jarak tetap. */}
      <ul className="flex flex-col gap-3">
        {content.poin.map((point, i) => {
          const Icon = POINT_ICONS[point.ikon];
          return (
            <li
              key={`${point.ikon}-${i}`}
              className="flex items-start gap-2.5 text-sm/6"
            >
              <Icon
                aria-hidden="true"
                className={cn(
                  "mt-1 size-4 shrink-0",
                  point.ikon === "PERINGATAN"
                    ? "text-status-rawan"
                    : "text-brand-accent-strong",
                )}
              />
              <span>
                <NarrativeText text={point.teks} />
              </span>
            </li>
          );
        })}
      </ul>

      <p className="text-sm">
        <span className="font-semibold">Saran hari ini: </span>
        <NarrativeText text={content.saran} />
      </p>

      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {loading ? (
          <span role="status">Menyiapkan ringkasan AI...</span>
        ) : statusText ? (
          <span role="status">{statusText}</span>
        ) : null}
        {ensure.isError && !loading ? (
          <button
            type="button"
            onClick={run}
            className="text-brand-accent-strong cursor-pointer font-medium underline-offset-2 hover:underline"
          >
            Coba lagi
          </button>
        ) : null}
        {available && consent !== "GRANTED" ? (
          <button
            type="button"
            onClick={() => requestConsent()}
            className="text-brand-accent-strong cursor-pointer font-medium underline-offset-2 hover:underline"
          >
            Aktifkan ringkasan AI
          </button>
        ) : null}
        {available && consent === "GRANTED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void turnOff()}
            className="cursor-pointer underline-offset-2 hover:underline disabled:cursor-not-allowed"
          >
            Matikan ringkasan AI
          </button>
        ) : null}
      </div>
    </section>
  );
}
