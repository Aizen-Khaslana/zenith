import { notFound } from "next/navigation";

import {
  SheetsEditor,
  type SheetRowState,
} from "@/app/_components/sheets/sheets-editor";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { jakartaToday } from "@/lib/date/calendar";
import { requireSession } from "@/server/better-auth/require-session";
import { db } from "@/server/db";
import { getDirectoryDetail } from "@/server/services/directory-service";

type PageProps = { params: Promise<{ id: string }> };

export default async function EditSheetsPage({ params }: PageProps) {
  const session = await requireSession();
  const { id } = await params;

  let detail;
  try {
    detail = await getDirectoryDetail(db, session.user.id, id);
  } catch {
    notFound();
  }

  const today = jakartaToday(new Date());
  const initialRows: SheetRowState[] = detail.transactions.map((t) => ({
    id: t.id,
    date: t.trxDate,
    label: t.label,
    amount: String(t.amount),
    type: t.type,
    expense_tier: t.expenseTier ?? "",
    income_source: t.incomeSource ?? "",
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb
        items={[
          { title: "Direktori data", href: "/direktori-data" },
          { title: detail.directory.name },
          { title: "Sheets" },
        ]}
      />
      <PageHeader
        title={`Edit Sheets: ${detail.directory.name}`}
        description="Perbarui transaksi, saldo awal, atau ganti tema kartu dataset ini."
      />
      <SheetsEditor
        today={today}
        directoryId={detail.directory.id}
        initialName={detail.directory.name}
        initialTheme={detail.batch?.cardTheme ?? "daily"}
        initialOpeningBalance={detail.batch?.openingBalance ?? 0}
        initialRows={initialRows}
        hasExistingBatch={detail.batch !== null}
      />
    </div>
  );
}
