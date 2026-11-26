import { DownloadIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

const REQUIRED_COLUMNS = [
  "Tanggal",
  "Nama Transaksi",
  "Nominal",
  "Tipe",
  "Jenis Pengeluaran",
] as const;

// Panduan klasifikasi Tabel 4.9 SRS, teks mengikuti desain 03.1.
const CLASSIFICATION = [
  { title: "Primer", text: "Kebutuhan dasar dan pendidikan yang esensial." },
  {
    title: "Sekunder",
    text: "Kebutuhan pendukung yang dapat ditunda atau dikurangi.",
  },
  {
    title: "Tersier",
    text: "Kebutuhan opsional yang dapat dihilangkan tanpa mengganggu kebutuhan dasar.",
  },
] as const;

/**
 * Panel "Siapkan berkas Anda" (PRD 5.2 langkah 1). Tombol template nonaktif
 * sampai template dibuat pada WP-04 (AC-01.1).
 */
export function PreparePanelSection() {
  return (
    <aside className="bg-card text-card-foreground border-border flex flex-col gap-5 rounded-xl border p-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Siapkan berkas Anda</h2>
        <p className="text-muted-foreground text-sm">
          Gunakan template agar struktur kolom sesuai.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-3">
          {["Template Excel", "Template CSV"].map((label) => (
            <Button
              key={label}
              variant="secondary"
              disabled
              className="h-10 rounded-sm px-4"
            >
              <DownloadIcon aria-hidden="true" />
              {label}
            </Button>
          ))}
        </div>
        <p className="text-muted-foreground text-xs">
          Template belum tersedia pada versi ini.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="text-muted-foreground text-[11px] font-semibold uppercase">
          Kolom wajib
        </h3>
        <ol className="flex flex-col gap-1.5 text-sm">
          {REQUIRED_COLUMNS.map((column, index) => (
            <li key={column} className="flex gap-3">
              <span className="text-muted-foreground w-5 tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              {column}
            </li>
          ))}
        </ol>
        <p className="text-muted-foreground text-xs">
          Tipe: Pemasukan atau Pengeluaran. Jenis Pengeluaran dikosongkan untuk
          Pemasukan.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold">Panduan klasifikasi</h3>
        <dl className="flex flex-col gap-3 text-sm">
          {CLASSIFICATION.map((item) => (
            <div key={item.title} className="flex flex-col gap-1">
              <dt className="font-semibold">{item.title}</dt>
              <dd className="text-muted-foreground">{item.text}</dd>
            </div>
          ))}
        </dl>
        <p className="text-brand-accent-strong text-sm font-medium">
          Klasifikasi pengeluaran ditentukan oleh Anda, bukan oleh AI.
        </p>
      </div>
      <p className="bg-accent text-accent-foreground rounded-lg px-4 py-3 text-sm">
        Unggah data satu siklus pemasukan penuh (sekitar satu bulan) agar hasil
        analisis lebih akurat.
      </p>
    </aside>
  );
}
