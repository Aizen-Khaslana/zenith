import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { HEALTHY_RATIO_PERCENT } from "@/lib/config/constants";
import {
  MAX_PRIMER_CUT_PERCENT,
  MAX_SEKUNDER_CUT_PERCENT,
  MAX_TERSIER_CUT_PERCENT,
  SEKARAT_BALANCE_PERCENT,
  SEKARAT_RUNWAY_DAYS,
} from "@/lib/engine/constants";
import { requireSession } from "@/server/better-auth/require-session";

const TEAM_MEMBERS = [
  { code: "TIM PEMBUAT · 01", name: "Muhammad Zaidan Rahman" },
  { code: "TIM PEMBUAT · 02", name: "Zaky Rizzan Zain" },
  { code: "TIM PEMBUAT · 03", name: "Muhamad Ikshan Suherman" },
] as const;

export default async function AboutPage() {
  await requireSession();

  return (
    <div className="flex flex-col gap-8">
      <PageBreadcrumb items={[{ title: "About & Panduan" }]} />
      <PageHeader
        title="Tentang Zenith & Panduan"
        description="Kenali aplikasinya. Pahami angkanya. Ambil keputusan dengan lebih tenang."
      />

      {/* 01 Klinik finansial untuk kehidupan mahasiswa */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">
            01 Klinik finansial untuk kehidupan mahasiswa.
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Zenith membantu mahasiswa memahami arus kas, mengantisipasi saldo
            menipis, dan menguji target finansial bukan sekadar mencatat
            pengeluaran.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {TEAM_MEMBERS.map((m) => (
            <div
              key={m.code}
              className="bg-card border-border rounded-xl border p-5"
            >
              <span className="text-muted-foreground text-[10px] font-semibold uppercase tracking-wider">
                {m.code}
              </span>
              <p className="mt-1.5 text-sm font-semibold">{m.name}</p>
              <p className="text-muted-foreground mt-3 text-xs">
                Rekayasa Perangkat Lunak
              </p>
            </div>
          ))}
        </div>
        <p className="text-muted-foreground text-xs">
          Kampus UPI di Cibiru, Universitas Pendidikan Indonesia
        </p>
      </section>

      {/* 02 Panduan Penggunaan & Klasifikasi */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">
          02 Panduan Penggunaan &amp; Klasifikasi
        </h2>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="bg-card border-border space-y-2 rounded-xl border p-5">
            <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              Primer
            </span>
            <h3 className="text-sm font-semibold">Kebutuhan pokok</h3>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Makan, tempat tinggal, dan transportasi wajib. Dikunci{" "}
              {MAX_PRIMER_CUT_PERCENT}% pada simulasi.
            </p>
          </div>

          <div className="bg-card border-border space-y-2 rounded-xl border p-5">
            <span className="bg-muted text-foreground inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold">
              Sekunder
            </span>
            <h3 className="text-sm font-semibold">Penunjang aktivitas</h3>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Internet, buku, dan perlengkapan kuliah. Dapat dipangkas hingga{" "}
              {MAX_SEKUNDER_CUT_PERCENT}%.
            </p>
          </div>

          <div className="bg-card border-border space-y-2 rounded-xl border p-5">
            <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              Tersier
            </span>
            <h3 className="text-sm font-semibold">Keinginan fleksibel</h3>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Nongkrong, hiburan, dan belanja non-esensial. Prioritas
              pemangkasan hingga {MAX_TERSIER_CUT_PERCENT}%.
            </p>
          </div>
        </div>

        <div className="bg-card border-border rounded-xl border p-5 text-xs">
          <p className="font-semibold">Pemasukan Internal vs Eksternal</p>
          <p className="text-muted-foreground mt-1">
            Internal: dukungan keluarga / orang tua. &nbsp; Eksternal: kerja,
            freelance, atau beasiswa.
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-5 text-xs">
          <p className="font-semibold text-emerald-800">
            Tips Sheets &amp; template CSV
          </p>
          <p className="text-muted-foreground mt-1">
            Gunakan format tanggal YYYY-MM-DD. Isi Nama Transaksi &amp; Nominal
            secara manual; perbaiki baris merah sebelum menyimpan dan
            menganalisis.
          </p>
        </div>
      </section>

      {/* 03 Parameter Kesehatan & Saldo Sekarat (docs/KEPUTUSAN.md K1) */}
      <section id="parameter" className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">
            03 Parameter Kesehatan &amp; Saldo Sekarat
          </h2>
          <p className="text-muted-foreground mt-1 text-xs">
            Status kesehatan hanya ditentukan oleh rasio arus kas bersih, yaitu
            pemasukan dikurangi pengeluaran dibagi pemasukan. Saldo Sekarat
            adalah penanda tambahan yang tidak mengubah status.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
            <span className="text-xs font-bold text-emerald-700">● Sehat</span>
            <p className="text-base font-bold">
              Rasio arus kas paling sedikit {HEALTHY_RATIO_PERCENT}%
            </p>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Pemasukan cukup untuk menyisihkan sebagian uang.
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-5">
            <span className="text-xs font-bold text-amber-700">● Rawan</span>
            <p className="text-base font-bold">
              Rasio arus kas 0% sampai di bawah {HEALTHY_RATIO_PERCENT}%
            </p>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Pengeluaran belum melebihi pemasukan, tetapi sisanya tipis.
              Tinjau pengeluaran fleksibel lebih awal.
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/70 p-5">
            <span className="text-xs font-bold text-red-700">● Kritis</span>
            <p className="text-base font-bold">Rasio arus kas di bawah 0%</p>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Pengeluaran melebihi pemasukan, termasuk bila tidak ada pemasukan
              sama sekali pada periode data.
            </p>
          </div>
        </div>

        <div className="bg-muted/50 border-border space-y-2 rounded-xl border p-5">
          <span className="text-xs font-bold">Lencana Saldo menipis</span>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Tampil di samping status bila saldo sudah habis, saldo tersisa
            paling banyak {SEKARAT_BALANCE_PERCENT}% dari total dana masuk
            (saldo awal ditambah pemasukan), atau runway tersisa{" "}
            {SEKARAT_RUNWAY_DAYS} hari atau kurang. Status tetap mengikuti
            rasio arus kas, sehingga status Sehat dapat disertai lencana ini.
            Prioritaskan kebutuhan pokok bila lencana ini muncul.
          </p>
        </div>
      </section>
    </div>
  );
}
