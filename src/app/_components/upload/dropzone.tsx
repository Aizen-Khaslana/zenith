"use client";

import { UploadIcon } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";

import { Button } from "@/components/ui/button";
import { UPLOAD_EXTENSIONS } from "@/lib/import/file-check";
import { cn } from "@/lib/utils";

/** Area tarik dan lepas dengan tombol Pilih berkas (PRD 5.2 langkah 2). */
export function Dropzone({ onFile }: { onFile: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    // Hanya berkas pertama yang dipakai bila beberapa berkas dilepas.
    const file = event.dataTransfer.files[0];
    if (file) onFile(file);
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors sm:px-6 sm:py-10",
        dragging ? "border-ring bg-accent" : "border-border",
      )}
    >
      <UploadIcon
        aria-hidden="true"
        className="text-brand-accent-strong size-7"
      />
      <p className="text-base font-semibold">Tarik dan lepas berkas di sini</p>
      <p className="text-muted-foreground text-xs">
        .xlsx, .xls, .csv · Maks. 5 MB · 5.000 transaksi
      </p>
      <Button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="h-10.5 min-w-37.5 rounded-sm text-[13px] font-semibold"
      >
        Pilih berkas
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={UPLOAD_EXTENSIONS.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          // Agar memilih berkas yang sama lagi tetap memicu onChange.
          event.target.value = "";
        }}
      />
    </div>
  );
}
