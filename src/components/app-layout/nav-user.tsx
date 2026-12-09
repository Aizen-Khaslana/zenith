"use client";

import { UserIcon } from "lucide-react";

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { UserMenu, type AppUser } from "./user-menu";

/** Footer sidebar: nama dan email dari sesi, membuka menu Keluar. */
export function NavUser({ user }: { user: AppUser }) {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <UserMenu
          user={user}
          side="top"
          align="start"
          trigger={
            <SidebarMenuButton
              size="lg"
              // Tanpa tooltip: tombol ini sudah menjadi pemicu dropdown, dan
              // dua pemicu pada satu elemen dapat menghalangi menu terbuka.
              aria-label={`Menu pengguna, ${user.name}`}
              className="bg-sidebar-accent/45 border-sidebar-border/80 hover:bg-sidebar-accent data-popup-open:bg-sidebar-accent h-auto flex-col items-start gap-1 rounded-xl border px-3.5 py-2.5 transition group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0"
            >
              <UserIcon
                aria-hidden="true"
                className="hidden group-data-[collapsible=icon]:block"
              />
              <span className="w-full truncate text-xs/5 font-semibold group-data-[collapsible=icon]:hidden">
                {user.name}
              </span>
              <span className="text-panel-muted-foreground w-full truncate text-[11px]/4 group-data-[collapsible=icon]:hidden">
                {user.email}
              </span>
            </SidebarMenuButton>
          }
        />
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
