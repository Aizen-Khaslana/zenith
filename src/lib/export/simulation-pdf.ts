// Generator Laporan PDF Simulasi Skenario di client-side (Master Spec 2.D).
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

import type { HealthStatus, ScenarioType } from "@/lib/domain/enums";
import type { ReverseSimulationResult } from "@/lib/engine/reverse-simulation";
import { formatDateRange } from "@/lib/format/date";
import {
  SCENARIO_TYPE_LABELS,
  healthStatusBadgeLabel,
} from "@/lib/format/labels";
import { formatRupiah } from "@/lib/format/rupiah";

export type SimulationPdfPayload = {
  directoryName: string;
  periodStart: string;
  periodEnd: string;
  currentBalance: number;
  healthStatus: HealthStatus;
  targetTitle: string;
  scenarioType: ScenarioType;
  targetAmount: number;
  targetDays: number;
  result: ReverseSimulationResult;
  summaryNote: string;
};

const VERDICT_LABEL: Record<ReverseSimulationResult["verdict"], string> = {
  REALISTIS: "Realistis (Tercapai tanpa pemangkasan)",
  PERLU_HEMAT: "Perlu Penghematan (Tercapai dengan pemangkasan)",
  TIDAK_REALISTIS: "Tidak Realistis dengan batas pemangkasan saat ini",
};

export function downloadSimulationPdf(data: SimulationPdfPayload) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });

  doc.setFontSize(18);
  doc.setTextColor(16, 43, 32);
  doc.text("Zenith: Laporan Simulasi Skenario", 40, 48);

  doc.setFontSize(10);
  doc.setTextColor(91, 107, 98);
  doc.text(
    `Dataset: ${data.directoryName} (${formatDateRange(data.periodStart, data.periodEnd)})`,
    40,
    68,
  );
  doc.text(
    `Saldo Saat Ini: ${formatRupiah(data.currentBalance)} · Status Kesehatan: ${healthStatusBadgeLabel(data.healthStatus)}`,
    40,
    84,
  );

  autoTable(doc, {
    startY: 104,
    head: [["Parameter Target", "Nilai"]],
    body: [
      ["Nama Target", data.targetTitle],
      ["Jenis Skenario", SCENARIO_TYPE_LABELS[data.scenarioType]],
      ["Nominal Target", formatRupiah(data.targetAmount)],
      ["Target Durasi", `${data.targetDays} hari`],
      ["Status Kelayakan", VERDICT_LABEL[data.result.verdict]],
      ["Kebutuhan Dana Tambahan", formatRupiah(data.result.need)],
      [
        "Kebutuhan Tabungan Harian",
        formatRupiah(Math.ceil(data.result.requiredDailySaving)),
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [16, 43, 32] },
  });

  const afterTargetY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 300;

  autoTable(doc, {
    startY: afterTargetY + 18,
    head: [["Kategori Pengeluaran", "Rekomendasi Pemangkasan", "Hemat / Hari"]],
    body: [
      ["Primer (Kebutuhan Pokok)", "0% (Dikunci)", formatRupiah(0)],
      [
        "Tersier (Gaya Hidup)",
        `${data.result.tersierCutPercent}%`,
        formatRupiah(data.result.tersierCutPerDay),
      ],
      [
        "Sekunder (Pendukung)",
        `${data.result.sekunderCutPercent}%`,
        formatRupiah(data.result.sekunderCutPerDay),
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [24, 118, 69] },
  });

  const afterRecipeY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 450;

  let cursorY = afterRecipeY + 24;

  if (data.result.verdict === "TIDAK_REALISTIS") {
    doc.setFontSize(12);
    doc.setTextColor(180, 35, 24);
    doc.text("Opsi Solusi Alternatif:", 40, cursorY);
    cursorY += 16;
    doc.setFontSize(10);
    doc.setTextColor(16, 43, 32);
    const optA = data.result.minExtendedDays
      ? `Opsi A (Perpanjang Durasi): Minimal ${data.result.minExtendedDays} hari dengan penghematan maksimal.`
      : "Opsi A (Perpanjang Durasi): Arus kas masih defisit meski sudah hemat maksimal.";
    const optB = `Opsi B (Tambah Pemasukan): Tambah ${formatRupiah(data.result.extraIncomePerDay)}/hari (total ${formatRupiah(data.result.extraIncomeTotal)}).`;
    doc.text(optA, 40, cursorY);
    cursorY += 16;
    doc.text(optB, 40, cursorY);
    cursorY += 22;
  }

  doc.setFontSize(11);
  doc.setTextColor(16, 43, 32);
  doc.text("Catatan Ringkasan:", 40, cursorY);
  cursorY += 16;
  doc.setFontSize(10);
  doc.setTextColor(70, 80, 75);
  const lines = doc.splitTextToSize(data.summaryNote, 510) as string[];
  doc.text(lines, 40, cursorY);

  const safeSlug = data.targetTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  doc.save(`zenith-simulasi-${safeSlug || "laporan"}.pdf`);
}
