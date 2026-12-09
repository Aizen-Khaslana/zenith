"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AiConsent } from "@/server/services/narrative-service";
import { api } from "@/trpc/react";

type ConsentContextValue = {
  consent: AiConsent | null;
  /** false bila kolom persetujuan belum dimigrasikan. */
  available: boolean;
  /** Membuka dialog K10. `onGranted` dipanggil setelah pengguna menekan Aktifkan. */
  requestConsent: (onGranted?: () => void) => void;
  /** Mengubah persetujuan tanpa dialog (tautan "Matikan ringkasan AI"). */
  setConsent: (consent: AiConsent) => Promise<void>;
  pending: boolean;
};

const ConsentContext = createContext<ConsentContextValue | null>(null);

export function useAiConsent(): ConsentContextValue {
  const value = useContext(ConsentContext);
  if (!value) throw new Error("useAiConsent dipakai di luar AiConsentProvider");
  return value;
}

// Dialog otomatis hanya sekali per sesi browser bila ditutup tanpa keputusan.
const DISMISSED_KEY = "zenith.aiConsentDismissed";

/** Persetujuan ringkasan AI satu kali per akun (docs/KEPUTUSAN.md K10). */
export function AiConsentProvider({
  initialConsent,
  available,
  children,
}: {
  initialConsent: AiConsent | null;
  available: boolean;
  children: React.ReactNode;
}) {
  const [consent, setConsentState] = useState(initialConsent);
  const [open, setOpen] = useState(false);
  const afterGrant = useRef<(() => void) | null>(null);
  const mutation = api.account.setAiConsent.useMutation();

  // Dibuka setelah hidrasi agar markup server dan klien sama.
  useEffect(() => {
    if (!available || initialConsent !== null) return;
    if (window.sessionStorage.getItem(DISMISSED_KEY) !== null) return;
    setOpen(true);
  }, [available, initialConsent]);

  const setConsent = useCallback(
    async (next: AiConsent) => {
      try {
        await mutation.mutateAsync({ consent: next });
        setConsentState(next);
      } catch {
        toast.error("Pengaturan ringkasan AI belum tersimpan. Coba lagi.");
        throw new Error("consent");
      }
    },
    [mutation],
  );

  const requestConsent = useCallback((onGranted?: () => void) => {
    afterGrant.current = onGranted ?? null;
    setOpen(true);
  }, []);

  const decide = async (next: AiConsent) => {
    try {
      await setConsent(next);
    } catch {
      return;
    }
    setOpen(false);
    if (next === "GRANTED") {
      afterGrant.current?.();
    }
    afterGrant.current = null;
  };

  const onOpenChange = (next: boolean) => {
    if (!next) {
      window.sessionStorage.setItem(DISMISSED_KEY, "1");
      afterGrant.current = null;
    }
    setOpen(next);
  };

  const value = useMemo(
    () => ({
      consent,
      available,
      requestConsent,
      setConsent,
      pending: mutation.isPending,
    }),
    [consent, available, requestConsent, setConsent, mutation.isPending],
  );

  return (
    <ConsentContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aktifkan ringkasan AI?</DialogTitle>
            <DialogDescription>
              Zenith memakai Google Gemini untuk menulis ringkasan dan saran
              dari data keuangan Anda. Anda bisa mengubahnya kapan saja.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => void decide("DECLINED")}
            >
              Nanti saja
            </Button>
            <Button
              type="button"
              disabled={mutation.isPending}
              onClick={() => void decide("GRANTED")}
            >
              Aktifkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConsentContext.Provider>
  );
}
