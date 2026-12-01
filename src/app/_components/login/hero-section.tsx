import Image from "next/image";

import { APP_LABEL } from "@/components/app-layout/nav-items";
import { formatRupiah } from "@/lib/format/rupiah";

// Nilai ilustrasi statis sesuai desain 01 (K-49), bukan data pengguna.
const ILLUSTRATION_BALANCE = 613000;

function WideBreak() {
  return <br className="hidden xl:inline" />;
}

export function HeroSection() {
  return (
    <section className="bg-primary text-primary-foreground flex w-full flex-col justify-center px-6 py-8 sm:px-10 lg:min-h-screen lg:px-12 lg:py-10 xl:px-16">
      <div className="mx-auto flex w-full max-w-[520px] flex-col">
        <div className="flex items-center gap-3">
          <Image
            src="/logo-zenith.svg"
            alt=""
            width={40}
            height={40}
            unoptimized
            priority
          />
          <span className="text-2xl font-bold tracking-tight">Zenith.</span>
        </div>

        <p className="text-panel-muted-foreground mt-6 text-[11px]/4 font-semibold uppercase tracking-wider lg:mt-8">
          {APP_LABEL}
        </p>
        <h1 className="mt-3 text-3xl/[1.2] font-semibold sm:text-4xl/[1.2] xl:text-[44px]/[1.18]">
          Kenali uangmu.
          <WideBreak /> Kendalikan
          <WideBreak /> masa depanmu.
        </h1>
        <p className="text-panel-muted-foreground mt-4 text-sm/relaxed sm:text-[15px]/relaxed">
          Pahami kesehatan arus kas, prediksi daya tahan saldo, dan
          <WideBreak /> ambil keputusan finansial dengan lebih tenang.
        </p>

        <div
          aria-hidden="true"
          className="bg-panel text-panel-foreground border-panel-border mt-6 flex w-full flex-col rounded-xl border p-5"
        >
          <p className="text-panel-muted-foreground text-[10px]/4 font-semibold uppercase tracking-wider">
            Kesehatan finansial Anda
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-4">
            <span className="text-3xl font-semibold tracking-tight sm:text-[34px]/[40px]">
              {formatRupiah(ILLUSTRATION_BALANCE)}
            </span>
            <span className="bg-status-sehat-soft text-status-sehat inline-flex h-7 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold">
              <span className="bg-status-sehat size-2 rounded-full" />
              HEALTHY
            </span>
          </div>
          <p className="text-panel-muted-foreground mt-3 text-xs">
            Saldo saat ini · 1 sampai 14 November 2026
          </p>
          <div className="mt-3 flex gap-1">
            <span className="bg-chart-1 h-2.5 flex-[174] rounded-full" />
            <span className="bg-chart-2 h-2.5 flex-[79] rounded-full" />
            <span className="bg-brand-accent h-2.5 flex-[251] rounded-full" />
          </div>
          <p className="mt-3.5 text-[13px]/[18px]">
            Lebih jelas melihat kondisi. Lebih siap melangkah.
          </p>
        </div>

        <p className="text-panel-muted-foreground mt-5 text-xs">
          Dirancang untuk perjalanan finansial mahasiswa.
        </p>
      </div>
    </section>
  );
}
