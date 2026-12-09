// Skema keluaran narasi per scope dan validasinya (docs/KEPUTUSAN.md, skema
// keluaran Sesi A). Keluaran Gemini dan template memakai struktur yang sama.

import { z } from "zod";

import { AI_OUTPUT_LIMITS } from "@/lib/config/constants";

import type { AiScope } from "./payload";
import {
  PLACEHOLDER_PATTERN,
  placeholdersIn,
  renderText,
  type PlaceholderMap,
} from "./render";

export const POINT_ICONS = [
  "UANG",
  "RUNWAY",
  "PERINGATAN",
  "TREN",
  "HEMAT",
] as const;
export type PointIcon = (typeof POINT_ICONS)[number];

const text = z.string().trim().min(1);

const D = AI_OUTPUT_LIMITS.DASHBOARD;
const A = AI_OUTPUT_LIMITS.ANALISIS;
const R = AI_OUTPUT_LIMITS.RUNWAY;

export const dashboardOutputSchema = z.object({
  judul: text,
  poin: z
    .array(z.object({ ikon: z.enum(POINT_ICONS), teks: text }))
    .min(D.poinMin)
    .max(D.poinMax),
  saran: text,
});

export const analisisOutputSchema = z.object({
  ringkasan: text,
  temuan: z.array(z.object({ judul: text, detail: text })).length(A.temuan),
  rekomendasi: z
    .array(z.object({ aksi: text }))
    .min(A.rekomendasiMin)
    .max(A.rekomendasiMax),
});

export const runwayOutputSchema = z.object({
  ringkasan: text,
  penjelasan_risiko: text,
  langkah: z
    .array(z.object({ aksi: text }))
    .min(R.langkahMin)
    .max(R.langkahMax),
});

export type DashboardOutput = z.infer<typeof dashboardOutputSchema>;
export type AnalisisOutput = z.infer<typeof analisisOutputSchema>;
export type RunwayOutput = z.infer<typeof runwayOutputSchema>;

export type OutputByScope = {
  DASHBOARD: DashboardOutput;
  ANALISIS: AnalisisOutput;
  RUNWAY: RunwayOutput;
};

export const OUTPUT_SCHEMAS = {
  DASHBOARD: dashboardOutputSchema,
  ANALISIS: analisisOutputSchema,
  RUNWAY: runwayOutputSchema,
} as const;

type TextField = { path: string; value: string; max: number };

/** Setiap field teks beserta batas panjangnya setelah placeholder diganti. */
function textFields<S extends AiScope>(
  scope: S,
  out: OutputByScope[S],
): TextField[] {
  if (scope === "DASHBOARD") {
    const o = out as DashboardOutput;
    return [
      { path: "judul", value: o.judul, max: D.judul },
      ...o.poin.map((p, i) => ({
        path: `poin.${i}.teks`,
        value: p.teks,
        max: D.poinTeks,
      })),
      { path: "saran", value: o.saran, max: D.saran },
    ];
  }
  if (scope === "ANALISIS") {
    const o = out as AnalisisOutput;
    return [
      { path: "ringkasan", value: o.ringkasan, max: A.ringkasan },
      ...o.temuan.flatMap((t, i) => [
        { path: `temuan.${i}.judul`, value: t.judul, max: A.temuanJudul },
        { path: `temuan.${i}.detail`, value: t.detail, max: A.temuanDetail },
      ]),
      ...o.rekomendasi.map((r, i) => ({
        path: `rekomendasi.${i}.aksi`,
        value: r.aksi,
        max: A.aksi,
      })),
    ];
  }
  const o = out as RunwayOutput;
  return [
    { path: "ringkasan", value: o.ringkasan, max: R.ringkasan },
    {
      path: "penjelasan_risiko",
      value: o.penjelasan_risiko,
      max: R.penjelasanRisiko,
    },
    ...o.langkah.map((l, i) => ({
      path: `langkah.${i}.aksi`,
      value: l.aksi,
      max: R.aksi,
    })),
  ];
}

const DIGIT = /\d/;
// Tanda hubung panjang dan penanda markdown dilarang pada keluaran (aturan 6).
const FORBIDDEN_MARKS = /[\u2013\u2014]|\*\*|^#|`/m;

export type ValidationResult<S extends AiScope> =
  { ok: true; value: OutputByScope[S] } | { ok: false; issues: string[] };

/**
 * Validasi keluaran: struktur sesuai skema, semua placeholder dikenal, tidak ada
 * digit di luar placeholder, tanpa tanda hubung panjang atau markdown, dan
 * panjang setiap field sesuai batas setelah placeholder diganti dengan
 * `values` (nilai tampilan, termasuk nama pos asli).
 */
export function validateOutput<S extends AiScope>(
  scope: S,
  raw: unknown,
  values: PlaceholderMap,
): ValidationResult<S> {
  const parsed = OUTPUT_SCHEMAS[scope].safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map(
        (i) => `${i.path.join(".") || "(akar)"}: ${i.message}`,
      ),
    };
  }
  const value = parsed.data as OutputByScope[S];
  const issues: string[] = [];
  for (const field of textFields(scope, value)) {
    for (const name of placeholdersIn(field.value)) {
      if (!Object.hasOwn(values, name)) {
        issues.push(`${field.path}: placeholder tidak dikenal {${name}}`);
      }
    }
    const bare = field.value.replace(PLACEHOLDER_PATTERN, "");
    if (DIGIT.test(bare))
      issues.push(`${field.path}: digit di luar placeholder`);
    if (/[{}]/.test(bare))
      issues.push(`${field.path}: kurung kurawal tidak valid`);
    if (FORBIDDEN_MARKS.test(field.value)) {
      issues.push(`${field.path}: tanda hubung panjang atau markdown`);
    }
    const rendered = renderText(field.value, values);
    if (rendered.length > field.max) {
      issues.push(
        `${field.path}: ${rendered.length} karakter, batas ${field.max}`,
      );
    }
  }
  return issues.length === 0 ? { ok: true, value } : { ok: false, issues };
}

// Skema respons untuk Gemini (responseSchema, subset OpenAPI). Batas panjang
// tidak dimasukkan karena dihitung setelah placeholder diganti.
const STRING = { type: "STRING" } as const;

export const GEMINI_RESPONSE_SCHEMAS: Record<
  AiScope,
  Record<string, unknown>
> = {
  DASHBOARD: {
    type: "OBJECT",
    properties: {
      judul: STRING,
      poin: {
        type: "ARRAY",
        minItems: String(D.poinMin),
        maxItems: String(D.poinMax),
        items: {
          type: "OBJECT",
          properties: {
            ikon: { type: "STRING", enum: [...POINT_ICONS] },
            teks: STRING,
          },
          required: ["ikon", "teks"],
          propertyOrdering: ["ikon", "teks"],
        },
      },
      saran: STRING,
    },
    required: ["judul", "poin", "saran"],
    propertyOrdering: ["judul", "poin", "saran"],
  },
  ANALISIS: {
    type: "OBJECT",
    properties: {
      ringkasan: STRING,
      temuan: {
        type: "ARRAY",
        minItems: String(A.temuan),
        maxItems: String(A.temuan),
        items: {
          type: "OBJECT",
          properties: { judul: STRING, detail: STRING },
          required: ["judul", "detail"],
          propertyOrdering: ["judul", "detail"],
        },
      },
      rekomendasi: {
        type: "ARRAY",
        minItems: String(A.rekomendasiMin),
        maxItems: String(A.rekomendasiMax),
        items: {
          type: "OBJECT",
          properties: { aksi: STRING },
          required: ["aksi"],
        },
      },
    },
    required: ["ringkasan", "temuan", "rekomendasi"],
    propertyOrdering: ["ringkasan", "temuan", "rekomendasi"],
  },
  RUNWAY: {
    type: "OBJECT",
    properties: {
      ringkasan: STRING,
      penjelasan_risiko: STRING,
      langkah: {
        type: "ARRAY",
        minItems: String(R.langkahMin),
        maxItems: String(R.langkahMax),
        items: {
          type: "OBJECT",
          properties: { aksi: STRING },
          required: ["aksi"],
        },
      },
    },
    required: ["ringkasan", "penjelasan_risiko", "langkah"],
    propertyOrdering: ["ringkasan", "penjelasan_risiko", "langkah"],
  },
};
