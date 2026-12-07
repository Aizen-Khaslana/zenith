import { AppHeader } from "@/components/app-layout/app-header";
import { AppSidebar } from "@/components/app-layout/app-sidebar";
import { MobileBottomNav } from "@/components/app-layout/mobile-bottom-nav";
import { type AppUser } from "@/components/app-layout/user-menu";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

const SIDEBAR_STYLE = { "--sidebar-width": "14.5rem" } as React.CSSProperties;

type AppLayoutProps = {
  user: AppUser;
  hasDataset: boolean;
  defaultOpen: boolean;
  children: React.ReactNode;
};

/** Kerangka (app): sidebar desktop, bottom nav mobile, header, dan konten. */
export function AppLayout({
  user,
  hasDataset,
  defaultOpen,
  children,
}: AppLayoutProps) {
  return (
    <SidebarProvider defaultOpen={defaultOpen} style={SIDEBAR_STYLE}>
      <AppSidebar user={user} hasDataset={hasDataset} />
      <SidebarInset className="min-w-0">
        <AppHeader user={user} />
        <div className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-5 pb-24 md:px-8 md:py-8">
          {children}
        </div>
      </SidebarInset>
      <MobileBottomNav hasDataset={hasDataset} />
    </SidebarProvider>
  );
}
