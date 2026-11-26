"use client";

import { type ActiveDirectory } from "@/components/app-layout/nav-items";
import { useSetActiveDirectory } from "@/hooks/use-active-directory";

/** Mengisi direktori aktif untuk sidebar tanpa merender apa pun (PRD 5.8). */
export function ActiveDirectorySetter({ value }: { value: ActiveDirectory }) {
  useSetActiveDirectory(value);
  return null;
}
