"use client";

import { ChevronDownIcon, PanelLeftIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { useBreadcrumb } from "@/hooks/use-breadcrumb";
import { cn } from "@/lib/utils";
import { APP_LABEL } from "./nav-items";
import { UserMenu, type AppUser } from "./user-menu";

function Separator({ className }: { className?: string }) {
  return (
    <BreadcrumbSeparator className={cn("text-foreground", className)}>
      /
    </BreadcrumbSeparator>
  );
}

export function AppHeader({ user }: { user: AppUser }) {
  const { toggleSidebar } = useSidebar();
  const { items } = useBreadcrumb();

  return (
    <header className="bg-card/90 border-border/70 sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b px-4 backdrop-blur-md md:px-8">
      {/* Tombol collapse sidebar hanya untuk desktop (di mobile pakai Bottom Nav) */}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="-ml-1.5 hidden md:inline-flex"
        onClick={toggleSidebar}
      >
        <PanelLeftIcon aria-hidden="true" />
        <span className="sr-only">Buka atau tutup sidebar</span>
      </Button>

      {/* Logo ringkas di mobile karena sidebar disembunyikan */}
      <Link
        href="/dashboard"
        className="flex shrink-0 items-center gap-2 md:hidden"
        aria-label="Zenith, ke Dashboard"
      >
        <Image
          src="/logo-zenith.svg"
          alt=""
          width={28}
          height={28}
          unoptimized
          priority
        />
      </Link>

      <Breadcrumb aria-label="Jejak navigasi" className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap gap-2 text-[13px]">
          <BreadcrumbItem className="mr-2 hidden md:inline-flex">
            {APP_LABEL}
          </BreadcrumbItem>
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <Fragment key={`${item.title}-${index}`}>
                <Separator
                  className={index === 0 ? "hidden md:inline-flex" : undefined}
                />
                <BreadcrumbItem className="min-w-0">
                  {isLast || !item.href ? (
                    <BreadcrumbPage className="truncate font-medium md:font-normal">
                      {item.title}
                    </BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink
                      render={<Link href={item.href} />}
                      className="truncate"
                    >
                      {item.title}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>

      {/* Menu profil di header HANYA muncul di mobile (di desktop ada di Sidebar footer) */}
      <div className="md:hidden">
        <UserMenu
          user={user}
          trigger={
            <Button
              type="button"
              variant="outline"
              className="border-border/80 bg-background/70 hover:bg-muted text-foreground h-9 max-w-36 gap-1.5 rounded-full px-3 text-xs font-semibold shadow-2xs"
            >
              <span className="truncate">{user.name}</span>
              <ChevronDownIcon
                aria-hidden="true"
                className="size-3.5 opacity-70"
              />
            </Button>
          }
        />
      </div>
    </header>
  );
}
