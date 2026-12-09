/**
 * Pilihan direktori aktif untuk Dashboard dan Simulasi. Hanya direktori yang
 * sudah memiliki data. Tanpa `?dir=`, dipilih direktori dengan batch impor
 * terbaru (import_batches.created_at, PRD 5.3).
 */
export function directoriesWithData<
  T extends { batch: { createdAt: Date } | null },
>(dirs: readonly T[]): (T & { batch: NonNullable<T["batch"]> })[] {
  return dirs
    .filter(
      (d): d is T & { batch: NonNullable<T["batch"]> } => d.batch !== null,
    )
    .sort((a, b) => b.batch.createdAt.getTime() - a.batch.createdAt.getTime());
}

export function pickActiveDirectory<T extends { id: string }>(
  withData: readonly T[],
  dir: string | string[] | undefined,
): { selected: T | undefined; invalid: boolean } {
  if (typeof dir === "string") {
    const selected = withData.find((d) => d.id === dir);
    return { selected, invalid: selected === undefined };
  }
  return { selected: withData[0], invalid: false };
}
