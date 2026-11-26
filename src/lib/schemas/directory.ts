// Nama direktori (PRD 5.2, V-16). Dipakai dialog Buat Baru dan, nanti,
// input directory.create. Spasi tepi dibuang sebelum panjang diperiksa.

import { z } from "zod";

import { MAX_DIRECTORY_NAME_LENGTH } from "@/lib/config/constants";
import { VALIDATION_MESSAGES } from "@/lib/messages";

export const directoryNameSchema = z.unknown().transform((value, ctx) => {
  const name = typeof value === "string" ? value.trim() : "";
  if (name.length < 1 || name.length > MAX_DIRECTORY_NAME_LENGTH) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: VALIDATION_MESSAGES["V-16"],
      params: { code: "V-16" },
    });
    return z.NEVER;
  }
  return name;
});
