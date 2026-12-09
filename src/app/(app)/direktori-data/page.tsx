import { PlusIcon, UploadIcon } from "lucide-react";
import Link from "next/link";

import { DirectoryGrid } from "@/app/_components/direktori/directory-grid";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/server/better-auth/require-session";
import { api } from "@/trpc/server";

export default async function DirektoriDataPage() {
  await requireSession();
  const dirs = await api.directory.list();

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb items={[{ title: "Direktori data" }]} />
      <PageHeader
        title="Direktori data"
        description="Kelola direktori keuangan Anda. Klik kartu untuk mengedit data transaksinya."
        action={
          dirs.length > 0 ? (
            <Button
              nativeButton={false}
              render={<Link href="/direktori-data/sheets" />}
              className="gap-1.5 rounded-sm text-sm font-semibold"
            >
              <PlusIcon className="size-4" />
              Direktori baru
            </Button>
          ) : undefined
        }
      />

      {dirs.length === 0 ? (
        <section className="bg-card border-border flex flex-col gap-6 rounded-xl border p-8">
          <div className="max-w-lg space-y-1.5">
            <h2 className="text-lg font-semibold">
              Mulai dalam 3 langkah mudah
            </h2>
            <p className="text-muted-foreground text-sm">
              Belum ada direktori tersimpan. Buat direktori pertama Anda untuk
              membuka diagnosis Dashboard dan Simulasi skenario.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="bg-muted/50 rounded-lg p-4">
              <span className="text-status-sehat text-sm font-semibold">
                Langkah 1
              </span>
              <p className="mt-1 text-sm font-semibold">Buat direktori baru</p>
              <p className="text-muted-foreground mt-1 text-sm">
                Beri nama direktori dan pilih tema kartu sesuai kebutuhan Anda.
              </p>
            </div>
            <div className="bg-muted/50 rounded-lg p-4">
              <span className="text-status-sehat text-sm font-semibold">
                Langkah 2
              </span>
              <p className="mt-1 text-sm font-semibold">
                Isi Manual atau Unggah
              </p>
              <p className="text-muted-foreground mt-1 text-sm">
                Ketik langsung di editor Spreadsheet atau unggah berkas
                Excel/CSV.
              </p>
            </div>
            <div className="bg-muted/50 rounded-lg p-4">
              <span className="text-status-sehat text-sm font-semibold">
                Langkah 3
              </span>
              <p className="mt-1 text-sm font-semibold">
                Analisis &amp; Simulasi
              </p>
              <p className="text-muted-foreground mt-1 text-sm">
                Lihat status kesehatan, deteksi boncos, runway, dan simulasi
                target.
              </p>
            </div>
          </div>
          <div>
            <Button
              nativeButton={false}
              render={<Link href="/direktori-data/sheets" />}
              className="gap-2 rounded-sm"
            >
              <UploadIcon className="size-4" />
              Buat direktori pertama
            </Button>
          </div>
        </section>
      ) : (
        <DirectoryGrid
          items={dirs.map((d) => ({
            id: d.id,
            name: d.name,
            updatedAtIso: d.updatedAt.toISOString(),
            batch: d.batch
              ? {
                  fileName: d.batch.fileName,
                  cardTheme: d.batch.cardTheme,
                  rowCount: d.batch.rowCount,
                  periodStart: d.batch.periodStart,
                  periodEnd: d.batch.periodEnd,
                }
              : null,
            analytics: d.analytics
              ? {
                  healthStatus: d.analytics.healthStatus,
                  currentBalance: d.analytics.currentBalance,
                  isSaldoSekarat: d.analytics.isSaldoSekarat,
                  sekaratReason: d.analytics.sekaratReason,
                }
              : null,
          }))}
        />
      )}
    </div>
  );
}
