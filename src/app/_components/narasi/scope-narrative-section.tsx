"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import type { AnalisisOutput, RunwayOutput } from "@/lib/ai/schema";
import type { NarrativeView } from "@/server/services/narrative-service";
import { api } from "@/trpc/react";

import { useAiConsent } from "./ai-consent";
import { NarrativeSourceBadge, narrativeStatusText } from "./narrative-parts";
import { NarrativeText } from "./narrative-text";

type TabScope = "ANALISIS" | "RUNWAY";

const TITLES: Record<TabScope, string> = {
  ANALISIS: "Ringkasan analisis",
  RUNWAY: "Ringkasan umur saldo",
};

function AnalisisContent({ content }: { content: AnalisisOutput }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-base/7">
        <NarrativeText text={content.ringkasan} />
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {content.temuan.map((t, i) => (
          <div
            key={i}
            className="bg-muted/60 flex flex-col gap-1 rounded-lg p-4"
          >
            <h3 className="text-sm font-semibold">
              <NarrativeText text={t.judul} />
            </h3>
            <p className="text-muted-foreground text-sm">
              <NarrativeText text={t.detail} />
            </p>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Rekomendasi</h3>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
          {content.rekomendasi.map((r, i) => (
            <li key={i}>
              <NarrativeText text={r.aksi} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function RunwayContent({
  content,
  riskExplanation,
}: {
  content: RunwayOutput;
  riskExplanation: string | null;
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-base/7">
        <NarrativeText text={content.ringkasan} />
      </p>
      {riskExplanation ? (
        <p className="text-muted-foreground text-sm">
          <NarrativeText text={riskExplanation} />
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Langkah menjaga saldo</h3>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
          {content.langkah.map((l, i) => (
            <li key={i}>
              <NarrativeText text={l.aksi} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/**
 * Narasi tab Analisis Keuangan dan Runway dengan tombol "Generate analisis"
 * (K9, K11). Tanpa persetujuan, tombol membuka dialog persetujuan (K10).
 */
export function ScopeNarrativeSection<S extends TabScope>({
  directoryId,
  scope,
  initial,
  aside,
}: {
  directoryId: string;
  scope: S;
  initial: NarrativeView<S>;
  /** Elemen tambahan di baris judul, misalnya chip risiko. */
  aside?: React.ReactNode;
}) {
  const { consent, available, requestConsent } = useAiConsent();
  const [view, setView] = useState<NarrativeView<S>>(initial);
  const [cooling, setCooling] = useState(
    initial.status === "COOLDOWN" && initial.retryAt !== null,
  );
  const router = useRouter();
  // K35: onSuccess di opsi useMutation tetap berjalan walau panel tab sudah
  // dilepas. router.refresh() memperbarui props `initial` dari server, jadi
  // panel yang dipasang ulang tidak lagi menampilkan narasi lama.
  const generate = api.narrative.generate.useMutation({
    onSuccess: (next) => {
      const refresh = next.status !== view.status || next.status === "DONE";
      setView(next as NarrativeView<S>);
      if (refresh) router.refresh();
    },
  });
  const utils = api.useUtils();

  // Bila persetujuan dicabut, hasil Gemini diganti template dari server.
  useEffect(() => {
    if (consent === "GRANTED" || view.source !== "GEMINI") return;
    let active = true;
    void utils.client.narrative.get
      .query({ directoryId, scope })
      .then((next) => {
        if (active) setView(next as NarrativeView<S>);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [consent, view.source, directoryId, scope, utils]);

  // Tombol aktif lagi saat jeda coba ulang selesai (K12).
  useEffect(() => {
    if (view.status !== "COOLDOWN" || view.retryAt === null) {
      setCooling(false);
      return;
    }
    const wait = view.retryAt - Date.now();
    if (wait <= 0) {
      setCooling(false);
      return;
    }
    setCooling(true);
    const timer = setTimeout(() => setCooling(false), wait);
    return () => clearTimeout(timer);
  }, [view.status, view.retryAt]);

  const run = () => generate.mutate({ directoryId, scope });

  const onClick = () => {
    if (consent !== "GRANTED") {
      requestConsent(run);
      return;
    }
    run();
  };

  const done = view.status === "DONE" && consent === "GRANTED";
  const unavailable =
    !available || (view.status === "UNAVAILABLE" && consent === "GRANTED");
  const pending = generate.isPending;
  const statusText = done
    ? null
    : narrativeStatusText(view, { failedRequest: generate.isError });

  return (
    <section
      aria-busy={pending}
      className="bg-card border-border flex flex-col gap-4 rounded-xl border p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold">{TITLES[scope]}</h2>
          <NarrativeSourceBadge source={view.source} />
          {aside}
        </div>
        {/* K29 (revisi): setelah dibuat, tombol disembunyikan tanpa teks
            pengganti. Muncul lagi saat hash berbeda (status bukan DONE). */}
        {done ? null : (
          <Button
            type="button"
            onClick={onClick}
            disabled={pending || unavailable || cooling}
            className="min-h-11 gap-2 sm:min-h-9"
          >
            {pending ? (
              <LoaderCircleIcon
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : null}
            {pending ? "Membuat analisis" : "Generate analisis"}
          </Button>
        )}
      </div>

      {scope === "ANALISIS" ? (
        <AnalisisContent content={view.content as AnalisisOutput} />
      ) : (
        <RunwayContent
          content={view.content as RunwayOutput}
          riskExplanation={view.riskExplanation}
        />
      )}

      {statusText ? (
        <p role="status" className="text-muted-foreground text-xs">
          {statusText}
        </p>
      ) : null}
    </section>
  );
}
