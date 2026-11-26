// Engine adalah fungsi murni (PRD Bagian 7, Aturan 3 butir 2): tanpa impor
// Next.js, tRPC, Drizzle, UI, database, jaringan, atau Zod.

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const ENGINE_DIR = join(import.meta.dir, "..");

// Modul yang boleh diimpor kode engine (bukan tes).
const ALLOWED = [
  /^\.\.?\//, // berkas engine lain
  /^@\/lib\/config\/constants$/,
  /^@\/lib\/date\/calendar$/,
  /^@\/lib\/domain\/enums$/,
  /^simple-statistics$/,
];

function engineSources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name.startsWith("__") ? [] : engineSources(path);
    }
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

function importsOf(source: string): string[] {
  const specifiers = [
    ...source.matchAll(/\bfrom\s+["']([^"']+)["']/g),
    ...source.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g),
    ...source.matchAll(/^\s*import\s+["']([^"']+)["']/gm),
    ...source.matchAll(/\brequire\s*\(\s*["']([^"']+)["']\s*\)/g),
  ];
  return specifiers.map((m) => m[1]!);
}

describe("kemurnian lib/engine", () => {
  const files = engineSources(ENGINE_DIR);

  test("ada berkas engine yang diperiksa", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  test.each(files.map((f) => [relative(ENGINE_DIR, f), f]))(
    "%s hanya mengimpor modul yang diizinkan",
    (_name, file) => {
      const forbidden = importsOf(readFileSync(file, "utf8")).filter(
        (spec) => !ALLOWED.some((rule) => rule.test(spec)),
      );
      expect(forbidden).toEqual([]);
    },
  );

  test("pemindai menangkap impor terlarang", () => {
    const sample = [
      'import { eq } from "drizzle-orm";',
      'import type { Db } from "@/server/db";',
      'const m = await import("next/headers");',
      'import "server-only";',
    ].join("\n");
    expect(importsOf(sample)).toEqual([
      "drizzle-orm",
      "@/server/db",
      "next/headers",
      "server-only",
    ]);
  });
});
