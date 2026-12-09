// Aturan Sesi B1.1 (docs/KEPUTUSAN.md K28): placeholder per bidang, penjelasan
// risiko dari server, kata sebab, kata status, daftar putih saran DASHBOARD,
// satuan harian, dan batas aman saat saldo habis.
import { describe, expect, test } from "bun:test";

import {
  AI_DAILY_UNIT,
  AI_FORBIDDEN_PHRASES,
  RISK_HIGH_RUNWAY_DAYS,
} from "@/lib/config/constants";
import { computeRiskLevel, computeRiskReason } from "@/lib/engine/risk";
import { RISK_LEVEL_LABELS } from "@/lib/format/labels";

import { AI_SCOPES, buildPayload, posLabels, type AiScope } from "../payload";
import {
  allowedPlaceholders,
  buildUserMessage,
  isCardPlaceholder,
  placeholderUnit,
  SYSTEM_INSTRUCTION,
} from "../prompt";
import { isDailyPlaceholder, placeholderValues } from "../render";
import { riskExplanation } from "../risk-explanation";
import { GEMINI_RESPONSE_SCHEMAS, validateOutput } from "../schema";
import { buildTemplate } from "../template";
import { conditionInputs, type Condition } from "./fixtures";

const CONDITIONS: Condition[] = ["SEHAT", "RAWAN", "KRITIS"];

function setup<S extends AiScope>(scope: S, condition: Condition = "RAWAN") {
  const inputs = conditionInputs(condition);
  const payload = buildPayload(scope, inputs);
  return {
    payload,
    display: placeholderValues(scope, payload, posLabels(inputs)),
  };
}

const BASE = {
  DASHBOARD: {
    judul: "Belanja harian melaju lebih cepat dari batas aman.",
    poin: [{ ikon: "UANG", teks: "Pos {pos_1} menyerap uang paling banyak." }],
    saran: "Tahan pengeluaran harian di bawah {batas_aman_harian}.",
  },
  ANALISIS: {
    ringkasan: "Belanja Primer jauh melampaui Sekunder dan Tersier.",
    temuan: [
      { judul: "Primer paling berat", detail: "Kos dan makan mendominasi." },
    ],
    rekomendasi: [
      {
        aksi: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}.",
      },
    ],
  },
  RUNWAY: {
    ringkasan: "Dana tidak cukup sampai akhir bulan dengan pola sekarang.",
    langkah: [
      { aksi: "Tahan pengeluaran harian di bawah {batas_aman_harian}." },
    ],
  },
} as const;

function issues(
  scope: AiScope,
  patch: Record<string, unknown>,
  condition: Condition = "RAWAN",
): string[] {
  const r = validateOutput(
    scope,
    { ...BASE[scope], ...patch },
    setup(scope, condition).display,
  );
  return r.ok ? [] : r.issues;
}

describe("butir 1: placeholder per bidang", () => {
  test("contoh dasar lolos di semua scope", () => {
    for (const scope of AI_SCOPES) expect(issues(scope, {})).toEqual([]);
  });

  test("RUNWAY: placeholder kartu ditolak di ringkasan dan, sejak K34, di langkah", () => {
    for (const name of [
      "runway_hari",
      "tanggal_habis",
      "burn_rate",
      "tingkat_risiko",
      "status_runway",
    ]) {
      expect(
        issues("RUNWAY", { ringkasan: `Umur dana {${name}} perlu dijaga.` }),
      ).toContain(`ringkasan: placeholder tidak dikenal {${name}}`);
    }
    expect(
      issues("RUNWAY", {
        langkah: [
          { aksi: "Turunkan belanja Tersier dari rata-rata {burn_rate}." },
        ],
      }),
    ).toContain("langkah.0.aksi: placeholder tidak dikenal {burn_rate}");
  });

  test("DASHBOARD dan ANALISIS: placeholder kartu ditolak di judul, poin, ringkasan, dan temuan", () => {
    expect(
      issues("DASHBOARD", { judul: "Saldo {saldo_sekarang} mulai menipis." }),
    ).toContain("judul: placeholder tidak dikenal {saldo_sekarang}");
    expect(
      issues("DASHBOARD", {
        poin: [{ ikon: "UANG", teks: "Rasio bersih {ncf_persen} turun." }],
      }),
    ).toContain("poin.0.teks: placeholder tidak dikenal {ncf_persen}");
    expect(
      issues("ANALISIS", {
        temuan: [
          { judul: "Pos teratas", detail: "{pos_1} menyerap {pos_1_nominal}." },
        ],
      }),
    ).toEqual([
      "temuan.0.detail: placeholder tidak dikenal {pos_1}",
      "temuan.0.detail: placeholder tidak dikenal {pos_1_nominal}",
    ]);
    // K33: rekomendasi ANALISIS hanya menerima placeholder skenario dan
    // kategori, jadi nama dan nominal pos ditolak.
    expect(
      issues("ANALISIS", {
        rekomendasi: [
          {
            aksi: "Kurangi belanja Primer di pos {pos_1} sebesar {pos_1_nominal}.",
          },
        ],
      }),
    ).toEqual([
      "rekomendasi.0.aksi: placeholder tidak dikenal {pos_1}",
      "rekomendasi.0.aksi: placeholder tidak dikenal {pos_1_nominal}",
    ]);
  });

  test.each(AI_SCOPES.map((s) => [s]))(
    "%s: daftar per bidang di pesan ke model sesuai allowedPlaceholders",
    (scope) => {
      const { payload, display } = setup(scope);
      const message = buildUserMessage(scope, payload);
      const lines = message.split("\n");
      const start = lines.findIndex((l) =>
        l.startsWith("placeholder per bidang"),
      );
      expect(start).toBeGreaterThan(0);
      const fieldLines = lines.slice(start + 1);
      const names = Object.keys(display);
      for (const line of fieldLines) {
        const listed = [...line.matchAll(/\{([a-z0-9_]+)\}/g)].map(
          (m) => m[1]!,
        );
        const label = line.slice(2, line.indexOf(":"));
        const role = /saran|rekomendasi|langkah/.test(label) ? "saran" : "isi";
        expect(listed).toEqual(allowedPlaceholders(scope, role, names));
        if (role !== "saran") {
          expect(listed.some((n) => isCardPlaceholder(scope, n))).toBe(false);
        }
      }
    },
  );
});

describe("butir 2: penjelasan risiko ditulis server", () => {
  test("RUNWAY tanpa penjelasan_risiko di skema Gemini dan prompt", () => {
    const schema = GEMINI_RESPONSE_SCHEMAS.RUNWAY as { properties: object };
    expect(Object.keys(schema.properties)).toEqual(["ringkasan", "langkah"]);
    const { payload } = setup("RUNWAY");
    expect(buildUserMessage("RUNWAY", payload)).not.toContain(
      "penjelasan_risiko",
    );
    expect(SYSTEM_INSTRUCTION).not.toContain("penjelasan risiko");
    expect("penjelasan_risiko" in buildTemplate("RUNWAY", payload)).toBe(false);
  });

  const CHIP_WORDS = [
    "risiko",
    "saldo",
    "habis",
    ...Object.values(RISK_LEVEL_LABELS).map((w) => w.toLowerCase()),
  ];

  test.each(CONDITIONS.map((c) => [c]))(
    "%s: kalimat sesuai kode alasan, tanpa kata chip dan tanpa angka kartu",
    (condition) => {
      const { payload, display } = setup("RUNWAY", condition);
      const text = riskExplanation(payload);
      const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
      for (const w of CHIP_WORDS) expect(words).not.toContain(w);
      for (const name of ["runway_hari", "tanggal_habis", "burn_rate"]) {
        const value = display[name];
        if (value) expect(text).not.toContain(value.replace(/ per hari$/, ""));
      }
      expect(text).not.toMatch(/[\u2013\u2014]/);
    },
  );

  test("setiap kode alasan menghasilkan kalimat berbeda", () => {
    const base = {
      status_runway: "ESTIMASI_RATA_RATA" as const,
      sisa_hari: 20,
    };
    const texts = new Set([
      riskExplanation({ ...base, alasan_risiko: "SALDO_HABIS" }),
      riskExplanation({ ...base, alasan_risiko: "RUNWAY_SANGAT_PENDEK" }),
      riskExplanation({
        ...base,
        alasan_risiko: "RUNWAY_KURANG_DARI_SISA_HARI",
      }),
      riskExplanation({ ...base, alasan_risiko: null }),
      riskExplanation({
        ...base,
        status_runway: "DATA_TIDAK_CUKUP",
        alasan_risiko: null,
      }),
    ]);
    expect(texts.size).toBe(5);
    expect(
      riskExplanation({
        ...base,
        alasan_risiko: "RUNWAY_KURANG_DARI_SISA_HARI",
      }),
    ).toContain("20 hari");
    expect(
      riskExplanation({ ...base, alasan_risiko: "RUNWAY_SANGAT_PENDEK" }),
    ).toContain(`${RISK_HIGH_RUNWAY_DAYS} hari`);
  });

  test("kode alasan konsisten dengan tingkat risiko engine", () => {
    const cases = [
      {
        runwayStatus: "HABIS",
        runwayDays: 0,
        currentBalance: -1,
        remainingDays: 20,
      },
      {
        runwayStatus: "NORMAL",
        runwayDays: 3,
        currentBalance: 50_000,
        remainingDays: 20,
      },
      {
        runwayStatus: "NORMAL",
        runwayDays: 10,
        currentBalance: 50_000,
        remainingDays: 20,
      },
      {
        runwayStatus: "NORMAL",
        runwayDays: 30,
        currentBalance: 50_000,
        remainingDays: 20,
      },
      {
        runwayStatus: "TIDAK_TERHINGGA",
        runwayDays: null,
        currentBalance: 50_000,
        remainingDays: 20,
      },
    ] as const;
    const got = cases.map((c) => [computeRiskReason(c), computeRiskLevel(c)]);
    expect(got).toEqual([
      ["SALDO_HABIS", "TINGGI"],
      ["RUNWAY_SANGAT_PENDEK", "TINGGI"],
      ["RUNWAY_KURANG_DARI_SISA_HARI", "SEDANG"],
      [null, "RENDAH"],
      [null, "RENDAH"],
    ]);
  });
});

describe("butir 3: kata sebab dilarang", () => {
  test.each(AI_FORBIDDEN_PHRASES.sebab.map((w) => [w]))("%s", (word) => {
    expect(
      issues("DASHBOARD", { judul: `Belanja harian naik ${word} pos kos.` }),
    ).toContain(`judul: kata sebab "${word}"`);
    expect(
      issues("ANALISIS", {
        rekomendasi: [
          {
            aksi: `Pangkas Tersier {skenario_1_pangkas} ${word} hemat {skenario_1_hemat_per_hari}.`,
          },
        ],
      }),
    ).toContain(`rekomendasi.0.aksi: kata sebab "${word}"`);
  });

  test("kata yang hanya memuat potongan kata sebab tidak ditolak", () => {
    expect(
      issues("RUNWAY", {
        ringkasan: "Akibatnya dana menipis sebelum akhir bulan.",
      }),
    ).toEqual([]);
  });
});

describe("butir 4: kata status harus sama dengan status server", () => {
  test("status lain ditolak tanpa membedakan huruf besar kecil", () => {
    expect(
      issues("DASHBOARD", { judul: "Arus kas masih sehat bulan ini." }),
    ).toEqual(["judul: kata status tidak sesuai"]);
    // Ringkasan ANALISIS juga kena larangan kata status K33.
    expect(
      issues("ANALISIS", {
        ringkasan: "Belanja Primer membuat kondisi KRITIS.",
      }),
    ).toEqual([
      "ringkasan: kata status tidak sesuai",
      "ringkasan: kata status di ringkasan ANALISIS",
    ]);
  });

  test("status yang sama dan kata turunan lolos", () => {
    expect(
      issues("DASHBOARD", {
        judul: "Arus kas Rawan, belanja harian perlu ditahan.",
      }),
    ).toEqual([]);
    expect(
      issues("DASHBOARD", {
        judul: "Kesehatan arus kas bergantung pada pos kos.",
      }),
    ).toEqual([]);
    expect(
      issues(
        "DASHBOARD",
        { judul: "Arus kas sehat dengan sisa cukup." },
        "SEHAT",
      ),
    ).toEqual([]);
  });
});

describe("butir 5: daftar putih saran DASHBOARD", () => {
  test("nominal pos dan total ditolak sebagai target", () => {
    expect(
      issues("DASHBOARD", {
        saran: "Kurangi belanja {pos_1} sebesar {pos_1_nominal}.",
      }),
    ).toEqual([
      "saran: placeholder tidak dikenal {pos_1}",
      "saran: placeholder tidak dikenal {pos_1_nominal}",
    ]);
    expect(
      issues("DASHBOARD", {
        saran: "Tekan pengeluaran di bawah {total_pengeluaran}.",
      }),
    ).toContain("saran: placeholder tidak dikenal {total_pengeluaran}");
  });

  test("saat saldo habis, skenario hemat menjadi satu-satunya target nominal", () => {
    const { display } = setup("DASHBOARD", "KRITIS");
    const allowed = allowedPlaceholders(
      "DASHBOARD",
      "saran",
      Object.keys(display),
    );
    expect(allowed).toEqual([
      "skenario_1_pangkas",
      "skenario_1_hemat_per_hari",
      "skenario_2_pangkas",
      "skenario_2_hemat_per_hari",
    ]);
    expect(
      issues(
        "DASHBOARD",
        {
          saran:
            "Pangkas belanja Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}.",
        },
        "KRITIS",
      ),
    ).toEqual([]);
  });

  test("tanpa nominal yang tersedia, saran tidak wajib bernominal", () => {
    expect(
      validateOutput(
        "DASHBOARD",
        {
          ...BASE.DASHBOARD,
          saran: "Catat setiap pengeluaran baru sebelum berbelanja lagi.",
        },
        { status_kesehatan: "Kritis", pos_1: "Kos" },
      ),
    ).toMatchObject({ ok: true });
  });
});

describe("butir 6: satuan harian", () => {
  test("placeholder harian dirender dengan per hari", () => {
    const names = new Set<string>();
    for (const scope of AI_SCOPES) {
      const { display } = setup(scope);
      for (const [name, value] of Object.entries(display)) {
        if (!isDailyPlaceholder(name)) continue;
        names.add(name.replace(/^skenario_\d+/, "skenario_n"));
        expect(value).toMatch(/^Rp[\d.]+ per hari$/);
        expect(placeholderUnit(name)).toBe("RUPIAH_HARIAN");
      }
    }
    expect([...names].sort()).toEqual([
      "batas_aman_harian",
      "burn_rate",
      "kelebihan_per_hari",
      "skenario_n_hemat_per_hari",
    ]);
  });

  test.each(AI_DAILY_UNIT.ikutanTerlarang.map((u) => [u]))(
    'satuan ganda "%s" ditolak',
    (unit) => {
      expect(
        issues("RUNWAY", {
          langkah: [
            {
              aksi: `Tahan belanja harian di bawah {batas_aman_harian} ${unit}.`,
            },
          ],
        }),
      ).toContain("langkah.0.aksi: satuan harian ganda");
    },
  );

  test("keterangan placeholder harian di pesan ke model", () => {
    const { payload } = setup("RUNWAY");
    expect(buildUserMessage("RUNWAY", payload)).toContain(
      `{burn_rate}: rata-rata pengeluaran per hari (sudah memuat Rp dan ${AI_DAILY_UNIT.akhiran})`,
    );
  });

  test.each(CONDITIONS.flatMap((c) => AI_SCOPES.map((s) => [c, s] as const)))(
    "%s %s: template tanpa satuan ganda",
    (condition, scope) => {
      const { payload, display } = setup(scope, condition);
      const r = validateOutput(scope, buildTemplate(scope, payload), display);
      if (!r.ok) throw new Error(r.issues.join("; "));
    },
  );
});

describe("butir 8: batas aman saat saldo habis", () => {
  test("engine memberi batas aman kosong pada fixture KRITIS (saldo negatif)", () => {
    for (const scope of ["DASHBOARD", "RUNWAY"] as const) {
      const { payload, display } = setup(scope, "KRITIS");
      expect(payload.saldo_sekarang).toBeLessThan(0);
      expect(payload.batas_aman_harian).toBeNull();
      expect(display.batas_aman_harian).toBeUndefined();
      expect(display.kelebihan_per_hari).toBeUndefined();
    }
  });

  test("angka Rp218.172 pada uji B1 adalah rata-rata pengeluaran per hari", () => {
    const { display } = setup("RUNWAY", "KRITIS");
    expect(display.burn_rate).toBe("Rp218.172 per hari");
  });
});
