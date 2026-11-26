import { describe, expect, test } from "bun:test";

import { buildRunwayTimeline } from "../runway-timeline";

// Garis waktu desain 05: akhir data, prediksi regresi, dan durasi runway.
// Posisi sebanding jumlah hari setelah D_max.
describe("buildRunwayTimeline", () => {
  test("D-01: tiga penanda, runway terjauh", () => {
    const timeline = buildRunwayTimeline({
      periodEnd: "2026-11-14",
      runwayStatus: "NORMAL",
      runwayDays: 613_000 / 95_500,
      regressionStatus: "DIPREDIKSI",
      depletionDate: "2026-11-19",
    });
    expect(timeline.map((m) => [m.kind, m.offsetDays])).toEqual([
      ["END_OF_DATA", 0],
      ["REGRESSION", 5],
      ["RUNWAY", 613_000 / 95_500],
    ]);
    expect(timeline[0]!.percent).toBe(0);
    expect(timeline[1]!.percent).toBeCloseTo((5 / (613_000 / 95_500)) * 100, 9);
    expect(timeline[2]!.percent).toBe(100);
    expect(timeline[1]!.date).toBe("2026-11-19");
  });

  test("ESTIMASI_RATA_RATA memakai tanggal estimasi", () => {
    const timeline = buildRunwayTimeline({
      periodEnd: "2026-11-14",
      runwayStatus: "NORMAL",
      runwayDays: 9.12,
      regressionStatus: "ESTIMASI_RATA_RATA",
      depletionDate: "2026-11-24",
    });
    expect(timeline.map((m) => m.kind)).toEqual([
      "END_OF_DATA",
      "RUNWAY",
      "AVERAGE_ESTIMATE",
    ]);
    expect(timeline.at(-1)!.percent).toBe(100);
  });

  test("tanpa tanggal habis: akhir data dan runway saja", () => {
    const timeline = buildRunwayTimeline({
      periodEnd: "2026-11-02",
      runwayStatus: "NORMAL",
      runwayDays: 7.52,
      regressionStatus: "DATA_TIDAK_CUKUP",
      depletionDate: null,
    });
    expect(timeline.map((m) => [m.kind, m.percent])).toEqual([
      ["END_OF_DATA", 0],
      ["RUNWAY", 100],
    ]);
  });

  test("HABIS atau TIDAK_TERHINGGA tanpa tanggal: tidak ada garis waktu", () => {
    for (const runwayStatus of ["HABIS", "TIDAK_TERHINGGA"] as const) {
      expect(
        buildRunwayTimeline({
          periodEnd: "2026-11-07",
          runwayStatus,
          runwayDays: runwayStatus === "HABIS" ? 0 : null,
          regressionStatus:
            runwayStatus === "HABIS" ? "SUDAH_HABIS" : "DATA_TIDAK_CUKUP",
          depletionDate: null,
        }),
      ).toEqual([]);
    }
  });
});
