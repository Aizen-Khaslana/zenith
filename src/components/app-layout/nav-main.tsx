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

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import {
  APP_LABEL,
  buildMainNavItems,
  findActiveHref,
  type NavIcon,
  type NavItem,
} from "./nav-items";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutGridIcon,
  directories: FolderKanbanIcon,
  simulation: SlidersHorizontalIcon,
};

const GROUP_LABEL =
  "h-4 rounded-none px-3 text-[10px]/4 font-semibold uppercase text-sidebar-muted-foreground group-data-[collapsible=icon]:-mt-4";

const ICON_MODE_MENU =
  "group-data-[collapsible=icon]:mt-3 group-data-[collapsible=icon]:gap-3";

function useCloseOnNavigate() {
  const { isMobile, setOpenMobile } = useSidebar();
  return () => {
    if (isMobile) setOpenMobile(false);
  };
}

function MainItem({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = ICONS[item.icon];
  const close = useCloseOnNavigate();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={active}
        tooltip={
          item.locked
            ? `${item.title} (isi data transaksi dulu di Direktori data)`
            : item.title
        }
        render={<Link href={item.href} onClick={close} />}
        className={cn(
          "text-sidebar-foreground data-active:text-sidebar-accent-foreground [&_svg]:text-panel-muted-foreground data-active:[&_svg]:text-sidebar-primary h-11 gap-2.5 rounded-sm px-4 text-[13px] font-medium data-active:font-semibold",
          item.locked && "opacity-75",
        )}
      >
        <Icon aria-hidden="true" />
        <span className="flex-1 truncate">{item.title}</span>
        {item.locked ? (
          <LockIcon
            aria-label="Terkunci"
            className="text-sidebar-muted-foreground size-3.5 shrink-0 group-data-[collapsible=icon]:hidden"
          />
        ) : null}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/** Label aplikasi dan 3 menu utama sidebar (Master Spec Bagian 1). */
export function NavMain({ hasDataset }: { hasDataset: boolean }) {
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
    <SidebarGroup className="px-4 pt-0 group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:pb-0">
      <SidebarGroupLabel className={cn(GROUP_LABEL, "mt-13.5")}>
        {APP_LABEL}
      </SidebarGroupLabel>
      <SidebarMenu className={cn("mt-5 gap-2", ICON_MODE_MENU)}>
        {items.map((item) => (
          <MainItem
            key={item.href}
            item={item}
            active={item.href === activeHref}
          />
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
