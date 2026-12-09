import Image from "next/image";

import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";
import { HEALTH_PARAMETER_TEXT } from "@/app/_components/sheets/sheets-notes";
import {
  MAX_PRIMER_CUT_PERCENT,
  MAX_SEKUNDER_CUT_PERCENT,
  MAX_TERSIER_CUT_PERCENT,
  SEKARAT_BALANCE_PERCENT,
  SEKARAT_RUNWAY_DAYS,
} from "@/lib/engine/constants";
import { requireSession } from "@/server/better-auth/require-session";

const TEAM_MEMBERS = [
  {
    name: "Muhammad Zaidan Rahman",
    nim: "2404903",
    role: "Developer",
    program: "Rekayasa Perangkat Lunak",
    photo: "/zaidan.png",
    githubUrl: "https://github.com/muzaaja",
    instagramUrl: "https://www.instagram.com/maujaii",
  },
  {
    name: "Zaky Rizzan Zain",
    nim: "2403342",
    role: "Developer",
    program: "Rekayasa Perangkat Lunak",
    photo: "/zaky.png",
    githubUrl: "https://github.com/Aizen-Khaslana",
    instagramUrl: "https://www.instagram.com/aizen_kaslana",
  },
  {
    name: "Muhamad Ikshan Suherman",
    nim: "2402784",
    role: "Developer",
    program: "Rekayasa Perangkat Lunak",
    photo: "/ikshan.png",
    githubUrl: "https://github.com/kyz-prjkt",
    instagramUrl: "https://www.instagram.com/ikshanmuhamad_",
  },
] as const;

const LECTURER = {
  badge: "Dosen Pengampu",
  courseLabel: "MATA KULIAH · PROBABILITAS DAN STATISTIKA",
  name: "Muh. Asriadi AM, S.Pd., M.Pd.",
  role: "Dosen Pembimbing Proyek Zenith",
  description:
    "Memberikan bimbingan akademik dan meninjau metodologi pengembangan. Memvalidasi sistem Zenith agar sesuai dengan tujuan proyek.",
  photo: "/pak asriadi.png",
} as const;

export default async function AboutPage() {
  await requireSession();

  return (
    <div className="flex flex-col gap-10">
      <PageBreadcrumb items={[{ title: "About & Panduan" }]} />
      <PageHeader
        title="Tentang Zenith & Panduan"
        description="Kenali aplikasinya. Pahami angkanya. Ambil keputusan dengan lebih tenang."
      />

      {/* 01 Klinik finansial untuk kehidupan mahasiswa */}
      <section className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            01 Klinik finansial untuk kehidupan mahasiswa.
          </h2>
          <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
            Zenith membantu mahasiswa memahami arus kas, mengantisipasi saldo
            menipis, dan menguji target finansial bukan sekadar mencatat
            pengeluaran.
          </p>
        </div>

        <div className="space-y-3.5">
          <h3 className="text-base font-semibold">Mahasiswa Pengembang</h3>
          <div className="grid gap-5 md:grid-cols-3">
            {TEAM_MEMBERS.map((member) => (
              <div
                key={member.nim}
                className="bg-card border-border flex flex-col rounded-xl border p-6"
              >
                <span className="inline-block self-start rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  {member.role}
                </span>

                <div className="bg-muted border-border/60 relative mx-auto mt-5 h-48 w-44 overflow-hidden rounded-xl border">
                  <Image
                    src={member.photo}
                    alt={`Foto ${member.name}`}
                    fill
                    sizes="176px"
                    className="object-cover object-top"
                  />
                </div>

                <div className="mt-5 flex flex-col items-center text-center">
                  <p className="text-base font-semibold">{member.name}</p>
                  <span className="mt-2 inline-block rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-700 tabular-nums">
                    {member.nim}
                  </span>
                </div>

                <div className="border-border mt-6 flex items-center justify-between gap-3 border-t pt-4">
                  <p className="text-muted-foreground text-sm">
                    {member.program}
                  </p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <a
                      href={member.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`GitHub ${member.name}`}
                      title={`GitHub ${member.name}`}
                      className="hover:bg-muted rounded-md p-1.5 transition-colors"
                    >
                      <Image
                        src="/GitHub.svg"
                        alt=""
                        width={20}
                        height={20}
                        unoptimized
                      />
                    </a>
                    <a
                      href={member.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Instagram ${member.name}`}
                      title={`Instagram ${member.name}`}
                      className="hover:bg-muted rounded-md p-1.5 transition-colors"
                    >
                      <Image
                        src="/INSTAGRAM.svg"
                        alt=""
                        width={20}
                        height={20}
                        unoptimized
                      />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3.5">
          <h3 className="text-base font-semibold">Dosen Pengampu</h3>
          <div className="bg-card border-border flex flex-col gap-6 rounded-xl border p-6 sm:flex-row sm:items-center sm:p-7">
            <div className="bg-muted border-border/60 relative mx-auto h-48 w-44 shrink-0 overflow-hidden rounded-xl border sm:mx-0">
              <Image
                src={LECTURER.photo}
                alt={`Foto ${LECTURER.name}`}
                fill
                sizes="176px"
                className="object-cover object-top"
              />
            </div>

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="flex flex-col items-center gap-2.5 sm:flex-row sm:flex-wrap sm:justify-start sm:gap-3">
                <span className="bg-primary text-primary-foreground inline-block rounded-full px-3.5 py-1 text-xs font-semibold">
                  {LECTURER.badge}
                </span>
                <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                  {LECTURER.courseLabel}
                </span>
              </div>

              <p className="mt-3 text-xl font-bold tracking-tight sm:text-2xl">
                {LECTURER.name}
              </p>
              <p className="text-brand-accent-strong mt-1 text-sm font-semibold">
                {LECTURER.role}
              </p>
              <p className="text-muted-foreground mx-auto mt-3 max-w-2xl text-sm leading-relaxed sm:mx-0">
                {LECTURER.description}
              </p>
            </div>
          </div>
        </div>

        <p className="text-muted-foreground text-sm">
          Kampus UPI di Cibiru, Universitas Pendidikan Indonesia
        </p>
      </section>

      {/* 02 Panduan Penggunaan & Klasifikasi */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">
          02 Panduan Penggunaan &amp; Klasifikasi
        </h2>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="bg-card border-border space-y-2.5 rounded-xl border p-6">
            <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              Primer
            </span>
            <h3 className="text-base font-semibold">Kebutuhan pokok</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Makan, tempat tinggal, dan transportasi wajib. Dikunci{" "}
              {MAX_PRIMER_CUT_PERCENT}% pada simulasi.
            </p>
          </div>

          <div className="bg-card border-border space-y-2.5 rounded-xl border p-6">
            <span className="bg-muted text-foreground inline-block rounded-full px-3 py-1 text-xs font-semibold">
              Sekunder
            </span>
            <h3 className="text-base font-semibold">Penunjang aktivitas</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Internet, buku, dan perlengkapan kuliah. Dapat dipangkas hingga{" "}
              {MAX_SEKUNDER_CUT_PERCENT}%.
            </p>
          </div>

          <div className="bg-card border-border space-y-2.5 rounded-xl border p-6">
            <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              Tersier
            </span>
            <h3 className="text-base font-semibold">Keinginan fleksibel</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Nongkrong, hiburan, dan belanja non-esensial. Prioritas
              pemangkasan hingga {MAX_TERSIER_CUT_PERCENT}%.
            </p>
          </div>
        </div>

        <div className="bg-card border-border rounded-xl border p-6 text-sm">
          <p className="font-semibold">Pemasukan Internal vs Eksternal</p>
          <p className="text-muted-foreground mt-1.5 leading-relaxed">
            Internal: dukungan keluarga / orang tua. &nbsp; Eksternal: kerja,
            freelance, atau beasiswa.
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-6 text-sm">
          <p className="font-semibold text-emerald-800">
            Tips Sheets &amp; template CSV
          </p>
          <p className="text-muted-foreground mt-1.5 leading-relaxed">
            Gunakan format tanggal YYYY-MM-DD. Isi Nama Transaksi &amp; Nominal
            secara manual; perbaiki baris merah sebelum menyimpan dan
            menganalisis.
          </p>
        </div>
      </section>

      {/* 03 Parameter Kesehatan & Saldo Sekarat (docs/KEPUTUSAN.md K1) */}
      <section id="parameter" className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            03 Parameter Kesehatan &amp; Saldo Sekarat
          </h2>
          <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
            Status kesehatan hanya ditentukan oleh rasio arus kas bersih, yaitu
            pemasukan dikurangi pengeluaran dibagi pemasukan. Saldo Sekarat
            adalah penanda tambahan yang tidak mengubah status.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-6">
            <span className="text-sm font-bold text-emerald-700">● Sehat</span>
            <p className="text-base font-bold">
              {HEALTH_PARAMETER_TEXT.HEALTHY}
            </p>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Pemasukan cukup untuk menyisihkan sebagian uang.
            </p>
          </div>

          <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-6">
            <span className="text-sm font-bold text-amber-700">● Rawan</span>
            <p className="text-base font-bold">
              {HEALTH_PARAMETER_TEXT.CAUTION}
            </p>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Pengeluaran belum melebihi pemasukan, tetapi sisanya tipis. Tinjau
              pengeluaran fleksibel lebih awal.
            </p>
          </div>

          <div className="space-y-2.5 rounded-xl border border-red-200 bg-red-50/70 p-6">
            <span className="text-sm font-bold text-red-700">● Kritis</span>
            <p className="text-base font-bold">Rasio arus kas di bawah 0%</p>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Pengeluaran melebihi pemasukan, termasuk bila tidak ada pemasukan
              sama sekali pada periode data.
            </p>
          </div>
        </div>

        <div className="bg-muted/50 border-border space-y-2 rounded-xl border p-6">
          <span className="text-sm font-bold">Lencana Saldo menipis</span>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Tampil di samping status bila saldo sudah habis, saldo tersisa
            paling banyak {SEKARAT_BALANCE_PERCENT}% dari total dana masuk
            (saldo awal ditambah pemasukan), atau runway tersisa{" "}
            {SEKARAT_RUNWAY_DAYS} hari atau kurang. Status tetap mengikuti rasio
            arus kas, sehingga status Sehat dapat disertai lencana ini.
            {SEKARAT_RUNWAY_DAYS} hari atau kurang. Status tetap mengikuti rasio
            arus kas, sehingga status Sehat dapat disertai lencana ini.
            Prioritaskan kebutuhan pokok bila lencana ini muncul.
          </p>
        </div>
      </section>
    </div>
  );
}
