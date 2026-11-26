import { describe, expect, test } from "bun:test";

import { formatFileSize } from "../file-size";

describe("formatFileSize", () => {
  test.each([
    [0, "0 B"],
    [512, "512 B"],
    [1_024, "1,0 KB"],
    [18_432, "18,0 KB"],
    [1_048_576, "1,0 MB"],
    [5_242_880, "5,0 MB"],
    [5_242_881, "5,0 MB"],
  ])("%p byte menjadi %p", (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected);
  });
});
