import { InfoTip } from "@/components/feedback/info-tip";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  /** Penjelasan rumus atau metode, dibuka lewat ikon info (KD-8). */
  info?: React.ReactNode;
  variant?: "default" | "inverse" | "soft";
  className?: string;
};

const VARIANTS = {
  default: "bg-card text-card-foreground border-border",
  inverse: "bg-primary text-primary-foreground border-primary",
  soft: "bg-accent text-accent-foreground border-accent",
} as const;

const MUTED = {
  default: "text-muted-foreground",
  inverse: "text-panel-muted-foreground",
  soft: "text-muted-foreground",
} as const;

/**
 * Kartu angka ringkasan (PRD 5.8 komponen global). Label dan hint 14px,
 * angka 32px dengan digit selebar sama (Rancangan 3 dan 4).
 */
export function StatCard({
  label,
  value,
  hint,
  info,
  variant = "default",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "@container flex min-w-0 flex-col gap-3 rounded-xl border p-6 shadow-2xs transition hover:shadow-sm",
        VARIANTS[variant],
        className,
      )}
    >
      <div className={cn("flex items-center gap-1", MUTED[variant])}>
        <p className="text-sm font-medium">{label}</p>
        {info ? <InfoTip label={`Penjelasan ${label}`}>{info}</InfoTip> : null}
      </div>
      {/* 32px bila kartu cukup lebar; di kartu sempit mengecil mengikuti
          lebar kartu (minimal 20px) agar nominal tidak meluap (B2.1 T7). */}
      <p className="text-[clamp(1.25rem,14cqi,2rem)]/10 font-semibold [overflow-wrap:anywhere] tabular-nums">
        {value}
      </p>
      {hint ? <p className={cn("text-sm", MUTED[variant])}>{hint}</p> : null}
    </div>
  );
}
