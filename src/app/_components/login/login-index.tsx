import { HeroSection } from "./hero-section";
import { SignInSection } from "./sign-in-section";

type LoginIndexProps = {
  nextPath: string;
  hasError: boolean;
};

// Pada layar lebar, kedua panel seimbang (50:50) dan muat dalam 1 layar penuh.
// Pada layar sempit, formulir masuk tampil lebih dahulu agar tombol langsung terlihat.
export function LoginIndex({ nextPath, hasError }: LoginIndexProps) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="order-2 flex lg:order-1">
        <HeroSection />
      </div>
      <div className="order-1 flex lg:order-2">
        <SignInSection nextPath={nextPath} hasError={hasError} />
      </div>
    </main>
  );
}
