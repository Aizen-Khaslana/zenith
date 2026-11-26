import { UploadDataButton } from "@/app/_components/directories/upload-data-button";
import { PageHeader } from "@/components/page-header";

/** Judul Simulasi Skenario (PRD 5.5, gaya desain 06). */
export function HeaderSection({ directoryId }: { directoryId: string }) {
  return (
    <PageHeader
      title="Simulasi Skenario"
      description="Uji rencana Anda sebelum mengambil keputusan."
      action={<UploadDataButton directoryId={directoryId} />}
    />
  );
}
