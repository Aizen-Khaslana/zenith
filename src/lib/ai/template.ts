// Narasi template deterministik per scope (docs/KEPUTUSAN.md K10 dan K12).
// Strukturnya sama dengan keluaran Gemini dan memakai placeholder yang sama,
// sehingga dirender oleh fungsi yang sama. Dikembangkan dari pola
// src/server/services/narrative-template.ts. Fungsi murni.

import { AI_OUTPUT_LIMITS } from "@/lib/config/constants";
import type { ExpenseTier } from "@/lib/domain/enums";
import { heaviestTier } from "@/lib/engine/safe-limit";
import { EXPENSE_TIER_LABELS } from "@/lib/format/labels";

import type {
  AiScope,
  AnalisisPayload,
  DashboardPayload,
  PayloadByScope,
  RunwayPayload,
} from "./payload";
import type {
  AnalisisOutput,
  DashboardOutput,
  OutputByScope,
  RunwayOutput,
} from "./schema";

type Point = DashboardOutput["poin"][number];

const RUNWAY_PREDICTED = ["DIPREDIKSI", "ESTIMASI_RATA_RATA"] as const;

function isPredicted(status: string): boolean {
  return (RUNWAY_PREDICTED as readonly string[]).includes(status);
}

const SEKARAT_POINTS = {
  SALDO_HABIS: "Saldo menipis: kas sudah habis atau minus.",
  SALDO_RENDAH:
    "Saldo menipis: sisa saldo tinggal sedikit dari total dana masuk.",
  RUNWAY_PENDEK: "Saldo menipis: daya tahan kas tinggal beberapa hari.",
} as const;

export function dashboardTemplate(p: DashboardPayload): DashboardOutput {
  const ncf = p.ncf_persen !== null;
  const judul =
    p.status_kesehatan === "SEHAT"
      ? ncf
        ? "Arus kas sehat, rasio bersih {ncf_persen}."
        : "Arus kas sehat."
      : p.status_kesehatan === "RAWAN"
        ? ncf
          ? "Arus kas tipis, rasio bersih {ncf_persen}."
          : "Arus kas tipis."
        : "Pengeluaran melebihi pemasukan.";

  const runwayPoint: Point = (() => {
    switch (p.status_runway) {
      case "SUDAH_HABIS":
        return { ikon: "PERINGATAN", teks: "Saldo sudah habis." };
      case "DATA_TIDAK_CUKUP":
        return {
          ikon: "RUNWAY",
          teks: "Data belum cukup untuk memprediksi umur saldo.",
        };
      case "TIDAK_HABIS":
        return {
          ikon: "RUNWAY",
          teks: "Saldo tidak diprediksi habis dalam setahun.",
        };
      default:
        return {
          ikon: "RUNWAY",
          teks:
            p.runway_hari !== null && p.tanggal_habis
              ? "Saldo {saldo_sekarang} cukup sekitar {runway_hari} hari, perkiraan habis {tanggal_habis}."
              : "Saldo {saldo_sekarang} diperkirakan habis {tanggal_habis}.",
        };
    }
  })();

  const points: Point[] = [runwayPoint];
  const reason = p.alasan_saldo_menipis;
  if (
    p.saldo_menipis &&
    reason &&
    !(reason === "SALDO_HABIS" && p.status_runway === "SUDAH_HABIS")
  ) {
    points.push({ ikon: "PERINGATAN", teks: SEKARAT_POINTS[reason] });
  }
  if (p.tier_terbesar && p.persen_tier_terbesar !== null) {
    points.push({
      ikon: "UANG",
      teks: "Pengeluaran terbesar ada di kategori {tier_terbesar} ({persen_tier_terbesar}).",
    });
  }
  if (points.length < AI_OUTPUT_LIMITS.DASHBOARD.poinMin) {
    points.push({
      ikon: "UANG",
      teks: "Total pemasukan {total_pemasukan} dan pengeluaran {total_pengeluaran}.",
    });
  }

  const hasLimit = p.batas_aman_harian !== null;
  const saran =
    p.status_kesehatan === "SEHAT"
      ? "Pertahankan pola ini dan sisihkan sebagian pemasukan."
      : p.status_kesehatan === "RAWAN"
        ? hasLimit
          ? "Batasi pengeluaran harian di {batas_aman_harian} agar saldo cukup sampai akhir bulan."
          : "Tunda pengeluaran yang tidak mendesak sampai ada pemasukan baru."
        : hasLimit
          ? "Tekan pengeluaran Tersier lebih dulu. Batas aman harian {batas_aman_harian}."
          : "Tekan pengeluaran Tersier lebih dulu sampai ada pemasukan baru.";

  return {
    judul,
    poin: points.slice(0, AI_OUTPUT_LIMITS.DASHBOARD.poinMax),
    saran,
  };
}

const TIER_KEY: Record<ExpenseTier, string> = {
  PRIMER: "primer",
  SEKUNDER: "sekunder",
  TERSIER: "tersier",
};

const TIERS: readonly ExpenseTier[] = ["PRIMER", "SEKUNDER", "TERSIER"];

export function analisisTemplate(p: AnalisisPayload): AnalisisOutput {
  const tiers = p.pengeluaran_per_tier;
  const totalExpense = TIERS.reduce((s, t) => s + tiers[t].nominal, 0);

  let ringkasan: string;
  if (totalExpense === 0) {
    ringkasan = "Belum ada pengeluaran tercatat pada periode ini.";
  } else {
    const top = heaviestTier({
      PRIMER: tiers.PRIMER.nominal,
      SEKUNDER: tiers.SEKUNDER.nominal,
      TERSIER: tiers.TERSIER.nominal,
    });
    ringkasan = `Selama {periode_hari} hari, pengeluaran terbesar ada di kategori ${EXPENSE_TIER_LABELS[top]} dengan porsi {persen_${TIER_KEY[top]}}. Status arus kas {status_kesehatan}.`;
  }

  const temuan = TIERS.map((tier) => {
    const label = EXPENSE_TIER_LABELS[tier];
    const key = TIER_KEY[tier];
    if (tiers[tier].nominal === 0 || tiers[tier].persen === null) {
      return {
        judul: `Kategori ${label}`,
        detail: `Belum ada pengeluaran ${label} pada periode ini.`,
      };
    }
    const pos = p.pos_teratas.find((item) => item.tier === tier);
    const posNote = pos ? ` Pos terbesarnya {pos_${pos.peringkat}}.` : "";
    return {
      judul: `Kategori ${label}`,
      detail: `${label} menyerap {persen_${key}} dari pengeluaran, sebesar {pengeluaran_${key}}.${posNote}`,
    };
  });

  const rekomendasi: { aksi: string }[] = [];
  const [small, large] = p.skenario_hemat;
  if (tiers.TERSIER.nominal > 0 && small && small.hemat_per_hari > 0) {
    rekomendasi.push({
      aksi: "Pangkas pengeluaran Tersier {skenario_1_pangkas} untuk menghemat sekitar {skenario_1_hemat_per_hari} per hari.",
    });
    if (large && large.hemat_per_hari > 0) {
      rekomendasi.push({
        aksi: "Bila dipangkas {skenario_2_pangkas}, penghematan naik menjadi {skenario_2_hemat_per_hari} per hari.",
      });
    }
  } else if (totalExpense > 0) {
    rekomendasi.push({
      aksi: "Pengeluaran Tersier sudah kecil, jadi tinjau pos Sekunder yang masih bisa ditunda.",
    });
  }
  if (p.pos_teratas.length > 0) {
    rekomendasi.push({
      aksi: "Tinjau ulang pos {pos_1} yang menyerap {pos_1_persen} dari pengeluaran.",
    });
  }
  if (rekomendasi.length < AI_OUTPUT_LIMITS.ANALISIS.rekomendasiMin) {
    rekomendasi.push({
      aksi: "Catat setiap pengeluaran harian agar pola belanja mudah dievaluasi.",
    });
  }
  if (rekomendasi.length < AI_OUTPUT_LIMITS.ANALISIS.rekomendasiMin) {
    rekomendasi.push({
      aksi: "Bandingkan pengeluaran tiap kategori setiap pekan untuk melihat perubahan.",
    });
  }

  return {
    ringkasan,
    temuan,
    rekomendasi: rekomendasi.slice(0, AI_OUTPUT_LIMITS.ANALISIS.rekomendasiMax),
  };
}

export function runwayTemplate(p: RunwayPayload): RunwayOutput {
  let ringkasan: string;
  if (p.status_runway === "SUDAH_HABIS") {
    ringkasan =
      "Saldo sudah habis. Pengeluaran rata-rata {burn_rate} per hari perlu ditutup pemasukan baru.";
  } else if (p.status_runway === "DATA_TIDAK_CUKUP") {
    ringkasan =
      "Data belum cukup untuk memprediksi umur saldo. Saldo saat ini {saldo_sekarang}.";
  } else if (p.status_runway === "TIDAK_HABIS") {
    ringkasan =
      "Saldo {saldo_sekarang} tidak diprediksi habis dalam setahun dengan pengeluaran rata-rata {burn_rate} per hari.";
  } else if (isPredicted(p.status_runway) && p.tanggal_habis) {
    ringkasan =
      p.status_runway === "ESTIMASI_RATA_RATA" && p.runway_hari !== null
        ? "Dengan pengeluaran rata-rata {burn_rate} per hari, saldo {saldo_sekarang} cukup sekitar {runway_hari} hari, sampai {tanggal_habis}."
        : "Dengan pengeluaran rata-rata {burn_rate} per hari, saldo {saldo_sekarang} diperkirakan habis {tanggal_habis} menurut tren.";
  } else {
    ringkasan =
      "Saldo saat ini {saldo_sekarang} dengan pengeluaran rata-rata {burn_rate} per hari.";
  }

  const exhausted = p.status_runway === "SUDAH_HABIS" || p.saldo_sekarang <= 0;
  const penjelasan_risiko =
    p.tingkat_risiko === "TINGGI"
      ? exhausted
        ? "Risiko saldo habis: {tingkat_risiko}. Saldo sudah tidak tersisa."
        : "Risiko saldo habis: {tingkat_risiko}. Saldo hanya cukup kurang dari seminggu."
      : p.tingkat_risiko === "SEDANG"
        ? p.runway_hari !== null
          ? "Risiko saldo habis: {tingkat_risiko}. Saldo cukup {runway_hari} hari, lebih pendek dari {sisa_hari} hari yang tersisa."
          : "Risiko saldo habis: {tingkat_risiko}. Saldo diperkirakan habis sebelum akhir bulan."
        : "Risiko saldo habis: {tingkat_risiko}. Saldo diperkirakan cukup untuk {sisa_hari} hari ke depan.";

  const langkah: { aksi: string }[] = [];
  if (p.batas_aman_harian === null) {
    langkah.push({
      aksi: "Tahan pengeluaran yang tidak mendesak sampai ada pemasukan baru.",
    });
  } else if (p.kelebihan_per_hari > 0) {
    langkah.push({
      aksi: "Kurangi pengeluaran sekitar {kelebihan_per_hari} per hari agar tetap di bawah batas aman {batas_aman_harian}.",
    });
  } else {
    langkah.push({
      aksi: "Jaga pengeluaran harian tetap di bawah batas aman {batas_aman_harian}.",
    });
  }
  langkah.push({
    aksi:
      p.tingkat_risiko === "TINGGI"
        ? "Tunda semua belanja Tersier sampai saldo kembali aman."
        : p.tingkat_risiko === "SEDANG"
          ? "Tunda belanja Tersier yang bisa menunggu sampai akhir bulan."
          : "Sisihkan sebagian sisa saldo sebagai cadangan akhir bulan.",
  });
  langkah.push({
    aksi:
      p.arah_tren === "NAIK"
        ? "Pengeluaran harian cenderung {arah_tren}, jadi periksa pos yang bertambah setiap pekan."
        : "Catat pengeluaran setiap hari agar prediksi umur saldo tetap akurat.",
  });

  return {
    ringkasan,
    penjelasan_risiko,
    langkah: langkah.slice(0, AI_OUTPUT_LIMITS.RUNWAY.langkahMax),
  };
}

export function buildTemplate<S extends AiScope>(
  scope: S,
  payload: PayloadByScope[S],
): OutputByScope[S] {
  switch (scope) {
    case "DASHBOARD":
      return dashboardTemplate(payload as DashboardPayload) as OutputByScope[S];
    case "ANALISIS":
      return analisisTemplate(payload as AnalisisPayload) as OutputByScope[S];
    default:
      return runwayTemplate(payload as RunwayPayload) as OutputByScope[S];
  }
}
