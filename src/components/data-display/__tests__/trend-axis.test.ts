import { describe, expect, test } from "bun:test";

import { formatRupiahAxis } from "@/lib/format/rupiah";

import { computeTrendAxis, niceStep, placeClipLabels } from "../trend-axis";

describe("niceStep (KD-21)", () => {
  test("langkah selalu 1, 2, atau 5 kali pangkat sepuluh", () => {
    expect(niceStep(2_000_000, 4)).toBe(500_000);
    expect(niceStep(900_000, 4)).toBe(500_000);
    expect(niceStep(350_000, 4)).toBe(100_000);
    expect(niceStep(70_000, 4)).toBe(20_000);
    expect(niceStep(0, 4)).toBe(1);
  });
});

describe("computeTrendAxis (KD-4)", () => {
  test("tanpa pencilan: sumbu memuat batang terbesar, tidak ada potongan", () => {
    const axis = computeTrendAxis([50_000, 80_000, 120_000, 60_000]);
    expect(axis.clipped).toBe(false);
    expect(axis.max).toBeGreaterThanOrEqual(120_000);
    expect(axis.ticks[0]).toBe(0);
    expect(axis.ticks[axis.ticks.length - 1]).toBe(axis.max);
  });

  test("satu pencilan besar: sumbu mengikuti mayoritas hari dan batang dipotong", () => {
    const days = [
      ...Array.from({ length: 29 }, (_, i) => 40_000 + i * 1_000),
      2_250_000,
    ];
    const axis = computeTrendAxis(days);
    expect(axis.clipped).toBe(true);
    expect(axis.max).toBeLessThan(200_000);
    // Mayoritas hari (<= 68.000) masuk utuh.
    expect(axis.max).toBeGreaterThanOrEqual(68_000);
  });

  test("garis tren dan batas aman selalu terlihat utuh", () => {
    const days = [...Array.from({ length: 29 }, () => 40_000), 2_000_000];
    const axis = computeTrendAxis(days, [150_000, 21_516]);
    expect(axis.max).toBeGreaterThanOrEqual(150_000);
  });

  test("label titik sumbu tidak pernah dibulatkan", () => {
    for (const top of [2_250_000, 1_234_567, 87_000, 9_999, 333]) {
      const axis = computeTrendAxis([top]);
      for (const tick of axis.ticks) {
        const text = formatRupiahAxis(tick);
        const unit = text.endsWith("jt")
          ? 1_000_000
          : text.endsWith("rb")
            ? 1_000
            : 1;
        const shown = Number(
          text
            .replace(/^Rp/, "")
            .replace(/(jt|rb)$/, "")
            .replace(",", "."),
        );
        expect(Math.round(shown * unit)).toBe(tick);
      }
    }
  });

  test("tanpa pengeluaran: sumbu tetap sah", () => {
    const axis = computeTrendAxis([0, 0]);
    expect(axis.max).toBeGreaterThan(0);
    expect(axis.clipped).toBe(false);
  });
});

describe("placeClipLabels (B2.1 T5)", () => {
  const geometry = {
    count: 30,
    plotWidth: 600,
    charWidth: 7,
    minSpacing: 6,
    maxRows: 2,
  };

  test("tanpa label: tidak memakai baris", () => {
    expect(placeClipLabels([], geometry)).toEqual({ placements: [], rows: 0 });
  });

  test("label batang pertama rata kiri agar tidak menabrak label sumbu Y", () => {
    const { placements } = placeClipLabels(
      [{ index: 0, text: "Rp768rb" }],
      geometry,
    );
    expect(placements[0]).toEqual({ index: 0, anchor: "start", row: 0 });
  });

  test("label batang terakhir rata kanan", () => {
    const { placements } = placeClipLabels(
      [{ index: 29, text: "Rp2,25jt" }],
      geometry,
    );
    expect(placements[0]?.anchor).toBe("end");
  });

  test("label di tengah berjauhan tetap satu baris", () => {
    const layout = placeClipLabels(
      [
        { index: 5, text: "Rp768rb" },
        { index: 15, text: "Rp3jt" },
      ],
      geometry,
    );
    expect(layout.rows).toBe(1);
    expect(layout.placements.every((p) => p.anchor === "middle")).toBe(true);
  });

  test("label berdekatan dinaikkan satu baris agar tidak tumpang tindih", () => {
    const layout = placeClipLabels(
      [
        { index: 10, text: "Rp674rb" },
        { index: 11, text: "Rp768rb" },
      ],
      geometry,
    );
    expect(layout.rows).toBe(2);
    expect(layout.placements.map((p) => p.row)).toEqual([0, 1]);
  });

  test("baris tidak melebihi batas", () => {
    const labels = [10, 11, 12, 13].map((index) => ({
      index,
      text: "Rp1.000.000",
    }));
    const layout = placeClipLabels(labels, geometry);
    expect(layout.rows).toBe(2);
    expect(layout.placements.every((p) => p.row < 2)).toBe(true);
  });
});
