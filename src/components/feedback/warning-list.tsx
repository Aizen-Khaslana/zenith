import { Banner, type WarningCode } from "./banner";

export type WarningItem = { code: WarningCode; message: string };

/** Banner peringatan berurutan (PRD 5.1, 7.5). Kosong: tidak merender apa pun. */
export function WarningList({ warnings }: { warnings: WarningItem[] }) {
  if (warnings.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {warnings.map((w) => (
        <Banner key={w.code} code={w.code} message={w.message} />
      ))}
    </div>
  );
}
