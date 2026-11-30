import { SheetsEditor } from "@/app/_components/sheets/sheets-editor";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { jakartaToday } from "@/lib/date/calendar";
import { requireSession } from "@/server/better-auth/require-session";

export default async function NewSheetsPage() {
  await requireSession();
  const today = jakartaToday(new Date());

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb
        items={[
          { title: "Direktori data", href: "/direktori-data" },
          { title: "Sheets Baru" },
        ]}
      />
      <PageHeader
        title="Sheets Baru"
        description="Isi transaksi langsung di editor Spreadsheet atau unggah berkas Excel/CSV."
      />
      <SheetsEditor today={today} />
    </div>
  );
}
