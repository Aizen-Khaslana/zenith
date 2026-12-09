// System instruction dan user message Gemini (docs/KEPUTUSAN.md, prompt Sesi A).
// Mengubah teks di berkas ini wajib menaikkan PROMPT_VERSION agar hasil lama
// tidak dianggap sesuai (K11).

import {
  AI_OUTPUT_LIMITS,
  AI_PLACEHOLDER_RENDER_CHARS,
  PROMPT_VERSION,
} from "@/lib/config/constants";

import { EXPENSE_TIERS } from "@/lib/domain/enums";

import type {
  AiScope,
  AnalisisPayload,
  DashboardPayload,
  PayloadByScope,
  RunwayPayload,
  WarningCode,
} from "./payload";
import { placeholderValues } from "./render";

export { PROMPT_VERSION };

export const SYSTEM_INSTRUCTION = `Anda adalah asisten analisis keuangan untuk mahasiswa di aplikasi Zenith.
Tulis ringkasan singkat dalam bahasa Indonesia yang baku, ramah, dan lugas,
berdasarkan konteks yang diberikan. Sapa pengguna dengan "Anda".

Aturan:
1. Semua angka, nominal Rupiah, persen, jumlah hari, dan tanggal HANYA boleh
   ditulis sebagai placeholder dalam kurung kurawal, misalnya {burn_rate}.
   Anda tidak menerima nilainya; aplikasi yang mengisinya. Hanya placeholder
   di daftar "placeholder" yang boleh dipakai.
   Benar: "Saldo {saldo_sekarang} cukup untuk sekitar {runway_hari} hari."
   Salah: "Saldo Rp825.000 cukup untuk sekitar 9,6 hari."
2. Jangan menulis digit apa pun di luar placeholder, termasuk nomor urut,
   tahun, atau perkiraan. Jangan menghitung atau mengarang angka.
3. Di dalam kurung kurawal HANYA boleh nama yang tertulis di daftar
   "placeholder". Bagian "konteks" (kunci berawalan konteks_) hanya untuk
   dipahami: jangan menulis kuncinya, baik di dalam kurung kurawal maupun di
   teks. Jangan mengubah label konteks; bila ingin menyebutnya, pakai
   placeholder yang tersedia.
4. Jangan menulis nama kunci mentah atau nama teknis di teks, misalnya
   "skenario_hemat" atau "pos_teratas". Tulis dengan kata biasa, misalnya
   "skenario hemat".
5. Satuan ikut di dalam placeholder sesuai keterangan di daftar. Placeholder
   nominal sudah memuat "Rp", placeholder persen sudah memuat "%", dan
   placeholder tanggal sudah berupa tanggal lengkap. Jangan menambahkan
   satuan atau kata "persen" sebelum atau sesudahnya.
   Salah: "{skenario_1_pangkas} persen", "Rp {saldo_sekarang}".
   Benar: "{skenario_1_pangkas}", "{saldo_sekarang}".
   Placeholder yang keterangannya "angka saja, tulis kata hari" hanya berisi
   angka: tulis kata "hari" tepat satu kali sesudahnya, misalnya
   "{runway_hari} hari".
6. Jangan memberi saran investasi, pinjaman, atau produk keuangan. Saran hanya
   tentang mengatur pengeluaran dan pemasukan harian.
7. Jangan menyebut nama pengguna.
8. Patuhi batas panjang tiap field. Tanpa emoji, tanpa markdown, tanpa tanda
   hubung panjang.
9. Keluarkan hanya JSON sesuai skema.`;

const D = AI_OUTPUT_LIMITS.DASHBOARD;
const A = AI_OUTPUT_LIMITS.ANALISIS;
const R = AI_OUTPUT_LIMITS.RUNWAY;

const BRIEFS: Record<AiScope, { tugas: string; fokus: string; batas: string }> =
  {
    DASHBOARD: {
      tugas: "tulis ringkasan satu layar tentang kondisi keuangan ini.",
      fokus:
        "kondisi keseluruhan, satu risiko utama, satu saran yang bisa dilakukan hari ini.",
      batas: `judul paling banyak ${D.judul} karakter; poin ${D.poinMin} sampai ${D.poinMax} butir, teks tiap butir paling banyak ${D.poinTeks} karakter, ikon salah satu dari UANG, RUNWAY, PERINGATAN, TREN, HEMAT; saran paling banyak ${D.saran} karakter.`,
    },
    ANALISIS: {
      tugas: "tulis analisis pengeluaran untuk tab Analisis Keuangan.",
      fokus:
        "komposisi pengeluaran, tiga temuan, rekomendasi yang merujuk ke skenario hemat pada daftar placeholder.",
      batas: `ringkasan paling banyak ${A.ringkasan} karakter; temuan tepat ${A.temuan} butir, judul paling banyak ${A.temuanJudul} karakter dan detail paling banyak ${A.temuanDetail} karakter; rekomendasi ${A.rekomendasiMin} sampai ${A.rekomendasiMax} butir, aksi paling banyak ${A.aksi} karakter setelah dirender: tulis satu kalimat, paling banyak ${A.aksiKata} kata, tanpa anak kalimat; setiap placeholder dihitung sekitar ${AI_PLACEHOLDER_RENDER_CHARS} karakter saat dirender, jadi hemat kata di sekitarnya.`,
    },
    RUNWAY: {
      tugas: "tulis analisis umur saldo untuk tab Runway dan Prediksi.",
      fokus:
        "umur saldo, arti tingkat risiko, langkah menjaga saldo sampai akhir bulan.",
      batas: `ringkasan paling banyak ${R.ringkasan} karakter; penjelasan_risiko paling banyak ${R.penjelasanRisiko} karakter; langkah ${R.langkahMin} sampai ${R.langkahMax} butir, aksi paling banyak ${R.aksi} karakter setelah dirender: tulis satu kalimat, paling banyak ${R.aksiKata} kata, tanpa anak kalimat; setiap placeholder dihitung sekitar ${AI_PLACEHOLDER_RENDER_CHARS} karakter saat dirender, jadi hemat kata di sekitarnya.`,
    },
  };

const ORDINALS = ["pertama", "kedua", "ketiga", "keempat", "kelima"];

function ordinal(n: number): string {
  return ORDINALS[n - 1] ?? "berikutnya";
}

/** Arti singkat placeholder tetap. Tanpa digit agar tidak ditiru model. */
const MEANINGS: Record<string, string> = {
  periode_hari: "panjang periode data dalam hari",
  jumlah_transaksi: "jumlah transaksi",
  hari_aktif: "jumlah hari yang memiliki transaksi",
  status_kesehatan: "status kesehatan arus kas",
  ncf_persen: "rasio arus kas bersih dalam persen",
  total_pemasukan: "total pemasukan periode ini",
  total_pengeluaran: "total pengeluaran periode ini",
  saldo_sekarang: "saldo saat ini",
  status_runway: "status prediksi umur saldo",
  tingkat_risiko: "tingkat risiko saldo habis",
  arah_tren: "arah tren pengeluaran harian",
  sisa_hari: "sisa hari sampai akhir bulan",
  runway_hari: "perkiraan umur saldo dalam hari",
  tanggal_habis: "perkiraan tanggal saldo habis",
  tier_terbesar: "nama kategori pengeluaran terbesar",
  persen_tier_terbesar: "porsi kategori terbesar dari total pengeluaran",
  batas_aman_harian: "batas aman pengeluaran per hari",
  burn_rate: "rata-rata pengeluaran per hari",
  kelebihan_per_hari: "selisih rata-rata pengeluaran harian di atas batas aman",
  pemasukan_internal: "pemasukan dari orang tua atau keluarga",
  pemasukan_eksternal: "pemasukan dari kerja, beasiswa, atau sumber lain",
};

const TIER_WORDS: Record<string, string> = {
  primer: "Primer",
  sekunder: "Sekunder",
  tersier: "Tersier",
};

/** Arti placeholder; null bila nama tidak dikenal. */
export function placeholderMeaning(name: string): string | null {
  const fixed = MEANINGS[name];
  if (fixed) return fixed;
  const tier = /^(pengeluaran|persen)_(primer|sekunder|tersier)$/.exec(name);
  if (tier) {
    const word = TIER_WORDS[tier[2]!]!;
    return tier[1] === "pengeluaran"
      ? `total pengeluaran kategori ${word}`
      : `porsi kategori ${word} dari total pengeluaran`;
  }
  const pos = /^pos_(\d+)(?:_(tier|nominal|persen))?$/.exec(name);
  if (pos) {
    const rank = `pos pengeluaran terbesar ${ordinal(Number(pos[1]))}`;
    switch (pos[2]) {
      case "tier":
        return `kategori ${rank}`;
      case "nominal":
        return `nominal ${rank}`;
      case "persen":
        return `porsi ${rank} dari total pengeluaran`;
      default:
        return `nama ${rank}`;
    }
  }
  const cut = /^skenario_(\d+)_(pangkas|hemat_per_hari)$/.exec(name);
  if (cut) {
    const which = `skenario hemat ${ordinal(Number(cut[1]))}`;
    return cut[2] === "pangkas"
      ? `persen pangkas pengeluaran Tersier pada ${which}`
      : `uang yang dihemat per hari pada ${which}`;
  }
  return null;
}

export type PlaceholderUnit =
  "RUPIAH" | "PERSEN" | "TANGGAL" | "HARI" | "ANGKA" | "TEKS";

const DAY_COUNTS = new Set([
  "periode_hari",
  "hari_aktif",
  "sisa_hari",
  "runway_hari",
]);

/** Bentuk nilai placeholder setelah dirender (lihat render.ts). */
export function placeholderUnit(name: string): PlaceholderUnit {
  if (DAY_COUNTS.has(name)) return "HARI";
  if (name === "jumlah_transaksi") return "ANGKA";
  if (name === "tanggal_habis") return "TANGGAL";
  if (/(^|_)persen(_|$)|_pangkas$/.test(name)) return "PERSEN";
  if (
    /^(total_|saldo_|pengeluaran_|pemasukan_)|_nominal$|_per_hari$|^batas_aman_harian$|^burn_rate$/.test(
      name,
    )
  )
    return "RUPIAH";
  return "TEKS";
}

const UNIT_NOTES: Record<PlaceholderUnit, string | null> = {
  RUPIAH: "sudah memuat Rp",
  PERSEN: "sudah memuat %",
  TANGGAL: "sudah berupa tanggal lengkap",
  HARI: "angka saja, tulis kata hari sesudahnya",
  ANGKA: "angka saja",
  TEKS: null,
};

const WARNING_CONTEXT: Record<WarningCode, string> = {
  "W-01": "DATA_TIDAK_TERBARU",
  "W-02": "PERIODE_PENDEK",
  "W-03": "TREN_TIDAK_TERSEDIA",
  "W-04": "ASUMSI_POLA_BERLANJUT",
};

type Context = Record<string, string | boolean | string[]>;

/**
 * Label kualitatif hasil server untuk scope ini. Hanya kode dan nilai benar
 * atau salah: tanpa nominal, persen, hari, atau tanggal (K23). Semua kunci
 * berawalan konteks_ agar tidak tertukar dengan nama placeholder (K24).
 */
export function buildContext<S extends AiScope>(
  scope: S,
  payload: PayloadByScope[S],
): Context {
  const ctx: Context = {
    konteks_status_kesehatan: payload.status_kesehatan,
    konteks_saldo_menipis: payload.alasan_saldo_menipis ?? "TIDAK",
  };
  if (scope === "ANALISIS") {
    const p = payload as AnalisisPayload;
    ctx.konteks_urutan_tier_terbesar = EXPENSE_TIERS.filter(
      (t) => p.pengeluaran_per_tier[t].nominal > 0,
    ).sort(
      (a, b) =>
        p.pengeluaran_per_tier[b].nominal - p.pengeluaran_per_tier[a].nominal,
    );
    ctx.konteks_tier_pos_teratas = p.pos_teratas.map((pos) => pos.tier);
    if (p.pemasukan_per_sumber) {
      const { INTERNAL, EKSTERNAL } = p.pemasukan_per_sumber;
      ctx.konteks_sumber_pemasukan_dominan =
        INTERNAL >= EKSTERNAL ? "INTERNAL" : "EKSTERNAL";
      ctx.konteks_ada_pemasukan_eksternal = EKSTERNAL > 0;
    }
    ctx.konteks_ada_rekap_beberapa_bulan = p.rekap_bulanan !== null;
    return ctx;
  }
  const p = payload as DashboardPayload | RunwayPayload;
  ctx.konteks_status_runway = p.status_runway;
  ctx.konteks_tingkat_risiko = p.tingkat_risiko;
  ctx.konteks_arah_tren = p.arah_tren ?? "TIDAK_TERSEDIA";
  ctx.konteks_ada_tanggal_habis = p.tanggal_habis !== null;
  if (scope === "DASHBOARD") {
    const d = p as DashboardPayload;
    if (d.tier_terbesar) ctx.konteks_tier_terbesar = d.tier_terbesar;
    if (d.pos_terbesar) ctx.konteks_tier_pos_terbesar = d.pos_terbesar.tier;
    return ctx;
  }
  const r = p as RunwayPayload;
  ctx.konteks_melewati_batas_aman = r.kelebihan_per_hari > 0;
  ctx.konteks_peringatan = r.kode_peringatan.map((c) => WARNING_CONTEXT[c]);
  return ctx;
}

/**
 * User message per scope (K23): tugas, batas panjang, label kualitatif, dan
 * NAMA placeholder beserta artinya. Nilai placeholder, payload angka, dan nama
 * pos tidak dikirim.
 */
export function buildUserMessage<S extends AiScope>(
  scope: S,
  payload: PayloadByScope[S],
): string {
  const brief = BRIEFS[scope];
  const names = Object.keys(placeholderValues(scope, payload, null));
  const list = names.map((n) => {
    const meaning = placeholderMeaning(n);
    if (meaning === null) throw new Error(`Arti placeholder {${n}} belum ada`);
    const note = UNIT_NOTES[placeholderUnit(n)];
    return `{${n}}: ${meaning}${note ? ` (${note})` : ""}`;
  });
  return [
    `Scope: ${scope}`,
    `Tugas: ${brief.tugas}`,
    `Fokus: ${brief.fokus}`,
    `Batas panjang (placeholder nanti diganti nilai, sisakan ruang): ${brief.batas}`,
    "konteks:",
    JSON.stringify(buildContext(scope, payload), null, 2),
    "placeholder (nama: arti; nilainya diisi aplikasi):",
    ...list,
  ].join("\n");
}
