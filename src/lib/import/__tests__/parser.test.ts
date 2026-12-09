import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import * as XLSX from "xlsx";

import { parseSpreadsheetFile } from "../parser";

// Seluruh tes berkas dijalankan pada zona Asia/Jakarta (UTC+7), zona yang
// dulu menggeser tanggal sel Excel satu hari lebih awal (PRD 6.3).
const previousTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "Asia/Jakarta";
});
afterAll(() => {
  if (previousTz === undefined) delete process.env.TZ;
  else process.env.TZ = previousTz;
});

const HEADERS = [
  "Tanggal Transaksi",
  "Nama Transaksi",
  "Nominal",
  "Tipe",
  "Jenis Pengeluaran / Sumber Pemasukan",
];

function xlsxFile(sheet: XLSX.WorkSheet): File {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Transaksi");
  const buf = XLSX.write(wb, {
    type: "array",
    bookType: "xlsx",
  }) as ArrayBuffer;
  return new File([buf], "data.xlsx");
}

describe("parseSpreadsheetFile: tanggal Excel pada TZ=Asia/Jakarta", () => {
  test("zona waktu proses benar-benar UTC+7", () => {
    expect(new Date(2026, 10, 1).getTimezoneOffset()).toBe(-420);
  });

  test("sel tanggal serial (seperti diketik di Excel) tidak bergeser", async () => {
    const sheet: XLSX.WorkSheet = {
      "!ref": "A1:E3",
      A1: { t: "s", v: HEADERS[0] },
      B1: { t: "s", v: HEADERS[1] },
      C1: { t: "s", v: HEADERS[2] },
      D1: { t: "s", v: HEADERS[3] },
      E1: { t: "s", v: HEADERS[4] },
      A2: { t: "n", v: 46_327, z: "yyyy-mm-dd" },
      B2: { t: "s", v: "Makan" },
      C2: { t: "n", v: 15_000 },
      D2: { t: "s", v: "Pengeluaran" },
      E2: { t: "s", v: "Primer" },
      A3: { t: "n", v: 46_356, z: "dd/mm/yyyy" },
      B3: { t: "s", v: "Uang saku" },
      C3: { t: "n", v: 1_000_000 },
      D3: { t: "s", v: "Pemasukan" },
      E3: { t: "s", v: "Internal" },
    };
    const res = await parseSpreadsheetFile(xlsxFile(sheet), "XLSX");
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.rows.map((r) => r.date)).toEqual(["2026-11-01", "2026-11-30"]);
    expect(res.rows[1]?.income_source).toBe("INTERNAL");
  });

  test("sel tanggal berupa teks DD/MM/YYYY dinormalisasi", async () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      HEADERS,
      ["01/11/2026", "Makan", "Rp18.000", "pengeluaran", "tersier"],
    ]);
    const res = await parseSpreadsheetFile(xlsxFile(sheet), "XLSX");
    expect(res).toEqual({
      ok: true,
      rows: [
        {
          date: "2026-11-01",
          label: "Makan",
          amount: 18_000,
          type: "PENGELUARAN",
          expense_tier: "TERSIER",
          income_source: null,
        },
      ],
    });
  });
});

describe("parseSpreadsheetFile: CSV", () => {
  test("titik koma, DD/MM/YYYY, nominal Rp dan desimal nol, label berawalan =", async () => {
    const csv = [
      "﻿nominal;Tipe;TANGGAL TRANSAKSI; Nama Transaksi ;Jenis Pengeluaran;Kolom Lain",
      "15000,00;Pengeluaran;01/11/2026;=Makan;Primer;x",
      ";;;;;",
      "Rp18.000;pengeluaran;2026-11-02;Kopi;tersier;y",
    ].join("\n");
    const res = await parseSpreadsheetFile(new File([csv], "a.csv"), "CSV");
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.rows).toEqual([
      {
        date: "2026-11-01",
        label: "Makan",
        amount: 15_000,
        type: "PENGELUARAN",
        expense_tier: "PRIMER",
        income_source: null,
      },
      {
        date: "2026-11-02",
        label: "Kopi",
        amount: 18_000,
        type: "PENGELUARAN",
        expense_tier: "TERSIER",
        income_source: null,
      },
    ]);
  });

  test("header yang hilang dilaporkan F-03 tanpa membaca posisi kolom", async () => {
    const csv =
      "Tanggal Transaksi,Nama Transaksi,Tipe,Jenis Pengeluaran\n2026-11-01,Makan,Pengeluaran,Primer";
    const res = await parseSpreadsheetFile(new File([csv], "b.csv"), "CSV");
    expect(res).toEqual({ ok: false, code: "F-03", missing: ["Nominal"] });
  });

  test("berkas tanpa header sama sekali melaporkan seluruh header", async () => {
    const res = await parseSpreadsheetFile(new File([""], "c.csv"), "CSV");
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.missing).toEqual(HEADERS);
  });
});
