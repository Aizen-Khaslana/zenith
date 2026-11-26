"use client";

import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_DIRECTORY_NAME_LENGTH } from "@/lib/config/constants";
import { directoryNameSchema } from "@/lib/schemas/directory";

function validate(value: string): string | null {
  const result = directoryNameSchema.safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? null);
}

/**
 * Dialog Buat Baru dengan validasi V-16 (PRD 5.2). SEMENTARA (K-88): tidak
 * menyimpan. WP-04 memanggil directory.create lalu membuka halaman impor.
 */
export function CreateDirectoryDialog() {
  const inputId = useId();
  const errorId = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const error = submitted ? validate(name) : null;

  function reset() {
    setName("");
    setSubmitted(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (validate(name) !== null) return;
    toast.info("Data contoh: direktori belum disimpan.");
    setOpen(false);
    reset();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger
        render={
          <Button className="h-10.5 min-w-37.5 rounded-sm text-[13px] font-semibold" />
        }
      >
        Buat Baru
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Buat direktori</DialogTitle>
            <DialogDescription>
              Beri nama untuk mengelompokkan data, misalnya per bulan atau per
              orang.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor={inputId}>Nama direktori</Label>
            <Input
              id={inputId}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={MAX_DIRECTORY_NAME_LENGTH * 2}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              autoComplete="off"
              autoFocus
            />
            {error ? (
              <p id={errorId} role="alert" className="text-destructive text-xs">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              Batal
            </DialogClose>
            <Button type="submit">Buat</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
