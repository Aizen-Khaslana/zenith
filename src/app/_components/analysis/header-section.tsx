import { UploadDataButton } from "@/app/_components/directories/upload-data-button";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

/**
 * Judul Analisis Keuangan dengan Unggah Data dan Ubah Saldo Kas Awal
 * (PRD 5.3). Ubah Saldo Kas Awal nonaktif sampai WP-09 (FT-06).
 */
export function HeaderSection({ directoryId }: { directoryId: string }) {
  return (
    <PageHeader
      title="Analisis Keuangan"
      description="Lihat lebih dalam ke mana uang Anda mengalir."
      action={
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            disabled
            className="h-10.5 rounded-sm text-[13px] font-semibold"
          >
            Ubah Saldo Kas Awal
          </Button>
          <UploadDataButton directoryId={directoryId} />
        </div>
      }
    />
  );
}
