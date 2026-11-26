import { PageHeader } from "@/components/page-header";

import { CreateDirectoryDialog } from "./create-directory-dialog";

/** Judul "Direktori" dan tombol Buat Baru (PRD 5.2, desain 03). */
export function HeaderSection() {
  return <PageHeader title="Direktori" action={<CreateDirectoryDialog />} />;
}
