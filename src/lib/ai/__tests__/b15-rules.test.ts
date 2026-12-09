// Aturan Sesi B1.5 (docs/KEPUTUSAN.md K36): jumlah dan panjang keluaran AI
// dilonggarkan, wajib nominal dihitung per keluaran untuk rekomendasi
// ANALISIS dan langkah RUNWAY. Tanpa panggilan Gemini.
import { describe, expect, test } from "bun:test";

import {
  AI_MAX_OUTPUT_TOKENS,
  AI_OUTPUT_LIMITS,
  PROMPT_VERSION,
} from "@/lib/config/constants";

import { AI_SCOPES, buildPayload, posLabels, type AiScope } from "../payload";
import { buildUserMessage } from "../prompt";
import { placeholderValues } from "../render";
import { GEMINI_RESPONSE_SCHEMAS, validateOutput } from "../schema";
import { buildTemplate } from "../template";
import { conditionInputs, type Condition } from "./fixtures";

const CONDITIONS: Condition[] = ["SEHAT", "RAWAN", "KRITIS"];
const D = AI_OUTPUT_LIMITS.DASHBOARD;
const A = AI_OUTPUT_LIMITS.ANALISIS;
const R = AI_OUTPUT_LIMITS.RUNWAY;

function setup<S extends AiScope>(scope: S, condition: Condition = "RAWAN") {
  const inputs = conditionInputs(condition);
  const payload = buildPayload(scope, inputs);
  return {
    payload,
    display: placeholderValues(scope, payload, posLabels(inputs)),
  };
}

function issues(
  scope: AiScope,
  raw: unknown,
  condition: Condition = "RAWAN",
): string[] {
  const r = validateOutput(scope, raw, setup(scope, condition).display);
  return r.ok ? [] : r.issues;
}

const ANALISIS_BASE = {
  ringkasan: "Belanja Primer paling besar di antara kategori.",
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
};

const RUNWAY_BASE = {
  ringkasan: "Saldo {saldo_sekarang} perlu dijaga sampai akhir bulan.",
};

const NO_NOMINAL = {
  rekomendasi: "Tunda belanja Sekunder yang bisa menunggu sampai bulan depan.",
  langkah: "Catat setiap belanja Tersier sebelum membayar.",
};
const WITH_NOMINAL = {
  rekomendasi:
    "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}.",
  langkah: "Tahan pengeluaran harian di bawah {batas_aman_harian}.",
};

test("PROMPT_VERSION dan batas token (K36)", () => {
  expect(PROMPT_VERSION).toBe("3.5.0");
  expect(AI_MAX_OUTPUT_TOKENS).toBe(1_024);
});

describe("wajib nominal per keluaran (K36)", () => {
  test.each(CONDITIONS.map((c) => [c]))(
    "%s: satu rekomendasi bernominal cukup, nol ditolak",
    (condition) => {
      const one = issues(
        "ANALISIS",
        {
          ...ANALISIS_BASE,
          rekomendasi: [
            { aksi: NO_NOMINAL.rekomendasi },
            { aksi: WITH_NOMINAL.rekomendasi },
          ],
        },
        condition,
      );
      expect(one).toEqual([]);
      const none = issues(
        "ANALISIS",
        {
          ...ANALISIS_BASE,
          rekomendasi: [
            { aksi: NO_NOMINAL.rekomendasi },
            { aksi: "Catat setiap belanja Tersier sebelum membayar." },
          ],
        },
        condition,
      );
      expect(none).toEqual(["rekomendasi: saran tanpa placeholder nominal"]);
    },
  );

  test.each(CONDITIONS.map((c) => [c]))(
    "%s: satu langkah bernominal cukup, nol ditolak",
    (condition) => {
      const { display } = setup("RUNWAY", condition);
      // Tanpa batas aman, {burn_rate} tetap nominal yang tersedia di langkah.
      const nominal =
        "batas_aman_harian" in display
          ? WITH_NOMINAL.langkah
          : "Tunda belanja Tersier sampai pemasukan baru menutup pengeluaran {burn_rate}.";
      expect(
        issues(
          "RUNWAY",
          {
            ...RUNWAY_BASE,
            langkah: [{ aksi: NO_NOMINAL.langkah }, { aksi: nominal }],
          },
          condition,
        ),
      ).toEqual([]);
      expect(
        issues(
          "RUNWAY",
          {
            ...RUNWAY_BASE,
            langkah: [
              { aksi: NO_NOMINAL.langkah },
              { aksi: "Tunda belanja Sekunder sampai akhir bulan." },
            ],
          },
          condition,
        ),
      ).toEqual(["langkah: saran tanpa placeholder nominal"]);
    },
  );

  test("saran DASHBOARD tetap wajib bernominal per kalimat", () => {
    const base = {
      judul: "Belanja harian melaju lebih cepat dari batas aman.",
      poin: [
        { ikon: "UANG", teks: "Pos {pos_1} menyerap uang paling banyak." },
        {
          ikon: "TREN",
          teks: "Pengeluaran harian cenderung {arah_tren} selama periode ini.",
        },
      ],
    };
    expect(
      issues("DASHBOARD", {
        ...base,
        saran: "Tahan pengeluaran harian di bawah {batas_aman_harian}.",
      }),
    ).toEqual([]);
    expect(
      issues("DASHBOARD", { ...base, saran: "Kurangi jajan mulai hari ini." }),
    ).toEqual(["saran: saran tanpa placeholder nominal"]);
  });
});

describe("responseSchema mengikuti batas K36", () => {
  const items = (scope: AiScope, key: string) => {
    const schema = GEMINI_RESPONSE_SCHEMAS[scope] as {
      properties: Record<string, { minItems?: string; maxItems?: string }>;
    };
    const prop = schema.properties[key]!;
    return [prop.minItems, prop.maxItems];
  };

  test("minItems dan maxItems", () => {
    expect(items("DASHBOARD", "poin")).toEqual([
      String(D.poinMin),
      String(D.poinMax),
    ]);
    expect(items("ANALISIS", "temuan")).toEqual([
      String(A.temuanMin),
      String(A.temuanMax),
    ]);
    expect(items("ANALISIS", "rekomendasi")).toEqual([
      String(A.rekomendasiMin),
      String(A.rekomendasiMax),
    ]);
    expect(items("RUNWAY", "langkah")).toEqual([
      String(R.langkahMin),
      String(R.langkahMax),
    ]);
    expect(items("DASHBOARD", "poin")).toEqual(["2", "3"]);
  });
});

describe("prompt mengikuti batas K36", () => {
  test.each(AI_SCOPES.map((s) => [s]))(
    "%s: baris batas memuat angka baru",
    (scope) => {
      const msg = buildUserMessage(scope, setup(scope).payload);
      const batas = msg.split("\n").find((l) => l.startsWith("Batas panjang"));
      expect(batas).toBeDefined();
      if (scope === "DASHBOARD") {
        expect(batas).toContain(`poin ${D.poinMin} sampai ${D.poinMax} butir`);
        expect(batas).toContain(`paling banyak ${D.poinTeks} karakter`);
        expect(batas).toContain(`paling banyak ${D.saran} karakter`);
      } else if (scope === "ANALISIS") {
        expect(batas).toContain(
          `ringkasan paling banyak ${A.ringkasanKalimat} kalimat dan ${A.ringkasan} karakter`,
        );
        expect(batas).toContain(
          `temuan ${A.temuanMin} sampai ${A.temuanMax} butir`,
        );
        expect(batas).toContain(`detail paling banyak ${A.temuanDetail}`);
        expect(batas).toContain(
          `rekomendasi ${A.rekomendasiMin} sampai ${A.rekomendasiMax} butir`,
        );
        expect(batas).toContain(`paling banyak ${A.aksiKata} kata`);
      } else {
        expect(batas).toContain(
          `ringkasan paling banyak ${R.ringkasanKalimat} kalimat dan ${R.ringkasan} karakter`,
        );
        expect(batas).toContain(
          `langkah ${R.langkahMin} sampai ${R.langkahMax} butir`,
        );
        expect(batas).toContain(`paling banyak ${R.aksiKata} kata`);
      }
    },
  );

  test.each(AI_SCOPES.map((s) => [s]))(
    "%s: panduan isi tanpa contoh Benar",
    (scope) => {
      const msg = buildUserMessage(scope, setup(scope).payload);
      const fokus = msg.split("\n").find((l) => l.startsWith("Fokus:"))!;
      expect(fokus).not.toContain("Benar");
      const expected = {
        DASHBOARD: "setiap poin membahas hal yang berbeda",
        ANALISIS: "setiap rekomendasi berupa tindakan berbeda",
        RUNWAY: "setiap langkah berupa tindakan berbeda",
      }[scope];
      expect(fokus).toContain(expected);
    },
  );
});

describe("template 3 scope x 3 kondisi lolos validator K36", () => {
  test.each(
    AI_SCOPES.flatMap((s) => CONDITIONS.map((c) => [s, c])) as [
      AiScope,
      Condition,
    ][],
  )("%s %s", (scope, condition) => {
    const { payload, display } = setup(scope, condition);
    const out = buildTemplate(scope, payload);
    const r = validateOutput(scope, out, display);
    expect(r.ok ? [] : r.issues).toEqual([]);
  });
});
