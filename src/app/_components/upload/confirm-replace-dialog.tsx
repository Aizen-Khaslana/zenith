"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type ConfirmReplaceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

/**
 * Konfirmasi timpa data direktori yang sudah berisi (PRD 5.2 langkah 6, K7).
 * Teks mengikuti K32: simulasi dan hasil AI terhapus lewat CASCADE.
 */
export function ConfirmReplaceDialog({
  open,
  onOpenChange,
  onConfirm,
}: ConfirmReplaceDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ganti data direktori?</DialogTitle>
          <DialogDescription>
            Data transaksi lama pada direktori ini diganti dengan data baru.
            Simulasi dan ringkasan AI lama dihapus, jadi analisis perlu dibuat
            ulang setelah data tersimpan.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>
            Batal
          </DialogClose>
          <Button type="button" onClick={onConfirm}>
            Ganti data
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
