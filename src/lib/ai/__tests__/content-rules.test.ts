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
import { conditionInputs, type Condition } from "./fixtures";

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
    saran: "Kurangi belanja harian sebesar {kelebihan_per_hari} mulai hari ini.",
  },
  ANALISIS: {
    ringkasan: "Belanja Primer jauh melampaui Sekunder dan Tersier.",
    temuan: [
      {
        judul: "Pos paling sering",
        detail: "{pos_tersering} dicatat {pos_tersering_transaksi} kali.",
      },
    ],
    rekomendasi: [
      {
        aksi: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari} per hari.",
      },
    ],
  },
  RUNWAY: {
    ringkasan: "Saldo {saldo_sekarang} tidak cukup sampai akhir bulan.",
    penjelasan_risiko:
      "Belanja harian melewati batas aman sebesar {kelebihan_per_hari}.",
    langkah: [{ aksi: "Tahan pengeluaran harian di bawah {batas_aman_harian}." }],
  },
} as const;

function issuesOf(scope: AiScope, raw: unknown): string[] {
  const r = validateOutput(scope, raw, setup(scope).display);
  return r.ok ? [] : r.issues;
}

describe("batas jumlah butir (K27)", () => {
  test.each(AI_SCOPES.map((s) => [s]))("%s: contoh sah lolos", (scope) => {
    expect(issuesOf(scope, GOOD[scope])).toEqual([]);
  });

  test("DASHBOARD paling banyak dua poin", () => {
    const poin = [...GOOD.DASHBOARD.poin, GOOD.DASHBOARD.poin[0]];
    expect(AI_OUTPUT_LIMITS.DASHBOARD.poinMax).toBe(2);
    expect(issuesOf("DASHBOARD", { ...GOOD.DASHBOARD, poin })).not.toEqual([]);
  });

  test("ANALISIS paling banyak dua temuan dan dua rekomendasi", () => {
    const t = GOOD.ANALISIS.temuan[0];
    const r = GOOD.ANALISIS.rekomendasi[0];
    expect(
      issuesOf("ANALISIS", { ...GOOD.ANALISIS, temuan: [t, t, t] }),
    ).not.toEqual([]);
    expect(
      issuesOf("ANALISIS", { ...GOOD.ANALISIS, rekomendasi: [r, r, r] }),
    ).not.toEqual([]);
    expect(
      issuesOf("ANALISIS", {
        ...GOOD.ANALISIS,
        temuan: [t, t],
        rekomendasi: [r, r],
      }),
    ).toEqual([]);
  });

  test("RUNWAY paling banyak dua langkah", () => {
    const l = GOOD.RUNWAY.langkah[0];
    expect(
      issuesOf("RUNWAY", { ...GOOD.RUNWAY, langkah: [l, l, l] }),
    ).not.toEqual([]);
  });

  test("ringkasan ANALISIS hanya satu kalimat", () => {
    const issues = issuesOf("ANALISIS", {
      ...GOOD.ANALISIS,
      ringkasan: "Primer paling besar. Tersier paling kecil.",
    });
    expect(issues).toEqual(["ringkasan: lebih dari 1 kalimat"]);
  });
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
      temuan: [
        { judul: "Kategori utama", detail: "Belanja tetap besar." },
      ],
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
    ).toContain("langkah.0.aksi: saran tanpa placeholder nominal");
    expect(
      issuesOf("ANALISIS", {
        ...GOOD.ANALISIS,
        rekomendasi: [{ aksi: "Pangkas Tersier {skenario_1_pangkas}." }],
      }),
    ).toContain("rekomendasi.0.aksi: saran tanpa placeholder nominal");
  });

  test("rekomendasi ANALISIS wajib menyebut kategori", () => {
    expect(
      issuesOf("ANALISIS", {
        ...GOOD.ANALISIS,
        rekomendasi: [{ aksi: "Kurangi jajan agar hemat {skenario_1_hemat_per_hari}." }],
      }),
    ).toEqual(["rekomendasi.0.aksi: rekomendasi tanpa nama kategori"]);
    // Placeholder kategori juga diterima.
    expect(
      issuesOf("ANALISIS", {
        ...GOOD.ANALISIS,
        rekomendasi: [
          { aksi: "Tinjau pos di kategori {pos_1_tier} senilai {pos_1_nominal}." },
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
  test("kelebihan_per_hari tersedia di DASHBOARD dan RUNWAY sebagai nominal", () => {
    for (const scope of ["DASHBOARD", "RUNWAY"] as const) {
      const { display } = setup(scope);
      expect(display.kelebihan_per_hari).toMatch(/^Rp/);
    }
    expect(placeholderUnit("kelebihan_per_hari")).toBe("RUPIAH");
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
    "%s: placeholder kartu ditandai, yang lain tidak",
    (scope) => {
      const { payload, display } = setup(scope);
      const message = buildUserMessage(scope, payload);
      for (const name of Object.keys(display)) {
        const line = message
          .split("\n")
          .find((l) => l.startsWith(`{${name}}: `));
        expect(line).toBeDefined();
        expect(line!.includes("sudah tampil di kartu")).toBe(
          isCardPlaceholder(scope, name),
        );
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

  test("penjelasan risiko RUNWAY tidak mengulang chip atau tanggal habis", () => {
    for (const condition of CONDITIONS) {
      const { payload } = setup("RUNWAY", condition);
      const t = buildTemplate("RUNWAY", payload);
      expect(t.penjelasan_risiko).not.toMatch(
        /\{tingkat_risiko\}|\{tanggal_habis\}|risiko (tinggi|sedang|rendah)/i,
      );
    }
  });
});

describe("baris lama ai_feedbacks (PROMPT_VERSION 2.x)", () => {
  const OLD = {
    DASHBOARD: {
      judul: "Ringkasan keuangan Anda",
      poin: [
        { ikon: "UANG", teks: "a" },
        { ikon: "UANG", teks: "b" },
        { ikon: "UANG", teks: "c" },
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
      langkah: [{ aksi: "a" }, { aksi: "b" }, { aksi: "c" }],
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
