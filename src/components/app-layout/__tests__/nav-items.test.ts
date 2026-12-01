import { describe, expect, test } from "bun:test";

import { buildMainNavItems, findActiveHref } from "../nav-items";

describe("buildMainNavItems (3 menu sidebar)", () => {
  test("tanpa dataset: Dashboard dan Simulasi skenario terkunci", () => {
    const items = buildMainNavItems(false);
    expect(items).toHaveLength(3);
    expect(items.map((i) => i.href)).toEqual([
      "/dashboard",
      "/direktori-data",
      "/simulasi",
    ]);
    expect(items[0]?.locked).toBe(true);
    expect(items[1]?.locked).toBe(false);
    expect(items[2]?.locked).toBe(true);
  });

  test("dengan dataset: seluruh menu terbuka", () => {
    const items = buildMainNavItems(true);
    expect(items.every((i) => !i.locked)).toBe(true);
  });
});

describe("findActiveHref", () => {
  const hrefs = ["/dashboard", "/direktori-data", "/simulasi"];

  test("menandai rute utama dan sub-rutenya", () => {
    expect(findActiveHref("/dashboard", hrefs)).toBe("/dashboard");
    expect(findActiveHref("/direktori-data", hrefs)).toBe("/direktori-data");
    expect(findActiveHref("/direktori-data/sheets", hrefs)).toBe(
      "/direktori-data",
    );
    expect(findActiveHref("/direktori-data/abc/sheets", hrefs)).toBe(
      "/direktori-data",
    );
    expect(findActiveHref("/simulasi", hrefs)).toBe("/simulasi");
  });

  test("rute di luar menu (/about) menghasilkan null", () => {
    expect(findActiveHref("/about", hrefs)).toBeNull();
  });
});
