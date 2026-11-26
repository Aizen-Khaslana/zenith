"use client";

import { useState } from "react";
import { toast } from "sonner";

const NOT_SAVED = "Data contoh: data belum disimpan.";

/**
 * SEMENTARA (K-88): tombol simpan hanya menampilkan toast. Direktori yang
 * sudah berisi data meminta konfirmasi timpa lebih dulu (PRD 5.2 langkah 6).
 */
export function useSaveNotice(hasData: boolean) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const notify = () => toast.info(NOT_SAVED);
  return {
    confirmOpen,
    setConfirmOpen,
    requestSave: () => (hasData ? setConfirmOpen(true) : notify()),
    confirm: () => {
      setConfirmOpen(false);
      notify();
    },
  };
}
