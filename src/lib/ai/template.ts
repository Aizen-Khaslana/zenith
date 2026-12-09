// Narasi template deterministik per scope (docs/KEPUTUSAN.md K10 dan K12).
// Strukturnya sama dengan keluaran Gemini dan memakai placeholder yang sama,
// sehingga dirender oleh fungsi yang sama. Dikembangkan dari pola
// src/server/services/narrative-template.ts. Fungsi murni.

import { AI_OUTPUT_LIMITS } from "@/lib/config/constants";
import type { ExpenseTier } from "@/lib/domain/enums";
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

// Prinsip B1 (K27): judul dan ringkasan berupa kesimpulan tanpa placeholder
// kartu, poin dan temuan memuat hal yang tidak ada di kartu, setiap saran
// diawali kata kerja, menyebut kategori atau objek, dan memuat nominal.
// B1.1 (K28): tanpa kata sebab, placeholder harian sudah memuat "per hari",
// saran DASHBOARD hanya memakai target ke depan, dan penjelasan risiko Runway
// ditulis server (risk-explanation.ts), bukan bagian template.

const SEKARAT_POINTS = {
  SALDO_HABIS: "Saldo menipis: kas sudah habis atau minus.",
  SALDO_RENDAH:
    "Saldo menipis: sisa saldo tinggal sedikit dari total dana masuk.",
  RUNWAY_PENDEK: "Saldo menipis: daya tahan kas tinggal beberapa hari.",
} as const;

const DASHBOARD_TITLES = {
  SEHAT: "Pemasukan masih menutup pengeluaran dengan sisa yang cukup.",
  RAWAN: "Pemasukan hanya sedikit di atas pengeluaran.",
  KRITIS: "Pengeluaran sudah melampaui pemasukan.",
} as const;

function overLimit(p: {
  kelebihan_per_hari: number;
  batas_aman_harian: number | null;
}): boolean {
  return p.batas_aman_harian !== null && p.kelebihan_per_hari > 0;
}

export function dashboardTemplate(p: DashboardPayload): DashboardOutput {
  const judul = DASHBOARD_TITLES[p.status_kesehatan];

  const points: Point[] = [];
  const reason = p.alasan_saldo_menipis;
  if (p.saldo_menipis && reason) {
    points.push({ ikon: "PERINGATAN", teks: SEKARAT_POINTS[reason] });
  }
  if (p.pos_terbesar) {
    points.push({
      ikon: "UANG",
      teks: "Pos terbesar {pos_1} menyerap {pos_1_nominal}, sekitar {pos_1_persen} dari pengeluaran.",
    });
  }
  if (overLimit(p)) {
    points.push({
      ikon: "PERINGATAN",
      teks: "Rata-rata pengeluaran harian melewati batas aman sebesar {kelebihan_per_hari}.",
    });
  } else if (p.arah_tren) {
    points.push({
      ikon: "TREN",
      teks: "Pengeluaran harian cenderung {arah_tren} selama periode ini.",
    });
  }
  // K36: minimum dua poin. Pengisi memakai kalimat yang sudah ada di
  // template ini: catatan kosong bila belum ada pengeluaran, lalu ajakan
  // mencatat (pola saran tanpa data).
  if (!p.pos_terbesar && points.length < AI_OUTPUT_LIMITS.DASHBOARD.poinMin) {
    points.push({
      ikon: "UANG",
      teks: "Belum ada pengeluaran tercatat pada periode ini.",
    });
  }
  if (points.length < AI_OUTPUT_LIMITS.DASHBOARD.poinMin) {
    points.push({
      ikon: "HEMAT",
      teks: "Catat setiap pengeluaran baru sebelum berbelanja lagi.",
    });
  }

  const hasScenario = p.skenario_hemat.some((s) => s.hemat_per_hari > 0);
  const saran = overLimit(p)
    ? "Kurangi pengeluaran harian sebesar {kelebihan_per_hari} agar tidak melewati {batas_aman_harian}."
    : p.batas_aman_harian !== null
      ? "Tahan pengeluaran harian di bawah {batas_aman_harian} sampai akhir bulan."
      : hasScenario
        ? "Pangkas belanja Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}."
        : "Catat setiap pengeluaran baru sebelum berbelanja lagi.";

  return {
    judul,
    poin: points.slice(0, AI_OUTPUT_LIMITS.DASHBOARD.poinMax),
    saran,
  };
}

const TIERS: readonly ExpenseTier[] = ["PRIMER", "SEKUNDER", "TERSIER"];

export function analisisTemplate(p: AnalisisPayload): AnalisisOutput {
  const tiers = p.pengeluaran_per_tier;
  const ranked = TIERS.filter((t) => tiers[t].nominal > 0).sort(
    (a, b) => tiers[b].nominal - tiers[a].nominal,
  );
  const [top, second] = ranked;

  if (!top) {
    return {
      ringkasan: "Belum ada pengeluaran tercatat pada periode ini.",
      // K36: minimum dua butir, memakai kalimat yang sudah ada di template.
      temuan: [
        {
          judul: "Belum ada pengeluaran",
          detail:
            "Tambahkan data transaksi pengeluaran agar perbandingan kategori bisa dibuat.",
        },
        {
          judul: "Perbandingan belum tersedia",
          detail:
            "Belum ada pengeluaran di kategori mana pun, jadi perbandingan antarkategori belum bisa dibuat.",
        },
      ],
      rekomendasi: [
        {
          aksi: "Catat setiap pengeluaran Primer, Sekunder, dan Tersier sejak transaksi pertama.",
        },
        {
          aksi: "Tunda belanja Sekunder yang bisa menunggu sampai bulan depan.",
        },
      ],
    };
  }

  const topLabel = EXPENSE_TIER_LABELS[top];
  const ringkasan = second
    ? `Pengeluaran paling banyak mengalir ke ${topLabel}, disusul ${EXPENSE_TIER_LABELS[second]}.`
    : `Seluruh pengeluaran periode ini masuk ke kategori ${topLabel}.`;

  const temuan: AnalisisOutput["temuan"] = [];
  if (second) {
    const secondLabel = EXPENSE_TIER_LABELS[second];
    temuan.push({
      judul: `${topLabel} melampaui ${secondLabel}`,
      detail: `Nilai ${topLabel} lebih besar daripada ${secondLabel}, jadi penghematan paling terasa bila dimulai dari ${topLabel}.`,
    });
  }
  if (p.pos_tersering) {
    temuan.push({
      judul: "Pos yang paling sering dicatat",
      detail:
        "{pos_tersering} dicatat {pos_tersering_transaksi} kali dan masuk kategori {pos_tersering_tier}.",
    });
  }
  if (temuan.length < AI_OUTPUT_LIMITS.ANALISIS.temuanMin) {
    temuan.push({
      judul: `Hanya ${topLabel} yang tercatat`,
      detail:
        "Belum ada pengeluaran di kategori lain, jadi perbandingan antarkategori belum bisa dibuat.",
    });
  }

  // K35: teks b2-visual. Skenario hanya ditawarkan bila hematnya lebih dari
  // nol (render.ts); tanpa skenario dipakai cabang B1.2, karena total
  // kategori tidak ditawarkan di rekomendasi.
  const rekomendasi: { aksi: string }[] = [];
  const [small, large] = p.skenario_hemat;
  if (tiers.TERSIER.nominal > 0 && small && small.hemat_per_hari > 0) {
    rekomendasi.push({
      aksi: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}.",
    });
  } else if (tiers.SEKUNDER.nominal > 0) {
    rekomendasi.push({
      aksi: "Tunda belanja Sekunder yang bisa menunggu sampai bulan depan.",
    });
  } else {
    rekomendasi.push({
      aksi: `Catat setiap pengeluaran ${topLabel} agar polanya mudah dipantau.`,
    });
  }
  if (p.pos_teratas.length > 0) {
    rekomendasi.push({
      aksi: "Tinjau pos {pos_1} di kategori {pos_1_tier} senilai {pos_1_nominal}.",
    });
  } else if (large && large.hemat_per_hari > 0) {
    rekomendasi.push({
      aksi: "Pangkas Tersier {skenario_2_pangkas} agar hemat {skenario_2_hemat_per_hari}.",
    });
  }

  return {
    ringkasan,
    temuan: temuan.slice(0, AI_OUTPUT_LIMITS.ANALISIS.temuanMax),
    rekomendasi: rekomendasi.slice(0, AI_OUTPUT_LIMITS.ANALISIS.rekomendasiMax),
  };
}

export function runwayTemplate(p: RunwayPayload): RunwayOutput {
  const exhausted = p.status_runway === "SUDAH_HABIS" || p.saldo_sekarang <= 0;
  let ringkasan: string;
  if (exhausted) {
    ringkasan =
      "Saldo sudah habis, jadi setiap pengeluaran baru perlu ditutup pemasukan.";
  } else if (p.status_runway === "DATA_TIDAK_CUKUP") {
    ringkasan =
      "Data pengeluaran masih sedikit, jadi umur saldo belum bisa diperkirakan.";
  } else if (p.status_runway === "TIDAK_HABIS") {
    ringkasan =
      "Saldo {saldo_sekarang} tidak diperkirakan habis dalam setahun dengan pola sekarang.";
  } else if (p.tingkat_risiko === "TINGGI") {
    ringkasan =
      "Saldo {saldo_sekarang} hanya bertahan kurang dari seminggu dengan pola sekarang.";
  } else if (p.tingkat_risiko === "SEDANG") {
    ringkasan =
      "Saldo {saldo_sekarang} habis sebelum bulan ini berakhir bila pola belanja tetap.";
  } else {
    ringkasan =
      "Saldo {saldo_sekarang} cukup untuk {sisa_hari} hari yang tersisa di bulan ini.";
  }

  const over = overLimit(p);

  const langkah: { aksi: string }[] = [];
  if (p.batas_aman_harian === null) {
    langkah.push({
      aksi: "Tunda belanja Tersier sampai pemasukan baru menutup pengeluaran {burn_rate}.",
    });
    langkah.push({
      aksi: "Catat setiap pengeluaran agar rata-rata {burn_rate} terpantau.",
    });
  } else {
    langkah.push({
      aksi: over
        ? "Kurangi pengeluaran harian sebesar {kelebihan_per_hari} agar tidak melewati {batas_aman_harian}."
        : "Tahan pengeluaran harian di bawah {batas_aman_harian} sampai akhir bulan.",
    });
    langkah.push({
      aksi:
        p.tingkat_risiko === "RENDAH"
          ? "Sisihkan sebagian saldo {saldo_sekarang} sebagai cadangan akhir bulan."
          : "Tunda belanja Tersier agar rata-rata harian turun dari {burn_rate}.",
    });
  }

  return {
    ringkasan,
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
