// Skema keluaran narasi per scope dan validasinya (docs/KEPUTUSAN.md, skema
// keluaran Sesi A). Keluaran Gemini dan template memakai struktur yang sama.

import { z } from "zod";

import {
  AI_BURN_RATE_GUARD,
  AI_CATEGORY_WORDS,
  AI_DAILY_UNIT,
  AI_FORBIDDEN_PHRASES,
  AI_OUTPUT_LIMITS,
  AI_STATUS_WORDS,
} from "@/lib/config/constants";

import type { AiScope } from "./payload";
import {
  allowedPlaceholders,
  isNominalUnit,
  placeholderUnit,
  type FieldRole,
} from "./prompt";
import {
  PLACEHOLDER_PATTERN,
  isDailyPlaceholder,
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
  temuan: z
    .array(z.object({ judul: text, detail: text }))
    .min(A.temuanMin)
    .max(A.temuanMax),
  rekomendasi: z
    .array(z.object({ aksi: text }))
    .min(A.rekomendasiMin)
    .max(A.rekomendasiMax),
});

// Penjelasan risiko tidak lagi ditulis AI; server menyusunnya (K28).
export const runwayOutputSchema = z.object({
  ringkasan: text,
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

type TextField = { path: string; value: string; max: number; role: FieldRole };

/** Setiap field teks beserta batas panjangnya setelah placeholder diganti. */
function textFields<S extends AiScope>(
  scope: S,
  out: OutputByScope[S],
): TextField[] {
  if (scope === "DASHBOARD") {
    const o = out as DashboardOutput;
    return [
      { path: "judul", value: o.judul, max: D.judul, role: "judul" },
      ...o.poin.map((p, i) => ({
        path: `poin.${i}.teks`,
        value: p.teks,
        max: D.poinTeks,
        role: "isi" as const,
      })),
      { path: "saran", value: o.saran, max: D.saran, role: "saran" },
    ];
  }
  if (scope === "ANALISIS") {
    const o = out as AnalisisOutput;
    return [
      {
        path: "ringkasan",
        value: o.ringkasan,
        max: A.ringkasan,
        role: "ringkasan",
      },
      ...o.temuan.flatMap((t, i) => [
        {
          path: `temuan.${i}.judul`,
          value: t.judul,
          max: A.temuanJudul,
          role: "isi" as const,
        },
        {
          path: `temuan.${i}.detail`,
          value: t.detail,
          max: A.temuanDetail,
          role: "isi" as const,
        },
      ]),
      ...o.rekomendasi.map((r, i) => ({
        path: `rekomendasi.${i}.aksi`,
        value: r.aksi,
        max: A.aksi,
        role: "saran" as const,
      })),
    ];
  }
  const o = out as RunwayOutput;
  return [
    {
      path: "ringkasan",
      value: o.ringkasan,
      max: R.ringkasan,
      role: "ringkasan",
    },
    ...o.langkah.map((l, i) => ({
      path: `langkah.${i}.aksi`,
      value: l.aksi,
      max: R.aksi,
      role: "saran" as const,
    })),
  ];
}

const DIGIT = /\d/;
// Tanda hubung panjang dan penanda markdown dilarang pada keluaran (aturan 6).
const FORBIDDEN_MARKS = /[\u2013\u2014]|\*\*|^#|`/m;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const SENTENCE_END = /[.!?]+(?=\s|$)/;

/** Kalimat dalam teks mentah (placeholder belum diganti, jadi titik hanya akhir kalimat). */
export function sentencesOf(value: string): string[] {
  return value
    .split(SENTENCE_END)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function startsWithPhrase(sentence: string, phrase: string): boolean {
  return new RegExp(`^${escapeRegExp(phrase)}\\b`, "i").test(sentence);
}

function containsPhrase(value: string, phrase: string): boolean {
  return new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "i").test(value);
}

const WORD = /[a-z]+/g;

/** Kata status (Sehat, Rawan, Kritis) yang muncul utuh di teks. */
function statusWordsIn(value: string): string[] {
  const words = value.toLowerCase().match(WORD) ?? [];
  return words.filter((w) =>
    (AI_STATUS_WORDS as readonly string[]).includes(w),
  );
}

/** Placeholder harian yang diikuti satuan harian lagi, misalnya "{x} per hari". */
function hasDoubleDailyUnit(value: string): boolean {
  for (const m of value.matchAll(PLACEHOLDER_PATTERN)) {
    if (!isDailyPlaceholder(m[1]!)) continue;
    const after = value
      .slice(m.index + m[0].length)
      .trimStart()
      .toLowerCase();
    if (AI_DAILY_UNIT.ikutanTerlarang.some((u) => after.startsWith(u)))
      return true;
  }
  return false;
}

const DAY_WORD = /^\s+hari\b/i;
const DOUBLE_DAY_WORD = /^\s+hari\s+hari\b/i;

/**
 * Masalah satuan setelah placeholder jumlah hari (K25, K34): kata "hari"
 * wajib tepat satu kali sesudahnya.
 */
function dayUnitIssues(value: string): ("hilang" | "ganda")[] {
  const found = new Set<"hilang" | "ganda">();
  for (const m of value.matchAll(PLACEHOLDER_PATTERN)) {
    if (placeholderUnit(m[1]!) !== "HARI") continue;
    const after = value.slice(m.index + m[0].length);
    if (!DAY_WORD.test(after)) found.add("hilang");
    else if (DOUBLE_DAY_WORD.test(after)) found.add("ganda");
  }
  return [...found];
}

/**
 * Rata-rata harian disebut batas aman (K35): {burn_rate} dan frasa "batas
 * aman" dalam satu bidang, tanpa membedakan huruf besar kecil.
 */
function callsBurnRateSafeLimit(value: string): boolean {
  const G = AI_BURN_RATE_GUARD;
  return (
    placeholdersIn(value).includes(G.placeholder) &&
    containsPhrase(value, G.frasa)
  );
}

function isNominalName(name: string): boolean {
  return isNominalUnit(placeholderUnit(name));
}

/**
 * Wajib nominal per keluaran (K36): rekomendasi ANALISIS dan langkah RUNWAY
 * cukup memuat placeholder nominal di paling sedikit satu butir, hanya bila
 * daftar bidang itu menyediakan placeholder nominal.
 */
function listNominalIssue(
  scope: AiScope,
  fields: readonly TextField[],
  names: readonly string[],
): string | null {
  if (scope === "DASHBOARD") return null;
  const allowed = allowedPlaceholders(scope, "saran", names);
  if (!allowed.some(isNominalName)) return null;
  const items = fields.filter((f) => f.role === "saran");
  if (items.some((f) => placeholdersIn(f.value).some(isNominalName)))
    return null;
  const list = scope === "ANALISIS" ? "rekomendasi" : "langkah";
  return `${list}: saran tanpa placeholder nominal`;
}

function isTierPlaceholder(name: string): boolean {
  return name === "tier_terbesar" || name.endsWith("_tier");
}

/**
 * Aturan isi deterministik (K27, K28, KD-18 dan KD-19). Pesan hanya memuat
 * nama kolom, aturan, dan frasa dari daftar terlarang; teks keluaran tidak
 * dikutip. `allowed` adalah placeholder yang ditawarkan untuk field ini dan
 * `status` adalah kata status dari server (huruf kecil).
 */
function contentIssues(
  scope: AiScope,
  field: TextField,
  allowed: readonly string[],
  status: string | null,
): string[] {
  const issues: string[] = [];
  const P = AI_FORBIDDEN_PHRASES;
  const sentences = sentencesOf(field.value);
  for (const sentence of sentences) {
    for (const phrase of P.sapaan) {
      if (startsWithPhrase(sentence, phrase))
        issues.push(`${field.path}: sapaan "${phrase}"`);
    }
    for (const phrase of P.pengisi) {
      if (startsWithPhrase(sentence, phrase))
        issues.push(`${field.path}: kalimat pengisi "${phrase}"`);
    }
  }
  for (const phrase of P.samar) {
    if (containsPhrase(field.value, phrase))
      issues.push(`${field.path}: frasa samar "${phrase}"`);
  }
  for (const phrase of P.istilahTeknis) {
    if (containsPhrase(field.value, phrase))
      issues.push(`${field.path}: istilah teknis "${phrase}"`);
  }
  for (const phrase of P.sebab) {
    if (containsPhrase(field.value, phrase))
      issues.push(`${field.path}: kata sebab "${phrase}"`);
  }
  const bare = field.value.replace(PLACEHOLDER_PATTERN, " ");
  if (status !== null && statusWordsIn(bare).some((w) => w !== status))
    issues.push(`${field.path}: kata status tidak sesuai`);
  if (hasDoubleDailyUnit(field.value))
    issues.push(`${field.path}: satuan harian ganda`);
  for (const problem of dayUnitIssues(field.value))
    issues.push(`${field.path}: satuan hari ${problem}`);
  if (callsBurnRateSafeLimit(field.value))
    issues.push(`${field.path}: burn rate disebut batas aman`);
  if (field.role === "judul" || field.role === "ringkasan") {
    const lower = field.value.trim().toLowerCase();
    if (P.judulGenerik.some((g) => lower.startsWith(g)))
      issues.push(`${field.path}: judul generik`);
  }
  if (
    scope === "ANALISIS" &&
    field.role === "ringkasan" &&
    sentences.length > A.ringkasanKalimat
  ) {
    issues.push(`${field.path}: lebih dari ${A.ringkasanKalimat} kalimat`);
  }
  if (field.role === "saran") {
    const names = placeholdersIn(field.value);
    // Saran DASHBOARD wajib bernominal per kalimat. Rekomendasi ANALISIS dan
    // langkah RUNWAY dihitung per keluaran di validateOutput (K36).
    if (
      scope === "DASHBOARD" &&
      allowed.some(isNominalName) &&
      !names.some(isNominalName)
    )
      issues.push(`${field.path}: saran tanpa placeholder nominal`);
    if (scope === "ANALISIS") {
      const hasCategory =
        names.some(isTierPlaceholder) ||
        AI_CATEGORY_WORDS.some((w) => containsPhrase(field.value, w));
      if (!hasCategory)
        issues.push(`${field.path}: rekomendasi tanpa nama kategori`);
    }
  }
  return issues;
}

export type ValidationResult<S extends AiScope> =
  { ok: true; value: OutputByScope[S] } | { ok: false; issues: string[] };

/**
 * Validasi keluaran: struktur sesuai skema, semua placeholder ada di daftar
 * field-nya (K28), tidak ada digit di luar placeholder, tanpa tanda hubung
 * panjang atau markdown, aturan isi, dan panjang setiap field sesuai batas
 * setelah placeholder diganti dengan `values` (nilai tampilan, termasuk nama
 * pos asli). Status server dibaca dari `values.status_kesehatan`.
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
  const names = Object.keys(values);
  const status = values.status_kesehatan?.toLowerCase() ?? null;
  const fields = textFields(scope, value);
  for (const field of fields) {
    const allowed = allowedPlaceholders(scope, field.role, names);
    for (const name of placeholdersIn(field.value)) {
      if (!allowed.includes(name)) {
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
    issues.push(...contentIssues(scope, field, allowed, status));
    const rendered = renderText(field.value, values);
    if (rendered.length > field.max) {
      issues.push(
        `${field.path}: ${rendered.length} karakter, batas ${field.max}`,
      );
    }
  }
  const listIssue = listNominalIssue(scope, fields, names);
  if (listIssue) issues.push(listIssue);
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
        minItems: String(A.temuanMin),
        maxItems: String(A.temuanMax),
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
    required: ["ringkasan", "langkah"],
    propertyOrdering: ["ringkasan", "langkah"],
  },
};
