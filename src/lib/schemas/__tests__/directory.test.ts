import { describe, expect, test } from "bun:test";

import { MAX_DIRECTORY_NAME_LENGTH } from "@/lib/config/constants";
import { VALIDATION_MESSAGES } from "@/lib/messages";

import { directoryNameSchema } from "../directory";

// PRD 5.2: nama 1 sampai 100 karakter setelah spasi tepi dibuang (V-16).
describe("directoryNameSchema", () => {
  test("spasi tepi dibuang", () => {
    expect(directoryNameSchema.parse("  Keuangan November  ")).toBe(
      "Keuangan November",
    );
  });

  test("100 karakter diterima, juga bila diapit spasi", () => {
    const name = "a".repeat(MAX_DIRECTORY_NAME_LENGTH);
    expect(directoryNameSchema.parse(name)).toBe(name);
    expect(directoryNameSchema.parse(`  ${name}  `)).toBe(name);
  });

  test.each([
    ["kosong", ""],
    ["hanya spasi", "    "],
    ["101 karakter", "a".repeat(MAX_DIRECTORY_NAME_LENGTH + 1)],
    ["bukan teks", 12],
  ])("%s: tepat satu issue V-16 dengan pesan Lampiran B", (_name, value) => {
    const result = directoryNameSchema.safeParse(value);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => [i.message, i.path])).toEqual([
      [VALIDATION_MESSAGES["V-16"], []],
    ]);
  });

  test("pesan V-16 sesuai Lampiran B", () => {
    expect(VALIDATION_MESSAGES["V-16"]).toBe(
      "Nama direktori wajib diisi, maksimal 100 karakter.",
    );
  });
});
