import { describe, expect, test } from "bun:test";

import { fixture } from "@/lib/engine/__fixtures__/fixtures";
import { computeBasics } from "@/lib/engine/basics";
import { simulate } from "@/lib/engine/simulator";
import type { HealthStatus } from "@/lib/domain/enums";

import {
  buildAssessment,
  buildStrategies,
  defaultStrategy,
  simulationNotes,
} from "../simulation-view";

// PRD 5.5 butir 3 sampai 8 dan AC-04.1 sampai AC-04.7.

function resultOf(
  base: "D-01" | "D-02" | "D-15",
  healthStatus: HealthStatus,
  targetAmount: number,
  targetDays: number,
) {
  const f = fixture(base);
  const b = computeBasics({
    openingBalance: f.openingBalance,
    transactions: f.transactions,
  });
  return {
    expenseTersier: b.expenseTersier,
    result: simulate({ ...b, healthStatus, targetAmount, targetDays }),
  };
}

describe("buildAssessment", () => {
  test("AC-04.4: sisa kas sudah cukup", () => {
    const { result } = resultOf("D-01", "HEALTHY", 500_000, 60);
    expect(buildAssessment(result)).toEqual({
      label: "Realistis",
      tone: "HEALTHY",
      lines: [
        "Target sudah terjangkau dari sisa kas saat ini",
        "Sisa kas setelah membeli: Rp113.000",
      ],
    });
  });

  test("AC-04.1: Realistis dengan pola saat ini", () => {
    const { result } = resultOf("D-01", "HEALTHY", 2_000_000, 60);
    expect(buildAssessment(result)).toEqual({
      label: "Realistis",
      tone: "HEALTHY",
      lines: [
        "Kebutuhan per hari: Rp23.117",
        "Sisihan saat ini: Rp29.500 per hari",
        "Dengan pola saat ini, target tercapai dalam 48 hari",
      ],
    });
  });

  test("AC-04.2: Bisa dengan penghematan", () => {
    const { result } = resultOf("D-01", "HEALTHY", 3_000_000, 60);
    expect(buildAssessment(result)).toEqual({
      label: "Bisa dengan penghematan",
      tone: "CAUTION",
      lines: [
        "Kebutuhan per hari: Rp39.784",
        "Sisihan saat ini: Rp29.500 per hari",
        "Sisihan dengan hemat 50%: Rp53.036 per hari",
        "Pemangkasan tersier: 22%",
        "Perkiraan: 81 hari dengan pola saat ini, 46 hari dengan hemat 50%",
      ],
    });
  });

  test("AC-04.3: Tidak realistis", () => {
    const { result } = resultOf("D-01", "HEALTHY", 12_000_000, 60);
    expect(buildAssessment(result)).toEqual({
      label: "Tidak realistis",
      tone: "CRITICAL",
      lines: [
        "Kebutuhan per hari: Rp189.784",
        "Sisihan saat ini: Rp29.500 per hari",
        "Sisihan dengan hemat 50%: Rp53.036 per hari",
        "Perkiraan: 386 hari dengan pola saat ini, 215 hari dengan hemat 50%",
      ],
    });
  });

  test("AC-04.5: sisihan tidak positif tanpa angka negatif", () => {
    const { result } = resultOf("D-02", "CRITICAL", 1_000_000, 60);
    expect(buildAssessment(result).lines).toEqual([
      "Kebutuhan per hari: Rp16.667",
      "Sisihan saat ini: Belum ada sisa untuk disisihkan",
      "Sisihan dengan hemat 50%: Belum ada sisa untuk disisihkan",
      "Perkiraan: Tidak tersedia dengan pola saat ini",
    ]);
  });

  test("perkiraan di atas 1.825 hari", () => {
    // D-01, target 999.999.999 dalam 1.825 hari: perkiraan jauh di atas batas.
    const { result } = resultOf("D-01", "HEALTHY", 999_999_999, 1_825);
    expect(buildAssessment(result).lines.at(-1)).toBe(
      "Perkiraan: lebih dari 1.825 hari dengan pola saat ini, lebih dari 1.825 hari dengan hemat 50%",
    );
  });
});

describe("buildStrategies", () => {
  test("AC-04.2: Hemat pada hasil kuning", () => {
    const { result, expenseTersier } = resultOf("D-01", "HEALTHY", 3_000_000, 60);
    const hemat = buildStrategies(result, expenseTersier).find(
      (s) => s.id === "HEMAT",
    );
    expect(hemat).toEqual({
      id: "HEMAT",
      title: "Hemat",
      available: true,
      main: "Pangkas pengeluaran tersier 22% (sekitar Rp10.356 per hari)",
      second: null,
    });
  });

  test("AC-04.3: keempat strategi pada hasil merah", () => {
    const { result, expenseTersier } = resultOf(
      "D-01",
      "HEALTHY",
      12_000_000,
      60,
    );
    expect(
      buildStrategies(result, expenseTersier).map((s) => [
        s.id,
        s.main,
        s.second,
      ]),
    ).toEqual([
      ["HEMAT", "Pemangkasan tersier 50% belum cukup", null],
      ["PERPANJANG", "386 hari", "215 hari dengan hemat 50%"],
      ["TURUNKAN", "Rp2.383.000", "Rp3.795.142 dengan hemat 50%"],
      ["TAMBAH", "Rp160.284 per hari", "Rp136.748 per hari dengan hemat 50%"],
    ]);
  });

  test("AC-04.5: strategi tidak tersedia dan tambahan pemasukan", () => {
    const { result, expenseTersier } = resultOf(
      "D-02",
      "CRITICAL",
      1_000_000,
      60,
    );
    const byId = Object.fromEntries(
      buildStrategies(result, expenseTersier).map((s) => [s.id, s]),
    );
    expect(byId.PERPANJANG).toMatchObject({
      available: false,
      main: "Tidak tersedia dengan pola saat ini",
    });
    expect(byId.TURUNKAN).toMatchObject({
      available: false,
      main: "Tidak tersedia dengan pola saat ini",
    });
    expect(byId.TAMBAH).toMatchObject({
      available: true,
      main: "Rp59.524 per hari",
      second: "Rp35.239 per hari dengan hemat 50%",
    });
  });

  test("tambahan 0 dan baris kedua tersembunyi tanpa tersier", () => {
    // S-03 hemat 50%: tambahan 0.
    const s03 = resultOf("D-01", "HEALTHY", 3_000_000, 60);
    const tambah = buildStrategies(s03.result, s03.expenseTersier).find(
      (s) => s.id === "TAMBAH",
    );
    expect(tambah?.second).toBe(
      "Tidak perlu tambahan pemasukan dengan hemat 50%",
    );
    // S-09: tanpa pengeluaran tersier.
    const s09 = resultOf("D-15", "HEALTHY", 700_001, 10);
    expect(
      buildStrategies(s09.result, s09.expenseTersier).map((s) => s.second),
    ).toEqual([null, null, null, null]);
  });
});

describe("defaultStrategy", () => {
  test("kuning memilih Hemat", () => {
    const { result, expenseTersier } = resultOf("D-01", "HEALTHY", 3_000_000, 60);
    expect(
      defaultStrategy(result.verdict, buildStrategies(result, expenseTersier)),
    ).toBe("HEMAT");
  });
  test("merah memilih Perpanjang waktu bila tersedia", () => {
    const { result, expenseTersier } = resultOf(
      "D-01",
      "HEALTHY",
      12_000_000,
      60,
    );
    expect(
      defaultStrategy(result.verdict, buildStrategies(result, expenseTersier)),
    ).toBe("PERPANJANG");
  });
  test("AC-04.5: merah tanpa Perpanjang dan Turunkan memilih Tambah pemasukan", () => {
    const { result, expenseTersier } = resultOf(
      "D-02",
      "CRITICAL",
      1_000_000,
      60,
    );
    expect(
      defaultStrategy(result.verdict, buildStrategies(result, expenseTersier)),
    ).toBe("TAMBAH");
  });
});

describe("simulationNotes (AC-04.7)", () => {
  test("Barang impian", () => {
    expect(simulationNotes("BARANG_IMPIAN")).toEqual([
      "Seluruh sisa kas dianggap dialokasikan ke target",
      "Perhitungan mengasumsikan pola pada periode data berlanjut",
    ]);
  });
  test("Utang menambah catatan bunga", () => {
    expect(simulationNotes("UTANG")).toEqual([
      "Seluruh sisa kas dianggap dialokasikan ke target",
      "Perhitungan mengasumsikan pola pada periode data berlanjut",
      "Simulasi tidak memperhitungkan bunga",
    ]);
  });
});
