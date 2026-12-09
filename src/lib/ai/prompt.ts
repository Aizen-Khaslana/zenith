// System instruction dan user message Gemini (docs/KEPUTUSAN.md, prompt Sesi A).
// Mengubah teks di berkas ini wajib menaikkan PROMPT_VERSION agar hasil lama
// tidak dianggap sesuai (K11).

import {
  AI_CARD_PLACEHOLDERS,
  AI_ANALISIS_REKOMENDASI_PLACEHOLDERS,
  AI_DASHBOARD_SARAN_PLACEHOLDERS,
  AI_RUNWAY_LANGKAH_PLACEHOLDERS,
  AI_DAILY_UNIT,
  AI_FORBIDDEN_PHRASES,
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
import { isDailyPlaceholder, placeholderValues } from "./render";

export { PROMPT_VERSION };

const quoted = (list: readonly string[]) =>
  list.map((w) => `"${w.charAt(0).toUpperCase()}${w.slice(1)}"`).join(", ");

export const SYSTEM_INSTRUCTION = `Anda adalah asisten analisis keuangan untuk mahasiswa di aplikasi Zenith.
Tulis teks singkat dalam bahasa Indonesia yang baku dan lugas, berdasarkan
konteks yang diberikan. Teks tampil di samping kartu angka, jadi tugas Anda
menambah informasi yang tidak ada di kartu, bukan membacakan ulang kartu.
Bila perlu menyebut pengguna, pakai "Anda".

Aturan:
1. Semua angka, nominal Rupiah, persen, jumlah hari, dan tanggal HANYA boleh
   ditulis sebagai placeholder dalam kurung kurawal, misalnya {burn_rate}.
   Anda tidak menerima nilainya; aplikasi yang mengisinya. Setiap bidang
   hanya boleh memakai placeholder yang tercantum untuk bidang itu di bagian
   "placeholder per bidang"; placeholder lain ditolak.
   Benar: "Tahan pengeluaran harian di bawah {batas_aman_harian}."
   Salah: "Tahan pengeluaran harian di bawah Rp50.000."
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
   Placeholder yang keterangannya "sudah memuat Rp dan ${AI_DAILY_UNIT.akhiran}" sudah
   berisi satuan harian. Jangan menulis ${quoted(AI_DAILY_UNIT.ikutanTerlarang)}
   sesudahnya.
   Salah: "hemat {skenario_1_hemat_per_hari} per hari".
   Benar: "hemat {skenario_1_hemat_per_hari}".
   Placeholder yang keterangannya "angka saja, tulis kata hari" hanya berisi
   angka: tulis kata "hari" tepat satu kali sesudahnya, misalnya
   "{runway_hari} hari".
6. Jangan memberi saran investasi, pinjaman, atau produk keuangan. Saran hanya
   tentang mengatur pengeluaran dan pemasukan harian.
7. Jangan menyebut nama pengguna.
8. Patuhi batas panjang tiap field. Tanpa emoji, tanpa markdown, tanpa tanda
   hubung panjang.
9. Keluarkan hanya JSON sesuai skema.
10. Angka yang sudah tampil di kartu tidak ditawarkan untuk judul,
   ringkasan, poin, dan temuan. Jangan menuliskannya dengan kata lain.
11. Judul dan kalimat pembuka adalah kesimpulan yang spesifik untuk data ini.
   Jangan membuka dengan sapaan (${quoted(AI_FORBIDDEN_PHRASES.sapaan)}) atau
   kalimat pengisi (${quoted(AI_FORBIDDEN_PHRASES.pengisi)}). Jangan memakai
   judul yang sama dengan label kartu, misalnya ${quoted(AI_FORBIDDEN_PHRASES.judulGenerik)}.
   Jangan menulis frasa samar ${quoted(AI_FORBIDDEN_PHRASES.samar)}: sebut nama
   kategorinya.
   Salah: "Halo, berikut ringkasan keuangan Anda."
   Benar: "Belanja Tersier mendorong pengeluaran harian naik."
12. Setiap saran, rekomendasi, dan langkah diawali kata kerja perintah,
   menyebut kategori atau objek yang dituju, dan memuat paling sedikit satu
   placeholder nominal (yang keterangannya "sudah memuat Rp") dari daftar
   bidangnya. Saran adalah target ke depan, bukan nominal yang sudah terjadi.
   Jangan menulis ${quoted(AI_FORBIDDEN_PHRASES.istilahTeknis)}: tulis tindakan
   nyatanya.
   Salah: "Terapkan skenario pangkas sebesar {skenario_1_pangkas}."
   Benar: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}."
   Benar: "Tahan pengeluaran harian di bawah {batas_aman_harian}."
13. Jangan menulis sebab atau alasan. Anda tidak mengetahui penyebabnya.
   Jangan memakai kata ${quoted(AI_FORBIDDEN_PHRASES.sebab)}. Tulis apa yang
   terjadi, bukan mengapa.
   Salah: "Pengeluaran melewati batas aman karena tren belanja turun."
   Benar: "Pengeluaran harian melewati batas aman."
14. Bila menyebut status kesehatan (Sehat, Rawan, atau Kritis), pakai hanya
   status pada konteks_status_kesehatan. Jangan menyebut status lain.`;

const D = AI_OUTPUT_LIMITS.DASHBOARD;
const A = AI_OUTPUT_LIMITS.ANALISIS;
const R = AI_OUTPUT_LIMITS.RUNWAY;

const BRIEFS: Record<AiScope, { tugas: string; fokus: string; batas: string }> =
  {
    DASHBOARD: {
      tugas:
        "tulis ringkasan satu layar untuk tab Ringkasan. Kartu di bawahnya sudah menampilkan status, rasio bersih, total pemasukan, total pengeluaran, saldo, umur saldo, tanggal habis, porsi kategori, dan batas aman.",
      fokus:
        "judul berupa kesimpulan; poin tentang hal yang tidak terbaca dari kartu: pos pengeluaran terbesar, arah tren pengeluaran, dan selisih pengeluaran harian terhadap batas aman bila konteks_melewati_batas_aman benar; satu saran yang bisa dilakukan hari ini berupa target pengeluaran ke depan, bukan nominal pos atau total yang sudah dibelanjakan.",
      batas: `judul paling banyak ${D.judul} karakter; poin ${D.poinMin} sampai ${D.poinMax} butir, teks tiap butir paling banyak ${D.poinTeks} karakter setelah dirender: satu kalimat, paling banyak ${D.poinKata} kata, setiap placeholder dihitung sekitar ${AI_PLACEHOLDER_RENDER_CHARS} karakter; ikon salah satu dari UANG, RUNWAY, PERINGATAN, TREN, HEMAT; saran satu kalimat paling banyak ${D.saran} karakter.`,
    },
    ANALISIS: {
      tugas:
        "tulis analisis pengeluaran untuk tab Analisis. Kartu di bawahnya sudah menampilkan porsi dan nominal tiap kategori, komposisi pemasukan, dan lima pos terbesar beserta nominalnya.",
      fokus:
        "ringkasan satu kalimat berupa kesimpulan tentang pola pengeluaran, yaitu kategori atau pos yang paling menonjol, bukan status kesehatan; status sudah tampil di tab Ringkasan, jadi jangan menulis kata Sehat, Rawan, atau Kritis di ringkasan; temuan berupa perbandingan antarkategori atau antarpos, atau pos yang paling sering dicatat, bukan pengulangan porsi kategori, pos teratas, atau komposisi pemasukan; rekomendasi menyebut nama kategori (Primer, Sekunder, atau Tersier).",
      batas: `ringkasan tepat ${A.ringkasanKalimat} kalimat, paling banyak ${A.ringkasan} karakter; temuan ${A.temuanMin} sampai ${A.temuanMax} butir, judul paling banyak ${A.temuanJudul} karakter dan detail paling banyak ${A.temuanDetail} karakter; rekomendasi ${A.rekomendasiMin} sampai ${A.rekomendasiMax} butir, aksi paling banyak ${A.aksi} karakter setelah dirender: tulis satu kalimat, paling banyak ${A.aksiKata} kata, tanpa anak kalimat; setiap placeholder dihitung sekitar ${AI_PLACEHOLDER_RENDER_CHARS} karakter saat dirender, jadi hemat kata di sekitarnya.`,
    },
    RUNWAY: {
      tugas:
        "tulis analisis umur saldo untuk tab Runway. Kartu di sebelahnya sudah menampilkan chip tingkat risiko, umur saldo, tanggal habis, rata-rata pengeluaran per hari, dan garis waktu. Penjelasan risiko ditulis aplikasi, bukan Anda.",
      fokus:
        "ringkasan berupa kesimpulan tentang daya tahan saldo terhadap sisa bulan ini tanpa mengulang angka kartu; langkah untuk menjaga saldo sampai akhir bulan.",
      batas: `ringkasan paling banyak ${R.ringkasan} karakter; langkah ${R.langkahMin} sampai ${R.langkahMax} butir, aksi paling banyak ${R.aksi} karakter setelah dirender: tulis satu kalimat, paling banyak ${R.aksiKata} kata, tanpa anak kalimat; setiap placeholder dihitung sekitar ${AI_PLACEHOLDER_RENDER_CHARS} karakter saat dirender, jadi hemat kata di sekitarnya.`,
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
  pos_tersering: "nama pos pengeluaran yang paling sering dicatat",
  pos_tersering_tier: "kategori pos yang paling sering dicatat",
  pos_tersering_transaksi: "berapa kali pos paling sering itu dicatat",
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
  "RUPIAH" | "RUPIAH_HARIAN" | "PERSEN" | "TANGGAL" | "HARI" | "ANGKA" | "TEKS";

/** Satuan yang dihitung sebagai placeholder nominal pada saran (K27). */
export function isNominalUnit(unit: PlaceholderUnit): boolean {
  return unit === "RUPIAH" || unit === "RUPIAH_HARIAN";
}

const DAY_COUNTS = new Set([
  "periode_hari",
  "hari_aktif",
  "sisa_hari",
  "runway_hari",
]);

/** Bentuk nilai placeholder setelah dirender (lihat render.ts). */
export function placeholderUnit(name: string): PlaceholderUnit {
  if (DAY_COUNTS.has(name)) return "HARI";
  if (name === "jumlah_transaksi" || name === "pos_tersering_transaksi")
    return "ANGKA";
  if (name === "tanggal_habis") return "TANGGAL";
  if (/(^|_)persen(_|$)|_pangkas$/.test(name)) return "PERSEN";
  if (isDailyPlaceholder(name)) return "RUPIAH_HARIAN";
  if (/^(total_|saldo_|pengeluaran_|pemasukan_)|_nominal$/.test(name))
    return "RUPIAH";
  return "TEKS";
}

const UNIT_NOTES: Record<PlaceholderUnit, string | null> = {
  RUPIAH: "sudah memuat Rp",
  RUPIAH_HARIAN: `sudah memuat Rp dan ${AI_DAILY_UNIT.akhiran}`,
  PERSEN: "sudah memuat %",
  TANGGAL: "sudah berupa tanggal lengkap",
  HARI: "angka saja, tulis kata hari sesudahnya",
  ANGKA: "angka saja",
  TEKS: null,
};

/** Nama generik untuk placeholder bernomor: pos_3_tier menjadi pos_n_tier. */
function genericName(name: string): string {
  return name.replace(/^(pos|skenario)_\d+/, "$1_n");
}

/** Placeholder yang nilainya sudah tampil sebagai kartu di tab scope ini (K27). */
export function isCardPlaceholder(scope: AiScope, name: string): boolean {
  return (AI_CARD_PLACEHOLDERS[scope] as readonly string[]).includes(
    genericName(name),
  );
}

/**
 * Peran field untuk aturan isi (K27): judul dan ringkasan wajib berupa
 * kesimpulan, saran wajib memuat nominal, isi adalah poin dan temuan.
 */
export type FieldRole = "judul" | "ringkasan" | "isi" | "saran";

/**
 * Placeholder yang ditawarkan untuk satu peran field (K28, K33). Judul,
 * ringkasan, dan isi tidak mendapat placeholder kartu. Saran DASHBOARD hanya
 * mendapat daftar putih tindakan ke depan. Rekomendasi ANALISIS hanya mendapat
 * placeholder skenario dan placeholder kategori. Langkah RUNWAY hanya
 * mendapat daftar putih target harian (K34). Ketersediaan tiap nama mengikuti
 * `names` (peta placeholder dari render.ts).
 */
export function allowedPlaceholders(
  scope: AiScope,
  role: FieldRole,
  names: readonly string[],
): string[] {
  if (role !== "saran")
    return names.filter((n) => !isCardPlaceholder(scope, n));
  if (scope === "ANALISIS") {
    const whitelist = AI_ANALISIS_REKOMENDASI_PLACEHOLDERS as readonly string[];
    return names.filter(
      (n) => whitelist.includes(genericName(n)) || n.endsWith("_tier"),
    );
  }
  const whitelist = (
    scope === "RUNWAY"
      ? AI_RUNWAY_LANGKAH_PLACEHOLDERS
      : AI_DASHBOARD_SARAN_PLACEHOLDERS
  ) as readonly string[];
  return names.filter((n) => whitelist.includes(genericName(n)));
}

/** Kelompok field pada prompt: label untuk model dan perannya. */
const FIELD_GROUPS: Record<AiScope, { label: string; role: FieldRole }[]> = {
  DASHBOARD: [
    { label: "judul dan poin", role: "isi" },
    { label: "saran", role: "saran" },
  ],
  ANALISIS: [
    { label: "ringkasan dan temuan", role: "isi" },
    { label: "rekomendasi", role: "saran" },
  ],
  RUNWAY: [
    { label: "ringkasan", role: "ringkasan" },
    { label: "langkah", role: "saran" },
  ],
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
    ctx.konteks_melewati_batas_aman =
      d.batas_aman_harian !== null && d.kelebihan_per_hari > 0;
    return ctx;
  }
  const r = p as RunwayPayload;
  ctx.konteks_alasan_risiko = r.alasan_risiko ?? "TIDAK_ADA";
  ctx.konteks_melewati_batas_aman =
    r.batas_aman_harian !== null && r.kelebihan_per_hari > 0;
  ctx.konteks_peringatan = r.kode_peringatan.map((c) => WARNING_CONTEXT[c]);
  return ctx;
}

/**
 * Aturan nominal rekomendasi ANALISIS (K33). Contoh benar hanya ditulis bila
 * placeholder skenario memang ditawarkan, agar model tidak meniru nama yang
 * tidak tersedia.
 */
function analisisNominalNote(names: readonly string[]): string {
  const offered = allowedPlaceholders("ANALISIS", "saran", names).some((n) =>
    isNominalUnit(placeholderUnit(n)),
  );
  const wrong = 'Salah: "Pangkas Tersier senilai {pengeluaran_tersier}."';
  if (!offered) {
    return `Daftar rekomendasi tidak memuat placeholder nominal, jadi tulis rekomendasi tanpa nominal. ${wrong}`;
  }
  return `Nominal rekomendasi hanya boleh berupa target penghematan dari placeholder skenario di daftar rekomendasi, bukan total kategori atau nominal pos yang sudah dibelanjakan. Benar: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}." ${wrong}`;
}

/**
 * Aturan nominal langkah RUNWAY (K34). Contoh benar hanya ditulis bila batas
 * aman memang ditawarkan.
 */
function runwayLangkahNote(names: readonly string[]): string {
  const offered = allowedPlaceholders("RUNWAY", "saran", names).some((n) =>
    isNominalUnit(placeholderUnit(n)),
  );
  const wrong =
    'Salah: "Batasi pengeluaran harian sampai batas aman {burn_rate}." ({burn_rate} adalah rata-rata pengeluaran, bukan batas aman.)';
  if (!offered) {
    return `Daftar langkah tidak memuat placeholder nominal, jadi tulis langkah tanpa nominal dan tanpa menyebut saldo. ${wrong}`;
  }
  return `Nominal langkah hanya boleh berupa target harian dari daftar langkah, bukan rata-rata pengeluaran, saldo, atau total. Benar: "Tahan pengeluaran harian di bawah {batas_aman_harian}." ${wrong}`;
}

/**
 * User message per scope (K23): tugas, batas panjang, label kualitatif, NAMA
 * placeholder beserta artinya, dan daftar placeholder per bidang (K28). Nilai
 * placeholder, payload angka, dan nama pos tidak dikirim.
 */
export function buildUserMessage<S extends AiScope>(
  scope: S,
  payload: PayloadByScope[S],
): string {
  const brief = BRIEFS[scope];
  const names = Object.keys(placeholderValues(scope, payload, null));
  const fokus =
    scope === "ANALISIS"
      ? `${brief.fokus} ${analisisNominalNote(names)}`
      : scope === "RUNWAY"
        ? `${brief.fokus} ${runwayLangkahNote(names)}`
        : brief.fokus;
  const list = names.map((n) => {
    const meaning = placeholderMeaning(n);
    if (meaning === null) throw new Error(`Arti placeholder {${n}} belum ada`);
    const note = UNIT_NOTES[placeholderUnit(n)];
    return `{${n}}: ${meaning}${note ? ` (${note})` : ""}`;
  });
  const perField = FIELD_GROUPS[scope].map(({ label, role }) => {
    const allowed = allowedPlaceholders(scope, role, names);
    return `- ${label}: ${
      allowed.length > 0
        ? allowed.map((n) => `{${n}}`).join(", ")
        : "tanpa placeholder"
    }`;
  });
  return [
    `Scope: ${scope}`,
    `Tugas: ${brief.tugas}`,
    `Fokus: ${fokus}`,
    `Batas panjang (placeholder nanti diganti nilai, sisakan ruang): ${brief.batas}`,
    "konteks:",
    JSON.stringify(buildContext(scope, payload), null, 2),
    "placeholder (nama: arti; nilainya diisi aplikasi):",
    ...list,
    "placeholder per bidang (hanya ini yang boleh dipakai di bidang itu):",
    ...perField,
  ].join("\n");
}
