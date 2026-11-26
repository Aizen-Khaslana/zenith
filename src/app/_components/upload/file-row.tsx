import { FileSpreadsheetIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

type FileRowProps = {
  name: string;
  detail: string;
  onRemove: () => void;
  removeLabel: string;
};

/** Baris berkas terpilih dengan tombol batal (PRD 5.2 langkah 3). */
export function FileRow({ name, detail, onRemove, removeLabel }: FileRowProps) {
  return (
    <div className="bg-accent text-accent-foreground flex items-center gap-3 rounded-lg px-4 py-3">
      <FileSpreadsheetIcon
        aria-hidden="true"
        className="text-brand-accent-strong size-5 shrink-0"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold">{name}</span>
        <span className="text-muted-foreground text-xs">{detail}</span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onRemove}
        aria-label={removeLabel}
      >
        <XIcon aria-hidden="true" />
      </Button>
    </div>
  );
}
