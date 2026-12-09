"use client";

import {
  LayoutGridIcon,
  MoreVerticalIcon,
  PaletteIcon,
  PencilIcon,
  SearchIcon,
  SheetIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { CardThemeIcon } from "@/components/card-theme-icon";
import { Rupiah } from "@/components/data-display/rupiah";
import { SaldoSekaratBadge } from "@/components/data-display/saldo-sekarat-badge";
import { StatusBadge } from "@/components/data-display/status-badge";
import { SelectMenu } from "@/components/select-menu";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { CARD_THEME_PRESETS } from "@/lib/domain/card-themes";
import {
  CARD_THEMES,
  HEALTH_STATUSES,
  type CardTheme,
  type HealthStatus,
} from "@/lib/domain/enums";
import { formatDateRange, formatShortDate } from "@/lib/format/date";
import { healthStatusBadgeLabel } from "@/lib/format/labels";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";

export type DirectoryCardItem = {
  id: string;
  name: string;
  updatedAtIso: string;
  batch: {
    fileName: string;
    cardTheme: CardTheme;
    rowCount: number;
    periodStart: string;
    periodEnd: string;
  } | null;
  analytics: {
    healthStatus: HealthStatus;
    currentBalance: number;
    isSaldoSekarat: boolean;
    sekaratReason: string | null;
  } | null;
};

type SortMode = "updated" | "name" | "balance";

export function DirectoryGrid({
  items,
}: {
  items: readonly DirectoryCardItem[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | HealthStatus>("ALL");
  const [sortBy, setSortBy] = useState<SortMode>("updated");

  const [renameTarget, setRenameTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [themeTarget, setThemeTarget] = useState<{
    id: string;
    theme: CardTheme;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q)) return false;
      if (statusFilter !== "ALL") {
        if (item.analytics?.healthStatus !== statusFilter) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "balance") {
        return (
          (b.analytics?.currentBalance ?? -Infinity) -
          (a.analytics?.currentBalance ?? -Infinity)
        );
      }
      return b.updatedAtIso.localeCompare(a.updatedAtIso);
    });
  }, [items, search, statusFilter, sortBy]);

  const renameMutation = api.directory.rename.useMutation({
    onSuccess: () => {
      toast.success("Nama direktori diperbarui.");
      setRenameTarget(null);
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const themeMutation = api.directory.updateTheme.useMutation({
    onSuccess: () => {
      toast.success("Tema kartu diperbarui.");
      setThemeTarget(null);
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = api.directory.delete.useMutation({
    onSuccess: () => {
      toast.success("Dataset berhasil dihapus.");
      setDeleteTarget(null);
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="flex flex-col gap-5">
      {/* Bar Pencarian, Filter Status, & Urutkan */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64 sm:w-72">
            <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama dataset..."
              className="bg-card pl-9 text-xs"
            />
          </div>
          <SelectMenu<"ALL" | HealthStatus>
            variant="inline"
            aria-label="Filter status"
            menuLabel="Status kesehatan"
            value={statusFilter}
            onValueChange={setStatusFilter}
            options={[
              { value: "ALL", label: "Semua status" },
              ...HEALTH_STATUSES.map((st) => ({
                value: st,
                label: healthStatusBadgeLabel(st),
              })),
            ]}
            className="bg-card border-border border"
          />
        </div>

        <SelectMenu<SortMode>
          variant="inline"
          aria-label="Urutkan dataset"
          menuLabel="Urutkan"
          value={sortBy}
          onValueChange={setSortBy}
          options={[
            { value: "updated", label: "Terakhir diubah" },
            { value: "name", label: "Nama (A sampai Z)" },
            { value: "balance", label: "Saldo terbesar" },
          ]}
          className="bg-card border-border border"
        />
      </div>

      {/* Subheader */}
      <div className="flex items-center justify-between text-xs">
        <h2 className="text-foreground text-sm font-semibold">Dataset Anda</h2>
        <span className="text-muted-foreground">
          {filtered.length} dataset tersimpan
        </span>
      </div>

      {/* Grid Kartu atau Empty Search */}
      {filtered.length === 0 ? (
        <div className="bg-card border-border flex flex-col items-center gap-3 rounded-xl border px-6 py-12 text-center">
          <p className="text-sm font-semibold">
            Tidak ada dataset yang cocok dengan filter Anda
          </p>
          <p className="text-muted-foreground text-xs">
            Coba ubah kata kunci pencarian atau reset filter status.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSearch("");
              setStatusFilter("ALL");
            }}
          >
            Reset Filter
          </Button>
        </div>
      ) : (
        <div className="zenith-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const themeKey: CardTheme = item.batch?.cardTheme ?? "daily";
            const preset = CARD_THEME_PRESETS[themeKey];
            const cardHref = `/direktori-data/${encodeURIComponent(item.id)}/sheets`;

            return (
              <div
                key={item.id}
                className="bg-card border-border zenith-card-interactive group relative flex flex-col overflow-hidden rounded-xl border"
              >
                {/* Seluruh kartu bisa diklik */}
                <Link
                  href={cardHref}
                  className="flex flex-1 flex-col focus:outline-none"
                >
                  {/* Banner Pastel Atas dengan Ilustrasi Geometris */}
                  <div
                    className={cn(
                      "relative flex flex-col gap-2 overflow-hidden px-5 pt-4 pb-5",
                      preset.bgClass,
                    )}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 120 120"
                      className={cn(
                        "pointer-events-none absolute -right-4 -bottom-4 size-28 opacity-15",
                        preset.accentClass,
                      )}
                      fill="currentColor"
                    >
                      <circle cx="70" cy="70" r="45" />
                      <circle cx="30" cy="95" r="22" />
                    </svg>
                    <span
                      className={cn(
                        "relative text-[10px] font-bold tracking-wider uppercase",
                        preset.accentClass,
                      )}
                    >
                      Tema Kartu
                    </span>
                    <div className="relative mt-1 flex items-center gap-3">
                      <div
                        className={cn(
                          "flex size-11 items-center justify-center rounded-xl shadow-2xs transition-transform duration-200 group-hover:scale-110",
                          preset.iconBgClass,
                        )}
                      >
                        <CardThemeIcon theme={themeKey} className="size-5" />
                      </div>
                      <div>
                        <span
                          className={cn(
                            "block text-xs font-semibold",
                            preset.accentClass,
                          )}
                        >
                          {preset.label.split("/")[0]?.trim()}
                        </span>
                        <span className="text-muted-foreground text-[11px]">
                          {preset.subtitle}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Badan Kartu Putih */}
                  <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <div className="space-y-2">
                      <div>
                        <h3 className="text-foreground text-base font-semibold break-words">
                          {item.name}
                        </h3>
                        {item.batch ? (
                          <p className="text-muted-foreground text-xs">
                            {formatDateRange(
                              item.batch.periodStart,
                              item.batch.periodEnd,
                            )}{" "}
                            · {item.batch.rowCount} transaksi
                          </p>
                        ) : (
                          <p className="text-muted-foreground text-xs">
                            Belum ada data · Klik untuk isi di Sheets
                          </p>
                        )}
                      </div>
                      {item.analytics ? (
                        <div className="flex flex-col items-end gap-1.5">
                          <StatusBadge status={item.analytics.healthStatus} />
                          {item.analytics.isSaldoSekarat ? (
                            <SaldoSekaratBadge
                              reason={item.analytics.sekaratReason}
                            />
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-1">
                      {item.analytics ? (
                        <>
                          <span className="text-muted-foreground text-[11px]">
                            Saldo saat ini
                          </span>
                          <p className="text-xl font-bold tracking-tight">
                            <Rupiah value={item.analytics.currentBalance} />
                          </p>
                        </>
                      ) : null}
                      <p className="text-muted-foreground text-[11px]">
                        Diperbarui{" "}
                        {formatShortDate(item.updatedAtIso.slice(0, 10))}
                      </p>
                    </div>
                  </div>
                </Link>

                {/* Ikon titik tiga (⋮) di pojok kanan atas */}
                <div className="absolute top-3.5 right-3.5">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Menu ${item.name}`}
                          className="size-8 rounded-md bg-white/80 hover:bg-white"
                        />
                      }
                    >
                      <MoreVerticalIcon className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      {item.batch ? (
                        <DropdownMenuItem
                          render={
                            <Link
                              href={`/dashboard?dir=${encodeURIComponent(item.id)}`}
                            />
                          }
                        >
                          <LayoutGridIcon />
                          Buka di Dashboard
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem
                        render={
                          <Link
                            href={`/direktori-data/${encodeURIComponent(item.id)}/sheets`}
                          />
                        }
                      >
                        <SheetIcon />
                        Buka di Sheets
                      </DropdownMenuItem>
                      {item.batch ? (
                        <DropdownMenuItem
                          onClick={() =>
                            setThemeTarget({ id: item.id, theme: themeKey })
                          }
                        >
                          <PaletteIcon />
                          Ganti Tema Kartu
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem
                        onClick={() => {
                          setRenameTarget({ id: item.id, name: item.name });
                          setRenameValue(item.name);
                        }}
                      >
                        <PencilIcon />
                        Ubah Nama
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() =>
                          setDeleteTarget({ id: item.id, name: item.name })
                        }
                      >
                        <Trash2Icon />
                        Hapus Dataset
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-muted-foreground text-xs">
        Hanya Anda yang dapat mengakses dataset ini.
      </p>

      {/* Dialog Ubah Nama */}
      <Dialog
        open={renameTarget !== null}
        onOpenChange={(o) => !o && setRenameTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah Nama Direktori</DialogTitle>
            <DialogDescription>
              Masukkan nama baru untuk direktori dataset ini.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            maxLength={100}
            placeholder="Contoh: Keuangan Semester 5"
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRenameTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={renameMutation.isPending || !renameValue.trim()}
              onClick={() => {
                if (renameTarget) {
                  renameMutation.mutate({
                    id: renameTarget.id,
                    name: renameValue,
                  });
                }
              }}
            >
              {renameMutation.isPending ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Ganti Tema Kartu */}
      <Dialog
        open={themeTarget !== null}
        onOpenChange={(o) => !o && setThemeTarget(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Pilih Tema Kartu</DialogTitle>
            <DialogDescription>
              Sesuaikan ikon dan nuansa warna kartu di Direktori Data.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {CARD_THEMES.map((t) => {
              const p = CARD_THEME_PRESETS[t];
              const active = themeTarget?.theme === t;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={themeMutation.isPending}
                  onClick={() => {
                    if (themeTarget) {
                      themeMutation.mutate({
                        id: themeTarget.id,
                        cardTheme: t,
                      });
                    }
                  }}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-lg border p-3 text-center transition",
                    p.bgClass,
                    active
                      ? "border-primary ring-primary/30 ring-2"
                      : p.borderClass,
                  )}
                >
                  <div
                    className={cn(
                      "flex size-9 items-center justify-center rounded-md",
                      p.iconBgClass,
                    )}
                  >
                    <CardThemeIcon theme={t} className="size-4" />
                  </div>
                  <span className="text-xs font-medium">{p.label}</span>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Hapus Dataset */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus Dataset?</DialogTitle>
            <DialogDescription>
              Direktori <strong>{deleteTarget?.name}</strong> beserta seluruh
              transaksi, hasil analisis, dan simulasinya akan dihapus permanen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget) {
                  deleteMutation.mutate({ id: deleteTarget.id });
                }
              }}
            >
              {deleteMutation.isPending ? "Menghapus..." : "Hapus Permanen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
