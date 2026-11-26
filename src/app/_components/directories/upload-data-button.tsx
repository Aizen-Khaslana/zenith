import Link from "next/link";

import { Button } from "@/components/ui/button";

/** Tombol Unggah Data menuju impor direktori ini (PRD 5.3). */
export function UploadDataButton({ directoryId }: { directoryId: string }) {
  return (
    <Button
      nativeButton={false}
      render={
        <Link href={`/directories/${encodeURIComponent(directoryId)}/import`} />
      }
      className="h-10.5 min-w-37.5 rounded-sm text-[13px] font-semibold"
    >
      Unggah Data
    </Button>
  );
}
