import { CheckIcon, CircleAlertIcon } from "lucide-react";
import Image from "next/image";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { AUTH_MESSAGES } from "@/lib/messages";
import { GoogleSignInButton } from "./google-sign-in-button";

const FEATURES = [
  "Analisis dari unggahan Excel atau CSV",
  "Prediksi berbasis perhitungan deterministik",
  "Narasi AI untuk menjelaskan hasil analisis",
] as const;

type SignInSectionProps = {
  nextPath: string;
  hasError: boolean;
};

export function SignInSection({ nextPath, hasError }: SignInSectionProps) {
  return (
    <section className="bg-card text-card-foreground flex w-full flex-col justify-center px-6 py-8 sm:px-10 lg:min-h-screen lg:px-12 lg:py-10 xl:px-16">
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-5">
        <div className="flex items-center gap-2.5 lg:hidden">
          <Image
            src="/logo-zenith.svg"
            alt=""
            width={32}
            height={32}
            unoptimized
          />
          <span className="text-foreground text-xl font-bold">Zenith.</span>
        </div>

        <p className="text-brand-accent-strong text-[11px]/4 font-semibold tracking-wider uppercase">
          Selamat datang di Zenith
        </p>
        <h2 className="text-2xl/[1.25] font-semibold sm:text-3xl/[1.25] xl:text-[32px]/[1.25]">
          Langkah pertama menuju finansial yang lebih sehat.
        </h2>
        <p className="text-muted-foreground text-sm/relaxed sm:text-[15px]/relaxed">
          Masuk untuk mengubah data transaksi menjadi wawasan yang bisa Anda
          tindak lanjuti.
        </p>

        {hasError ? (
          <Alert variant="destructive" role="alert">
            <CircleAlertIcon />
            <AlertDescription>{AUTH_MESSAGES["A-01"]}</AlertDescription>
          </Alert>
        ) : null}

        <GoogleSignInButton nextPath={nextPath} />

        <p className="text-muted-foreground text-xs/[17px]">
          Akun Google Anda digunakan untuk identitas masuk. Tidak ada akses ke
          rekening bank Anda.
        </p>

        <div className="bg-background border-border flex flex-col gap-2.5 rounded-xl border p-5">
          <h3 className="text-sm font-semibold sm:text-base">
            Satu tempat untuk memahami keuangan
          </h3>
          <ul className="text-muted-foreground flex flex-col gap-1.5 text-[13px]/[19px]">
            {FEATURES.map((feature) => (
              <li key={feature} className="flex items-center gap-2">
                <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
        </div>

        {/* K-48: ditampilkan sebagai teks tanpa tautan. */}
        <p className="text-muted-foreground text-[11px]/4">
          Dengan masuk, Anda menyetujui Ketentuan Layanan dan Kebijakan Privasi
          Zenith.
        </p>
      </div>
    </section>
  );
}
