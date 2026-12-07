"use client";

import {
  FolderKanbanIcon,
  LayoutGridIcon,
  LockIcon,
  SlidersHorizontalIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";

import { cn } from "@/lib/utils";
import { buildMainNavItems, findActiveHref, type NavIcon } from "./nav-items";

const MOBILE_ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutGridIcon,
  directories: FolderKanbanIcon,
  simulation: SlidersHorizontalIcon,
};

const SHORT_LABEL: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/direktori-data": "Direktori",
  "/simulasi": "Simulasi",
};

/**
 * Bottom Navigation Bar khusus mobile/Android (md:hidden).
 * Menampilkan 3 menu utama agar mudah dijangkau ibu jari.
 */
export function MobileBottomNav({ hasDataset }: { hasDataset: boolean }) {
  const pathname = usePathname();

  const { items, activeHref } = useMemo(() => {
    const list = buildMainNavItems(hasDataset);
    return {
      items: list,
      activeHref: findActiveHref(
        pathname,
        list.map((i) => i.href),
      ),
    };
  }, [hasDataset, pathname]);

  return (
    <nav
      aria-label="Navigasi utama mobile"
      className="bg-card/95 border-border/80 fixed inset-x-0 bottom-0 z-30 border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-3 gap-1">
        {items.map((item) => {
          const Icon = MOBILE_ICONS[item.icon];
          const active = item.href === activeHref;
          const label = SHORT_LABEL[item.href] ?? item.title;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium transition active:scale-95",
                  active
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                  item.locked && !active && "opacity-70",
                )}
              >
                <div className="relative">
                  <Icon
                    aria-hidden="true"
                    className={cn("size-5", active && "stroke-[2.25]")}
                  />
                  {item.locked ? (
                    <LockIcon
                      aria-label="Terkunci"
                      className="bg-card text-muted-foreground absolute -top-1 -right-2 size-3 rounded-full p-[1px]"
                    />
                  ) : null}
                </div>
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
