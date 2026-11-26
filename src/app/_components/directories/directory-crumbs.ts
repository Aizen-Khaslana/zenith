import { type BreadcrumbItem } from "@/hooks/use-breadcrumb";

/** Breadcrumb rute di bawah /directories/[id] (PRD 5.8 tabel Breadcrumb). */
export function directoryCrumbs(
  directory: { id: string; name: string },
  title: string,
): BreadcrumbItem[] {
  return [
    { title: "Direktori Data", href: "/directories" },
    {
      title: directory.name,
      href: `/directories/${encodeURIComponent(directory.id)}`,
    },
    { title },
  ];
}
