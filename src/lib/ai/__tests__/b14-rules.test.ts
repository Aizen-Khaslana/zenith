// Aturan Sesi B1.4 (docs/KEPUTUSAN.md K35): isi AI kembali ke b2-visual
// (PROMPT_VERSION 3.1.0) ditambah penjaga sempit. Tanpa panggilan Gemini.
import { describe, expect, test } from "bun:test";

import {
  AI_ANALISIS_REKOMENDASI_TANPA,
  PROMPT_VERSION,
} from "@/lib/config/constants";

import { AI_SCOPES, buildPayload, posLabels, type AiScope } from "../payload";
import { allowedPlaceholders, buildUserMessage } from "../prompt";
import { placeholderValues } from "../render";
import { validateOutput } from "../schema";
import { buildTemplate } from "../template";
import { conditionInputs, padToMin, type Condition } from "./fixtures";

const CONDITIONS: Condition[] = ["SEHAT", "RAWAN", "KRITIS"];

function setup<S extends AiScope>(scope: S, condition: Condition = "RAWAN") {
  const inputs = conditionInputs(condition);
  const payload = buildPayload(scope, inputs);
  return {
    payload,
    display: placeholderValues(scope, payload, posLabels(inputs)),
  };
}

const BASE = {
  DASHBOARD: {
    judul: "Belanja harian melaju lebih cepat dari batas aman.",
    poin: [{ ikon: "UANG", teks: "Pos {pos_1} menyerap uang paling banyak." }],
    saran: "Tahan pengeluaran harian di bawah {batas_aman_harian}.",
  },
  ANALISIS: {
    ringkasan: "Belanja Primer jauh melampaui Sekunder dan Tersier.",
    temuan: [
      { judul: "Primer paling berat", detail: "Kos dan makan mendominasi." },
    ],
    rekomendasi: [
      {
        aksi: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}.",
      },
    ],
  },
  RUNWAY: {
    ringkasan: "Dana tidak cukup sampai akhir bulan dengan pola sekarang.",
    langkah: [
      { aksi: "Tahan pengeluaran harian di bawah {batas_aman_harian}." },
    ],
  },
} as const;

function issues(
  scope: AiScope,
  patch: Record<string, unknown>,
  condition: Condition = "RAWAN",
): string[] {
  const r = validateOutput(
    scope,
    padToMin({ ...BASE[scope], ...patch }),
    setup(scope, condition).display,
  );
  return r.ok ? [] : r.issues;
}

const rekomendasi = (aksi: string) => ({ rekomendasi: [{ aksi }] });
const langkah = (aksi: string) => ({ langkah: [{ aksi }] });

test("PROMPT_VERSION 3.5.0 (K36)", () => {
  expect(PROMPT_VERSION).toBe("3.5.0");
});

describe("butir 4: rekomendasi ANALISIS tanpa total kategori", () => {
  test("nama dan nominal pos lolos", () => {
    expect(
      issues(
        "ANALISIS",
        rekomendasi(
          "Kurangi belanja Primer di pos {pos_1} sebesar {pos_1_nominal}.",
        ),
      ),
    ).toEqual([]);
  });

  test.each([...AI_ANALISIS_REKOMENDASI_TANPA])(
    "{%s} ditolak sebagai placeholder tidak dikenal",
    (name) => {
      expect(
        issues("ANALISIS", rekomendasi(`Pangkas Tersier senilai {${name}}.`)),
      ).toContain(`rekomendasi.0.aksi: placeholder tidak dikenal {${name}}`);
    },
  );

  test("placeholder lain di rekomendasi sama dengan b2-visual", () => {
    for (const c of CONDITIONS) {
      const names = Object.keys(setup("ANALISIS", c).display);
      const excluded = AI_ANALISIS_REKOMENDASI_TANPA as readonly string[];
      expect(allowedPlaceholders("ANALISIS", "saran", names)).toEqual(
        names.filter((n) => !excluded.includes(n)),
      );
    }
  });

  test("wajib nominal per keluaran (K36): tanpa nominal sama sekali ditolak", () => {
    expect(
      issues("ANALISIS", rekomendasi("Tunda belanja Tersier sampai nanti.")),
    ).toEqual(["rekomendasi: saran tanpa placeholder nominal"]);
  });
});

describe("larangan kata status di ringkasan ANALISIS dibatalkan", () => {
  test.each(CONDITIONS.map((c) => [c]))(
    "%s: status yang benar di ringkasan lolos",
    (condition) => {
      const word = condition.charAt(0) + condition.slice(1).toLowerCase();
      expect(
        issues(
          "ANALISIS",
          { ringkasan: `Arus kas ${word} dengan belanja Primer paling besar.` },
          condition,
        ),
      ).toEqual([]);
    },
  );

  test("status yang salah tetap ditolak (K28 butir 4)", () => {
    expect(
      issues("ANALISIS", { ringkasan: "Arus kas Sehat dengan Primer besar." }),
    ).toEqual(["ringkasan: kata status tidak sesuai"]);
  });
});

describe("butir 5: saldo di langkah RUNWAY", () => {
  const aksi = "Sisihkan sebagian saldo {saldo_sekarang} sebagai cadangan.";

  test("diterima saat batas aman tersedia", () => {
    expect(setup("RUNWAY", "RAWAN").payload.batas_aman_harian).not.toBeNull();
    expect(issues("RUNWAY", langkah(aksi))).toEqual([]);
  });

  test("ditolak saat batas aman tidak tersedia", () => {
    expect(setup("RUNWAY", "KRITIS").payload.batas_aman_harian).toBeNull();
    expect(issues("RUNWAY", langkah(aksi), "KRITIS")).toContain(
      "langkah.0.aksi: placeholder tidak dikenal {saldo_sekarang}",
    );
  });

  test("placeholder lain di langkah sama dengan b2-visual", () => {
    for (const c of CONDITIONS) {
      const names = Object.keys(setup("RUNWAY", c).display);
      const expected = names.includes("batas_aman_harian")
        ? names
        : names.filter((n) => n !== "saldo_sekarang");
      expect(allowedPlaceholders("RUNWAY", "saran", names)).toEqual(expected);
    }
  });
});

describe("butir 6: burn rate disebut batas aman", () => {
  test("{burn_rate} dengan 'turun dari' lolos", () => {
    expect(
      issues(
        "RUNWAY",
        langkah(
          "Tunda belanja Tersier agar rata-rata harian turun dari {burn_rate}.",
        ),
      ),
    ).toEqual([]);
    expect(
      issues(
        "RUNWAY",
        langkah(
          "Catat setiap pengeluaran agar rata-rata {burn_rate} terpantau.",
        ),
        "KRITIS",
      ),
    ).toEqual([]);
  });

  test.each(CONDITIONS.map((c) => [c]))(
    "%s: {burn_rate} dan 'batas aman' dalam satu bidang ditolak",
    (condition) => {
      expect(
        issues(
          "RUNWAY",
          langkah("Batasi pengeluaran harian sampai Batas Aman {burn_rate}."),
          condition,
        ),
      ).toEqual(["langkah.0.aksi: burn rate disebut batas aman"]);
    },
  );

  test("berlaku di scope lain lewat jalur yang sama", () => {
    expect(
      issues("DASHBOARD", {
        saran: "Tahan belanja di bawah batas aman {burn_rate}.",
      }),
    ).toContain("saran: burn rate disebut batas aman");
  });

  test("'batas aman' tanpa {burn_rate} tidak terkena", () => {
    expect(
      issues(
        "RUNWAY",
        langkah("Tahan pengeluaran di bawah batas aman {batas_aman_harian}."),
      ),
    ).toEqual([]);
  });

  test("fokus RUNWAY memuat tepat satu kalimat tambahan", () => {
    const sentence =
      "{burn_rate} adalah rata-rata pengeluaran harian, bukan batas aman.";
    for (const c of CONDITIONS) {
      const msg = buildUserMessage("RUNWAY", setup("RUNWAY", c).payload);
      expect(msg.split(sentence).length - 1).toBe(1);
    }
  });
});

describe("prompt kembali ke b2-visual", () => {
  test("fokus ANALISIS tanpa catatan nominal B1.2", () => {
    const msg = buildUserMessage("ANALISIS", setup("ANALISIS").payload);
    expect(msg).toContain(
      "rekomendasi menyebut nama kategori (Primer, Sekunder, atau Tersier) dan nominal penghematan;",
    );
    expect(msg).not.toContain("bukan status kesehatan");
    expect(msg).not.toContain("Nominal rekomendasi hanya boleh");
  });

  test("fokus RUNWAY tanpa catatan langkah B1.3", () => {
    for (const c of CONDITIONS) {
      const msg = buildUserMessage("RUNWAY", setup("RUNWAY", c).payload);
      expect(msg).not.toContain("Nominal langkah hanya boleh");
      expect(msg).not.toContain("tulis langkah tanpa nominal");
    }
  });
});

describe("template lolos validator", () => {
  test.each(
    AI_SCOPES.flatMap((s) => CONDITIONS.map((c) => [s, c])) as [
      AiScope,
      Condition,
    ][],
  )("%s %s", (scope, c) => {
    const { payload, display } = setup(scope, c);
    const r = validateOutput(scope, buildTemplate(scope, payload), display);
    expect(r.ok ? [] : r.issues).toEqual([]);
  });
});
