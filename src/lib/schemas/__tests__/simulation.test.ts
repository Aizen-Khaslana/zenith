import { describe, expect, test } from "bun:test";

import { simulationInputSchema } from "../simulation";

// PRD 6.6 dan AC-04.6: satu pelanggaran per kolom, pesan Lampiran B.
const V15 = "Target harus bilangan bulat lebih dari 0.";
const V17 = "Target hari harus bilangan bulat, 1 sampai 1.825.";
const V18 = "Nama target wajib diisi, maksimal 60 karakter.";

const valid = {
  title: "Laptop untuk kuliah",
  scenarioType: "BARANG_IMPIAN" as const,
  targetAmount: 3_000_000,
  targetDays: 60,
};

function issues(patch: Record<string, unknown>) {
  const result = simulationInputSchema.safeParse({ ...valid, ...patch });
  expect(result.success).toBe(false);
  return result.error!.issues.map((i) => [i.path.join("."), i.message]);
}

describe("simulationInputSchema", () => {
  test("masukan sah, nama dipangkas spasinya", () => {
    expect(
      simulationInputSchema.parse({ ...valid, title: "  Laptop  " }),
    ).toEqual({ ...valid, title: "Laptop" });
  });

  test.each([
    ["title", "a".repeat(60)],
    ["targetAmount", 1],
    ["targetAmount", 999_999_999],
    ["targetDays", 1],
    ["targetDays", 1_825],
    ["scenarioType", "UTANG"],
  ])("%s = %p diterima", (field, value) => {
    expect(
      simulationInputSchema.safeParse({ ...valid, [field]: value }).success,
    ).toBe(true);
  });

  test.each(["", "   ", "a".repeat(61), undefined])(
    "nama %p: V-18",
    (title) => {
      expect(issues({ title })).toEqual([["title", V18]]);
    },
  );

  test.each([0, -5, 1.5, 1_000_000_000, "3000000", undefined, Number.NaN])(
    "nominal %p: V-15",
    (targetAmount) => {
      expect(issues({ targetAmount })).toEqual([["targetAmount", V15]]);
    },
  );

  test.each([undefined, 0, 1.5, 1_826, "60", -1])(
    "target hari %p: V-17",
    (targetDays) => {
      expect(issues({ targetDays })).toEqual([["targetDays", V17]]);
    },
  );

  test("jenis tidak dikenal ditolak", () => {
    expect(issues({ scenarioType: "CICILAN" }).map(([path]) => path)).toEqual([
      "scenarioType",
    ]);
  });

  test("beberapa kolom salah: satu pesan per kolom", () => {
    expect(issues({ title: "", targetAmount: 0, targetDays: 0 })).toEqual([
      ["title", V18],
      ["targetAmount", V15],
      ["targetDays", V17],
    ]);
  });
});
