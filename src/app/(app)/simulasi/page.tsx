import { FolderPlusIcon, LockIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DirectoryBarSection } from "@/app/_components/dashboard/directory-bar-section";
import { ReverseSimulatorClient } from "@/app/_components/simulator/reverse-simulator-client";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { detectBoncos } from "@/lib/engine/boncos";
import { computeSafeLimit } from "@/lib/engine/safe-limit";
import { requireSession } from "@/server/better-auth/require-session";
import { db } from "@/server/db";
import {
  getDirectoryDetail,
  listUserDirectories,
} from "@/server/services/directory-service";
import {
  buildTemplateNarrative,
  parseStructuredNarrative,
} from "@/server/services/narrative-template";

type SimulasiPageProps = {
  searchParams: Promise<{ dir?: string | string[] }>;
};

export default async function SimulasiPage({
  searchParams,
}: SimulasiPageProps) {
  const session = await requireSession();
  const { dir } = await searchParams;

  const allDirs = await listUserDirectories(db, session.user.id);
  const withData = allDirs.filter((d) => d.batch !== null);
  const selected =
    typeof dir === "string"
      ? withData.find((d) => d.id === dir)
      : withData[0];

  if (typeof dir === "string" && !selected) {
    notFound();
  }

  const breadcrumb = <PageBreadcrumb items={[{ title: "Simulasi skenario" }]} />;

  if (!selected) {
    return (
      <div className="flex flex-col gap-6">
        {breadcrumb}
        <PageHeader
          title="Simulasi skenario"
          description="Evaluasi target barang impian atau pelunasan utang berdasarkan kondisi arus kas Anda."
        />
        <section className="bg-card border-border flex flex-col items-center gap-4 rounded-xl border px-6 py-14 text-center">
          <div className="bg-muted flex size-12 items-center justify-center rounded-full">
            <LockIcon className="text-muted-foreground size-5" />
          </div>
          <div className="max-w-md space-y-1.5">
            <h2 className="text-lg font-semibold">
              Simulasi membutuhkan dataset aktif
            </h2>
            <p className="text-muted-foreground text-sm">
              Unggah atau isi transaksi di Direktori data terlebih dahulu agar
              sistem dapat menghitung resep penghematan secara akurat.
            </p>
          </div>
          <Button
            nativeButton={false}
            render={<Link href="/direktori-data" />}
            className="gap-2 rounded-sm"
          >
            <FolderPlusIcon className="size-4" />
            Buka Direktori Data
          </Button>
        </section>
      </div>
    );
  }

  const detail = await getDirectoryDetail(db, session.user.id, selected.id);
  if (!detail.batch || !detail.analytics) notFound();

  const engineTrx = detail.transactions.map((t) => ({
    date: t.trxDate,
    label: t.label,
    amount: t.amount,
    type: t.type,
    expense_tier: t.expenseTier,
    income_source: t.incomeSource,
  }));

  const analytics = {
    ...detail.analytics,
    rowCount: detail.batch.rowCount,
    periodStart: detail.batch.periodStart,
    periodEnd: detail.batch.periodEnd,
    dayCount: detail.batch.dayCount,
    activeDayCount: detail.batch.activeDayCount,
  };

  const boncos = detectBoncos(engineTrx);
  const safeLimit = computeSafeLimit({
    periodEnd: analytics.periodEnd,
    currentBalance: analytics.currentBalance,
    totalExpense: analytics.totalExpense,
    expensePrimer: analytics.expensePrimer,
    expenseSekunder: analytics.expenseSekunder,
    expenseTersier: analytics.expenseTersier,
  });
  const parsedNarrative =
    parseStructuredNarrative(detail.aiFeedback?.narrative) ??
    buildTemplateNarrative(analytics, boncos, safeLimit);

  return (
    <div className="flex flex-col gap-6">
      {breadcrumb}
      <PageHeader
        title="Simulasi skenario"
        description="Hitung kelayakan target dan resep pemangkasan kategori tanpa mengganggu kebutuhan Primer."
      />
      <DirectoryBarSection
        basePath="/simulasi"
        active={{
          id: detail.directory.id,
          name: detail.directory.name,
          periodStart: detail.batch.periodStart,
          periodEnd: detail.batch.periodEnd,
          rowCount: detail.batch.rowCount,
        }}
        options={withData.map((d) => ({ id: d.id, name: d.name }))}
      />
      <ReverseSimulatorClient
        key={detail.directory.id}
        directoryId={detail.directory.id}
        directoryName={detail.directory.name}
        periodStart={detail.batch.periodStart}
        periodEnd={detail.batch.periodEnd}
        healthStatus={analytics.healthStatus}
        summaryNote={parsedNarrative.dashboard_summary}
        base={{
          totalIncome: analytics.totalIncome,
          totalExpense: analytics.totalExpense,
          expenseSekunder: analytics.expenseSekunder,
          expenseTersier: analytics.expenseTersier,
          currentBalance: analytics.currentBalance,
          dayCount: detail.batch.dayCount,
        }}
        initialSimulation={
          detail.simulation
            ? {
                title: detail.simulation.title,
                scenarioType: detail.simulation.scenarioType,
                targetAmount: detail.simulation.targetAmount,
              }
            : null
        }
      />
    </div>
  );
}
