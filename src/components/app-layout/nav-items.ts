// Penyusun menu sidebar (Master Spec Bagian 1): hanya 3 menu utama.
// Fungsi murni: tanpa React, ikon, atau Next.js.

export type NavIcon = "dashboard" | "directories" | "simulation";

export type ActiveDirectory = { id: string; name: string; hasData: boolean };

export type NavItem = {
  title: string;
  href: string;
  icon: NavIcon;
  /** True bila pengguna belum memiliki dataset (menampilkan indikator terkunci). */
  locked?: boolean;
};

/** Teks di bawah logo dan awalan breadcrumb. */
export const APP_LABEL = "Klinik Finansial Mahasiswa";

export function buildMainNavItems(hasDataset: boolean): NavItem[] {
  return [
    {
      title: "Dashboard",
      href: "/dashboard",
      icon: "dashboard",
      locked: !hasDataset,
    },
    {
      title: "Direktori data",
      href: "/direktori-data",
      icon: "directories",
      locked: false,
    },
    {
      title: "Simulasi skenario",
      href: "/simulasi",
      icon: "simulation",
      locked: !hasDataset,
    },
  ];
}

function matchesPrefix(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function findActiveHref(
  pathname: string,
  hrefs: readonly string[],
): string | null {
  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  let best: string | null = null;
  for (const href of hrefs) {
    if (
      matchesPrefix(path, href) &&
      (best === null || href.length > best.length)
    ) {
      best = href;
    }
  }
  return best;
}
