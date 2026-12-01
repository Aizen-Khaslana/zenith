// 8 preset tema visual kartu Direktori Data (Master Spec Bagian 4.B).
// Tanpa upload gambar atau base64.

import type { CardTheme } from "./enums";

export type CardThemePreset = {
  id: CardTheme;
  label: string;
  subtitle: string;
  bgClass: string;
  iconBgClass: string;
  accentClass: string;
  borderClass: string;
};

export const CARD_THEME_PRESETS: Record<CardTheme, CardThemePreset> = {
  daily: {
    id: "daily",
    label: "Harian / Bulanan",
    subtitle: "Arus kas rutin bulanan",
    bgClass: "bg-emerald-50/70",
    iconBgClass: "bg-emerald-100 text-emerald-700",
    accentClass: "text-emerald-700",
    borderClass: "border-emerald-200/80",
  },
  school: {
    id: "school",
    label: "Kuliah / Semester",
    subtitle: "Biaya akademik & kampus",
    bgClass: "bg-indigo-50/70",
    iconBgClass: "bg-indigo-100 text-indigo-700",
    accentClass: "text-indigo-700",
    borderClass: "border-indigo-200/80",
  },
  family: {
    id: "family",
    label: "Keluarga / Kiriman",
    subtitle: "Uang saku & kebutuhan kos",
    bgClass: "bg-teal-50/70",
    iconBgClass: "bg-teal-100 text-teal-700",
    accentClass: "text-teal-700",
    borderClass: "border-teal-200/80",
  },
  job: {
    id: "job",
    label: "Kerja / Freelance",
    subtitle: "Honor asisten & proyek",
    bgClass: "bg-slate-50/90",
    iconBgClass: "bg-slate-200 text-slate-700",
    accentClass: "text-slate-700",
    borderClass: "border-slate-200",
  },
  hobby: {
    id: "hobby",
    label: "Hobi / Hiburan",
    subtitle: "Gaya hidup & rekreasi",
    bgClass: "bg-purple-50/70",
    iconBgClass: "bg-purple-100 text-purple-700",
    accentClass: "text-purple-700",
    borderClass: "border-purple-200/80",
  },
  travel: {
    id: "travel",
    label: "Liburan / Mudik",
    subtitle: "Transportasi & perjalanan",
    bgClass: "bg-sky-50/70",
    iconBgClass: "bg-sky-100 text-sky-700",
    accentClass: "text-sky-700",
    borderClass: "border-sky-200/80",
  },
  savings: {
    id: "savings",
    label: "Tabungan / Target",
    subtitle: "Dana darurat & impian",
    bgClass: "bg-green-50/70",
    iconBgClass: "bg-green-100 text-green-700",
    accentClass: "text-green-700",
    borderClass: "border-green-200/80",
  },
  event: {
    id: "event",
    label: "Proyek / Kepanitiaan",
    subtitle: "Anggaran acara & organisasi",
    bgClass: "bg-orange-50/70",
    iconBgClass: "bg-orange-100 text-orange-700",
    accentClass: "text-orange-700",
    borderClass: "border-orange-200/80",
  },
};
