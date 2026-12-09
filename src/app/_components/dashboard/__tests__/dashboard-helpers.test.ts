import { describe, expect, test } from "bun:test";

import { directoriesWithData, pickActiveDirectory } from "../active-directory";
import { dashboardWarnings } from "../dashboard-warnings";

describe("dashboardWarnings (PRD 7.5)", () => {
  test("W-01 dan W-02 di Ringkasan, ditambah W-03 dan W-04 di Runway", () => {
    const w = dashboardWarnings(
      {
        periodEnd: "2026-11-03",
        dayCount: 3,
        regressionStatus: "DATA_TIDAK_CUKUP",
      },
      "2026-12-08",
    );
    expect(w.summary.map((i) => i.code)).toEqual(["W-01", "W-02"]);
    expect(w.runway.map((i) => i.code)).toEqual([
      "W-01",
      "W-02",
      "W-03",
      "W-04",
    ]);
  });

  test("data segar dan cukup panjang hanya menampilkan W-04 di Runway", () => {
    const w = dashboardWarnings(
      { periodEnd: "2026-12-07", dayCount: 30, regressionStatus: "DIPREDIKSI" },
      "2026-12-08",
    );
    expect(w.summary).toEqual([]);
    expect(w.runway.map((i) => i.code)).toEqual(["W-04"]);
  });
});

describe("direktori aktif (PRD 5.3)", () => {
  const dirs = [
    { id: "a", batch: { createdAt: new Date("2026-11-01T00:00:00Z") } },
    { id: "b", batch: null },
    { id: "c", batch: { createdAt: new Date("2026-12-01T00:00:00Z") } },
  ];

  test("tanpa ?dir= memilih batch impor terbaru", () => {
    const withData = directoriesWithData(dirs);
    expect(withData.map((d) => d.id)).toEqual(["c", "a"]);
    expect(pickActiveDirectory(withData, undefined).selected?.id).toBe("c");
  });

  test("?dir= yang tidak berisi data dianggap tidak valid", () => {
    const withData = directoriesWithData(dirs);
    expect(pickActiveDirectory(withData, "b")).toEqual({
      selected: undefined,
      invalid: true,
    });
    expect(pickActiveDirectory(withData, "a").selected?.id).toBe("a");
  });
});
