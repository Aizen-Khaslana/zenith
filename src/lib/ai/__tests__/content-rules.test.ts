// Aturan isi Sesi B1 (docs/KEPUTUSAN.md K27): batas jumlah butir, validator
// isi, placeholder baru, template per kondisi, dan baris lama.
import { describe, expect, test } from "bun:test";

import {
  AI_CARD_PLACEHOLDERS,
  AI_FORBIDDEN_PHRASES,
  AI_OUTPUT_LIMITS,
} from "@/lib/config/constants";

import { AI_SCOPES, buildPayload, posLabels, type AiScope } from "../payload";
import {
  buildUserMessage,
  isCardPlaceholder,
  placeholderMeaning,
  placeholderUnit,
} from "../prompt";
import { placeholderValues, placeholdersIn, renderContent } from "../render";
import { OUTPUT_SCHEMAS, validateOutput } from "../schema";
import { buildTemplate } from "../template";
import { conditionInputs, padToMin, type Condition } from "./fixtures";

const CONDITIONS: Condition[] = ["SEHAT", "RAWAN", "KRITIS"];

function setup<S extends AiScope>(scope: S, condition: Condition = "RAWAN") {
  const inputs = conditionInputs(condition);
  const payload = buildPayload(scope, inputs);
  return {
    inputs,
    payload,
    display: placeholderValues(scope, payload, posLabels(inputs)),
  };
}

const GOOD = {
  DASHBOARD: {
    judul: "Belanja harian melaju lebih cepat dari batas aman.",
    poin: [
      { ikon: "UANG", teks: "Pos {pos_1} menyerap uang paling banyak." },
      {
        ikon: "PERINGATAN",
        teks: "Belanja harian melewati batas aman sebesar {kelebihan_per_hari}.",
      },
    ],
    saran:
      "Kurangi belanja harian sebesar {kelebihan_per_hari} mulai hari ini.",
  },
  ANALISIS: {
    ringkasan: "Belanja Primer jauh melampaui Sekunder dan Tersier.",
    temuan: [
      {
        judul: "Pos paling sering",
        detail: "{pos_tersering} dicatat {pos_tersering_transaksi} kali.",
      },
      {
        judul: "Sekunder paling ringan",
        detail: "Belanja Sekunder paling kecil di antara kategori.",
      },
    ],
    rekomendasi: [
      {
        aksi: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}.",
      },
      { aksi: "Tunda belanja Sekunder yang bisa menunggu sampai bulan depan." },
    ],
  },
  RUNWAY: {
    ringkasan: "Saldo {saldo_sekarang} tidak cukup sampai akhir bulan.",
    langkah: [
      { aksi: "Tahan pengeluaran harian di bawah {batas_aman_harian}." },
      { aksi: "Catat setiap belanja Tersier sebelum membayar." },
    ],
  },
} as const;

/** Validasi apa adanya, untuk tes jumlah butir. */
function rawIssuesOf(scope: AiScope, raw: unknown): string[] {
  const r = validateOutput(scope, raw, setup(scope).display);
  return r.ok ? [] : r.issues;
}

/** Validasi dengan daftar dilengkapi sampai minimum (K36), untuk tes isi. */
function issuesOf(scope: AiScope, raw: Record<string, unknown>): string[] {
  return rawIssuesOf(scope, padToMin(raw));
}

const D = AI_OUTPUT_LIMITS.DASHBOARD;
const A = AI_OUTPUT_LIMITS.ANALISIS;
const R = AI_OUTPUT_LIMITS.RUNWAY;

function repeat<T>(item: T, n: number): T[] {
  return Array.from({ length: n }, () => item);
}

describe("batas jumlah butir (K36)", () => {
  test("angka batas sesuai K36", () => {
    expect([D.poinMin, D.poinMax]).toEqual([2, 3]);
    expect([A.temuanMin, A.temuanMax]).toEqual([2, 3]);
    expect([A.rekomendasiMin, A.rekomendasiMax]).toEqual([2, 3]);
    expect([R.langkahMin, R.langkahMax]).toEqual([2, 3]);
  });

  test.each(AI_SCOPES.map((s) => [s]))("%s: contoh sah lolos", (scope) => {
    expect(rawIssuesOf(scope, GOOD[scope])).toEqual([]);
  });

  const LISTS = [
    ["DASHBOARD", "poin", D.poinMin, D.poinMax],
    ["ANALISIS", "temuan", A.temuanMin, A.temuanMax],
    ["ANALISIS", "rekomendasi", A.rekomendasiMin, A.rekomendasiMax],
    ["RUNWAY", "langkah", R.langkahMin, R.langkahMax],
  ] as const;

  test.each(LISTS.map((l) => [...l]))(
    "%s %s: minimum dan maksimum lolos, satu di luar batas ditolak",
    (scope, key, min, max) => {
      const good = GOOD[scope] as Record<string, unknown>;
      const item = (good[key] as readonly unknown[])[0];
      const withCount = (n: number) =>
        rawIssuesOf(scope, { ...good, [key]: repeat(item, n) });
      expect(withCount(min)).toEqual([]);
      expect(withCount(max)).toEqual([]);
      expect(withCount(min - 1)).toContain(
        `${key}: Array must contain at least ${min} element(s)`,
      );
      expect(withCount(max + 1)).toContain(
        `${key}: Array must contain at most ${max} element(s)`,
      );
    },
  );

  test("ringkasan ANALISIS 1 sampai 2 kalimat", () => {
    const one = "Primer paling besar.";
    const two = `${one} Tersier paling kecil.`;
    const three = `${two} Sekunder di tengah.`;
    const of = (ringkasan: string) =>
      rawIssuesOf("ANALISIS", { ...GOOD.ANALISIS, ringkasan });
    expect(of(one)).toEqual([]);
    expect(of(two)).toEqual([]);
    expect(of(three)).toEqual([
      `ringkasan: lebih dari ${A.ringkasanKalimat} kalimat`,
    ]);
  });

  // Teks berisi huruf a tanpa placeholder: panjang render sama dengan panjang teks.
  const text = (n: number) => `${"a".repeat(n - 1)}.`;
  const LENGTHS = [
    [
      "DASHBOARD",
      "poin.0.teks",
      D.poinTeks,
      (t: string) => ({
        ...GOOD.DASHBOARD,
        poin: [{ ikon: "UANG", teks: t }, GOOD.DASHBOARD.poin[1]],
      }),
    ],
    [
      "DASHBOARD",
      "saran",
      D.saran,
      (t: string) => ({
        ...GOOD.DASHBOARD,
        saran: `Kurangi {kelebihan_per_hari} ${t}`,
      }),
    ],
    [
      "ANALISIS",
      "ringkasan",
      A.ringkasan,
      (t: string) => ({ ...GOOD.ANALISIS, ringkasan: t }),
    ],
    [
      "ANALISIS",
      "temuan.0.detail",
      A.temuanDetail,
      (t: string) => ({
        ...GOOD.ANALISIS,
        temuan: [
          { judul: "Pos paling sering", detail: t },
          GOOD.ANALISIS.temuan[1],
        ],
      }),
    ],
    [
      "ANALISIS",
      "rekomendasi.1.aksi",
      A.aksi,
      (t: string) => ({
        ...GOOD.ANALISIS,
        rekomendasi: [
          GOOD.ANALISIS.rekomendasi[0],
          { aksi: `Tersier ${t.slice(8)}` },
        ],
      }),
    ],
    [
      "RUNWAY",
      "ringkasan",
      R.ringkasan,
      (t: string) => ({ ...GOOD.RUNWAY, ringkasan: t }),
    ],
    [
      "RUNWAY",
      "langkah.1.aksi",
      R.aksi,
      (t: string) => ({
        ...GOOD.RUNWAY,
        langkah: [GOOD.RUNWAY.langkah[0], { aksi: t }],
      }),
    ],
  ] as const;

  test.each(LENGTHS.map((l) => [l[0], l[1], l[2], l[3]] as const))(
    "%s %s: tepat di batas lolos, satu karakter lebih ditolak",
    (scope, path, max, build) => {
      const { display } = setup(scope);
      const len = (t: string) => {
        const r = validateOutput(scope, build(t), display);
        return r.ok ? [] : r.issues.filter((i) => i.startsWith(`${path}:`));
      };
      // Teks saran memuat placeholder: panjang dasar disesuaikan dengan nilai render.
      const extra =
        path === "saran"
          ? "Kurangi  ".length + display.kelebihan_per_hari!.length
          : 0;
      expect(len(text(max - extra))).toEqual([]);
      expect(len(text(max - extra + 1))).toEqual([
        `${path}: ${max + 1} karakter, batas ${max}`,
      ]);
    },
  );
});

describe("validator isi (K27)", () => {
  test.each(AI_FORBIDDEN_PHRASES.sapaan.map((w) => [w]))(
    "sapaan %s di awal ditolak",
    (word) => {
      const ringkasan = `${word.charAt(0).toUpperCase()}${word.slice(1)}, saldo {saldo_sekarang} menipis.`;
      expect(issuesOf("RUNWAY", { ...GOOD.RUNWAY, ringkasan })).toContain(
        `ringkasan: sapaan "${word}"`,
      );
    },
  );

  test.each(AI_FORBIDDEN_PHRASES.pengisi.map((w) => [w]))(
    "pengisi %s di awal kalimat ditolak",
    (word) => {
      const judul = `Belanja naik. ${word.charAt(0).toUpperCase()}${word.slice(1)} kita lihat.`;
      expect(issuesOf("DASHBOARD", { ...GOOD.DASHBOARD, judul })).toContain(
        `judul: kalimat pengisi "${word}"`,
      );
    },
  );

  test("kata yang hanya berawalan sama tidak ditolak", () => {
    const judul = "Berikutnya belanja Tersier perlu ditahan.";
    expect(issuesOf("DASHBOARD", { ...GOOD.DASHBOARD, judul })).toEqual([]);
    const ringkasan = "Pengeluaran selamat dari lonjakan bulan ini.";
    expect(issuesOf("RUNWAY", { ...GOOD.RUNWAY, ringkasan })).toEqual([]);
  });

  test("frasa samar dan istilah teknis ditolak di mana saja", () => {
    const issues = issuesOf("ANALISIS", {
      ...GOOD.ANALISIS,
      temuan: [{ judul: "Kategori utama", detail: "Belanja tetap besar." }],
      rekomendasi: [
        {
          aksi: "Terapkan skenario pangkas Tersier agar hemat {skenario_1_hemat_per_hari}.",
        },
      ],
    });
    expect(issues).toContain('temuan.0.judul: frasa samar "kategori utama"');
    expect(issues).toContain(
      'rekomendasi.0.aksi: istilah teknis "skenario pangkas"',
    );
  });

  test.each(AI_FORBIDDEN_PHRASES.judulGenerik.map((w) => [w]))(
    "judul generik %s ditolak",
    (phrase) => {
      const judul = `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}`;
      expect(issuesOf("DASHBOARD", { ...GOOD.DASHBOARD, judul })).toContain(
        "judul: judul generik",
      );
    },
  );

  test("saran tanpa placeholder nominal ditolak di ketiga scope", () => {
    expect(
      issuesOf("DASHBOARD", { ...GOOD.DASHBOARD, saran: "Kurangi jajan." }),
    ).toContain("saran: saran tanpa placeholder nominal");
    expect(
      issuesOf("RUNWAY", {
        ...GOOD.RUNWAY,
        langkah: [{ aksi: "Tunda belanja selama {sisa_hari} hari." }],
      }),
    ).toContain("langkah: saran tanpa placeholder nominal");
    expect(
      issuesOf("ANALISIS", {
        ...GOOD.ANALISIS,
        rekomendasi: [{ aksi: "Pangkas Tersier {skenario_1_pangkas}." }],
      }),
    ).toContain("rekomendasi: saran tanpa placeholder nominal");
  });

  test("rekomendasi ANALISIS wajib menyebut kategori", () => {
    expect(
      issuesOf("ANALISIS", {
        ...GOOD.ANALISIS,
        rekomendasi: [
          { aksi: "Kurangi jajan agar hemat {skenario_1_hemat_per_hari}." },
        ],
      }),
    ).toEqual(["rekomendasi.0.aksi: rekomendasi tanpa nama kategori"]);
    // Placeholder kategori juga diterima.
    expect(
      issuesOf("ANALISIS", {
        ...GOOD.ANALISIS,
        rekomendasi: [
          {
            aksi: "Tinjau pos di kategori {pos_1_tier} senilai {pos_1_nominal}.",
          },
        ],
      }),
    ).toEqual([]);
  });

  test("pesan validasi tidak mengutip teks keluaran", () => {
    const secret = "Halo, Kopi Rahasia Zeta.";
    const issues = issuesOf("RUNWAY", { ...GOOD.RUNWAY, ringkasan: secret });
    expect(issues.join(" ")).not.toContain("Kopi Rahasia");
  });
});

describe("placeholder baru dan penanda kartu (K27)", () => {
  test("kelebihan_per_hari tersedia di DASHBOARD dan RUNWAY sebagai nominal harian", () => {
    for (const scope of ["DASHBOARD", "RUNWAY"] as const) {
      const { display } = setup(scope);
      expect(display.kelebihan_per_hari).toMatch(/^Rp[\d.]+ per hari$/);
    }
    expect(placeholderUnit("kelebihan_per_hari")).toBe("RUPIAH_HARIAN");
  });

  test("pos_tersering: nama asli hanya di tampilan, jumlah berupa angka", () => {
    const { display, payload } = setup("ANALISIS");
    expect(display.pos_tersering).toBe("Makan siang kantin");
    expect(display.pos_tersering_tier).toBe("Primer");
    expect(display.pos_tersering_transaksi).toBe("20");
    expect(placeholderUnit("pos_tersering_transaksi")).toBe("ANGKA");
    expect(placeholderUnit("pos_tersering_tier")).toBe("TEKS");
    for (const name of [
      "pos_tersering",
      "pos_tersering_tier",
      "pos_tersering_transaksi",
    ]) {
      const meaning = placeholderMeaning(name);
      expect(meaning).not.toBeNull();
      expect(meaning!).not.toMatch(/\d/);
    }
    const message = buildUserMessage("ANALISIS", payload);
    expect(message).toContain("{pos_tersering_transaksi}: ");
    expect(message).not.toContain("Makan siang kantin");
  });

  test.each(AI_SCOPES.map((s) => [s]))(
    "%s: setiap placeholder punya arti di pesan ke model",
    (scope) => {
      const { payload, display } = setup(scope);
      const message = buildUserMessage(scope, payload);
      for (const name of Object.keys(display)) {
        const line = message
          .split("\n")
          .find((l) => l.startsWith(`{${name}}: `));
        expect(line).toBeDefined();
      }
    },
  );

  test("pos_n pada daftar kartu berlaku untuk semua peringkat", () => {
    expect(AI_CARD_PLACEHOLDERS.ANALISIS).toContain("pos_n");
    expect(isCardPlaceholder("ANALISIS", "pos_3_nominal")).toBe(true);
    expect(isCardPlaceholder("ANALISIS", "pos_tersering")).toBe(false);
    expect(isCardPlaceholder("DASHBOARD", "pos_1")).toBe(false);
  });

  test.each(CONDITIONS.flatMap((c) => AI_SCOPES.map((s) => [c, s] as const)))(
    "%s %s: pesan ke model tanpa digit di luar placeholder",
    (condition, scope) => {
      const { payload } = setup(scope, condition);
      const body = buildUserMessage(scope, payload)
        .split("\n")
        .filter((line) => !line.startsWith("Batas panjang"))
        .join("\n")
        .replace(/\{[a-z0-9_]+\}/g, "");
      expect(body).not.toMatch(/\d/);
    },
  );
});

describe("template mengikuti prinsip yang sama (K27)", () => {
  test.each(CONDITIONS.flatMap((c) => AI_SCOPES.map((s) => [c, s] as const)))(
    "%s %s: lolos validator dan tanpa placeholder kartu di judul atau ringkasan",
    (condition, scope) => {
      const { payload, display } = setup(scope, condition);
      const template = buildTemplate(scope, payload);
      const result = validateOutput(scope, template, display);
      if (!result.ok) throw new Error(result.issues.join("; "));
      const head =
        "judul" in template
          ? template.judul
          : (template as { ringkasan: string }).ringkasan;
      for (const name of placeholdersIn(head)) {
        expect(isCardPlaceholder(scope, name)).toBe(false);
      }
      const rendered = JSON.stringify(renderContent(template, display));
      expect(rendered).not.toMatch(/\{[a-z0-9_]+\}/);
    },
  );
});

describe("baris lama ai_feedbacks (PROMPT_VERSION 2.x)", () => {
  const OLD = {
    DASHBOARD: {
      judul: "Ringkasan keuangan Anda",
      poin: [
        { ikon: "UANG", teks: "a" },
        { ikon: "UANG", teks: "b" },
        { ikon: "UANG", teks: "c" },
        { ikon: "UANG", teks: "d" },
      ],
      saran: "Hemat.",
    },
    ANALISIS: {
      ringkasan: "a",
      temuan: [
        { judul: "a", detail: "a" },
        { judul: "b", detail: "b" },
        { judul: "c", detail: "c" },
      ],
      rekomendasi: [{ aksi: "a" }],
    },
    RUNWAY: {
      ringkasan: "a",
      penjelasan_risiko: "a",
      langkah: [{ aksi: "a" }, { aksi: "b" }, { aksi: "c" }, { aksi: "d" }],
    },
  };

  test.each(AI_SCOPES.map((s) => [s]))(
    "%s: bentuk lama tidak lolos skema tanpa melempar galat",
    (scope) => {
      const parsed = OUTPUT_SCHEMAS[scope].safeParse(
        JSON.parse(JSON.stringify(OLD[scope])),
      );
      expect(parsed.success).toBe(false);
    },
  );
});
