import { UploadDataButton } from "@/app/_components/directories/upload-data-button";
import { PageHeader } from "@/components/page-header";

/** Judul Runway dan Prediksi (PRD 5.4, desain 05). */
export function HeaderSection({ directoryId }: { directoryId: string }) {
  return (
    <PageHeader
      title="Runway dan Prediksi"
      description="Ketahui berapa lama saldo Anda dapat bertahan."
      action={<UploadDataButton directoryId={directoryId} />}
    />
  );
}
