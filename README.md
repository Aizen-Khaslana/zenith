# Zenith

Zenith adalah aplikasi web untuk membantu pengguna mengelola dan memahami kondisi keuangan melalui pencatatan transaksi, analisis arus kas, diagnosis pengeluaran, serta simulasi target keuangan. Data disimpan berdasarkan direktori sehingga setiap dataset dapat dikelola dan dianalisis secara terpisah.

Aplikasi menyediakan input transaksi melalui spreadsheet, impor berkas CSV/Excel, ringkasan analitik, dan simulasi skenario keuangan.
# Zenith

Zenith adalah aplikasi web untuk membantu pengguna mengelola dan memahami kondisi keuangan melalui pencatatan transaksi, analisis arus kas, diagnosis pengeluaran, serta simulasi target keuangan. Data disimpan berdasarkan direktori sehingga setiap dataset dapat dikelola dan dianalisis secara terpisah.

Aplikasi menyediakan input transaksi melalui spreadsheet, impor berkas CSV/Excel, ringkasan analitik, dan simulasi skenario keuangan.

## Fitur Utama

- **Autentikasi Google** — masuk menggunakan akun Google melalui Better Auth.
- **Direktori data** — membuat, melihat, mengganti nama, mengubah tema, dan menghapus direktori dataset.
- **Input dan impor transaksi** — mencatat transaksi melalui Sheets atau mengimpor data CSV/XLS/XLSX.
- **Dashboard keuangan** — menampilkan ringkasan pemasukan dan pengeluaran, saldo, kesehatan arus kas, komposisi pengeluaran, serta indikator runway.
- **Analisis pengeluaran** — mendeteksi pola pengeluaran (*boncos*), membuat rekap bulanan, dan menghitung batas pengeluaran yang aman.
- **Simulasi skenario** — mengevaluasi target seperti pembelian barang impian atau pelunasan utang berdasarkan kondisi dataset.
- **Insight analisis** — menyediakan narasi ringkasan berbasis template; integrasi Gemini disiapkan melalui konfigurasi API key.

## Teknologi

| Area | Teknologi |
| --- | --- |
| Framework | Next.js 15, React 19, TypeScript |
| Styling dan UI | Tailwind CSS 4, Base UI, komponen shadcn/ui |
| API | tRPC 11, TanStack React Query |
| Validasi | Zod |
| Autentikasi | Better Auth, Google OAuth |
| Database | Turso (libSQL/SQLite) |
| ORM dan migrasi | Drizzle ORM, Drizzle Kit |
| Visualisasi | Recharts |
| Pengolahan berkas | PapaParse, SheetJS (xlsx) |
| Runtime dan package manager | Bun |

## Persyaratan

Pastikan perangkat pengembangan sudah memiliki:

- [Bun](https://bun.sh/) versi yang kompatibel dengan proyek.
- Akun dan database [Turso](https://turso.tech/).
- Kredensial OAuth Google dari [Google Cloud Console](https://console.cloud.google.com/).
- Git.

## Instalasi dan Menjalankan Proyek

1. Clone repositori dan masuk ke direktori proyek:

   ```bash
   git clone https://github.com/kyz-prjkt/zenith.git
   cd zenith
   ```

2. Instal dependensi:

   ```bash
   bun install
   ```

3. Buat berkas environment lokal:

   **Windows (PowerShell):**
   ```powershell
   Copy-Item .env.example .env
   ```

   **Linux/macOS:**
   ```bash
   cp .env.example .env
   ```

4. Isi seluruh variabel yang diperlukan pada berkas `.env` sesuai konfigurasi layanan yang digunakan.

5. Jalankan migrasi database (lihat bagian [Database](#database)).

6. Jalankan server pengembangan:

   ```bash
   bun run dev
   ```

7. Buka [http://localhost:3000](http://localhost:3000) pada browser.

## Konfigurasi Environment

Salin `.env.example` menjadi `.env`, kemudian lengkapi nilai berikut.

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DATABASE_URL` | Ya | URL database Turso/libSQL. |
| `TURSO_AUTH_TOKEN` | Sesuai konfigurasi database | Token autentikasi database Turso. |
| `BETTER_AUTH_SECRET` | Ya | Secret Better Auth, minimal 32 karakter. |
| `BETTER_AUTH_URL` | Ya | URL dasar aplikasi, misalnya `http://localhost:3000`. |
| `GOOGLE_CLIENT_ID` | Ya | OAuth Client ID dari Google Cloud. |
| `GOOGLE_CLIENT_SECRET` | Ya | OAuth Client Secret dari Google Cloud. |
| `GEMINI_API_KEY` | Opsional | API key Gemini untuk kebutuhan integrasi AI. |
| `NODE_ENV` | Otomatis | Mode aplikasi: `development`, `test`, atau `production`. |

### Google OAuth

Tambahkan URL berikut sebagai **Authorized redirect URI** pada konfigurasi OAuth Google untuk pengembangan lokal:

```text
http://localhost:3000/api/auth/callback/google
```

Untuk deployment, sesuaikan URL callback dengan domain aplikasi yang digunakan. Zenith menggunakan Google sebagai penyedia autentikasi; login email/password tidak diaktifkan.

> Jangan pernah memasukkan berkas `.env`, token, secret, atau kredensial pribadi ke Git. Gunakan `.env.example` hanya sebagai templat tanpa nilai rahasia.

## Database

Zenith menggunakan Turso (libSQL) dengan Drizzle ORM. Konfigurasi skema berada pada:

- `src/server/db/auth-schema.ts` — tabel autentikasi Better Auth.
- `src/server/db/schema.ts` — tabel domain aplikasi.
- `drizzle.config.ts` — konfigurasi Drizzle Kit.
- `drizzle/` — berkas migrasi SQL.

Perintah database:

```bash
# Membuat berkas migrasi dari perubahan skema
bun run db:generate

# Menerapkan migrasi ke database yang dikonfigurasi
bun run db:migrate

# Membuka Drizzle Studio
bun run db:studio
```

**Catatan untuk database tim:** gunakan satu penanggung jawab migrasi pada database bersama. Hindari beberapa anggota tim menerapkan migrasi secara bersamaan.

### Ringkasan Entitas Data

| Tabel | Kegunaan |
| --- | --- |
| `users` | Identitas dan profil pengguna. |
| `sessions` | Sesi autentikasi pengguna. |
| `accounts` | Relasi akun penyedia autentikasi. |
| `verifications` | Data verifikasi Better Auth. |
| `directories` | Direktori dataset milik pengguna. |
| `import_batches` | Metadata impor dan periode dataset. |
| `transactions` | Baris transaksi pemasukan dan pengeluaran. |
| `batch_analytics` | Hasil perhitungan analitik suatu batch. |
| `simulations` | Skenario simulasi yang terkait dengan batch. |
| `ai_feedbacks` | Narasi atau feedback analisis yang tersimpan. |

Relasi data menggunakan foreign key dan aturan penghapusan berantai (*cascade*) pada entitas turunannya. Setiap direktori dimiliki oleh satu pengguna dan menjadi konteks akses bagi dataset terkait.

## Struktur Proyek

Berikut gambaran direktori utama pada repositori:

```text
zenith/
├── drizzle/                  # Migrasi database SQL
├── public/                   # Aset statis
├── src/
│   ├── app/
│   │   ├── (app)/             # Halaman aplikasi setelah login
│   │   │   ├── dashboard/     # Dashboard analitik
│   │   │   ├── direktori-data/ # Pengelolaan dan input dataset
│   │   │   ├── directories/   # Rute detail direktori
│   │   │   ├── simulasi/      # Simulasi skenario
│   │   │   └── settings/      # Pengaturan
│   │   ├── api/               # Route handler autentikasi dan tRPC
│   │   ├── login/             # Halaman login
│   │   └── _components/       # Komponen khusus halaman
│   ├── components/            # Komponen UI bersama
│   ├── hooks/                 # React hooks
│   ├── layouts/               # Komponen/layout pendukung
│   ├── lib/                   # Engine, domain, skema, dan utilitas
│   ├── server/
│   │   ├── api/               # Router, prosedur, dan konteks tRPC
│   │   ├── better-auth/       # Konfigurasi autentikasi
│   │   ├── db/                # Koneksi dan skema database
│   │   └── services/          # Logika layanan aplikasi
│   ├── styles/                # Styling global
│   ├── trpc/                  # Integrasi tRPC sisi klien/server
│   └── middleware.ts          # Penanganan path halaman terlindungi
├── .env.example               # Templat environment
├── drizzle.config.ts          # Konfigurasi migrasi
├── package.json
└── tsconfig.json
```

## Gambaran Alur Aplikasi

1. Pengguna masuk melalui Google OAuth.
2. Pengguna membuat atau memilih direktori data.
3. Pengguna memasukkan transaksi melalui Sheets atau mengimpor CSV/Excel.
4. Server memvalidasi payload transaksi menggunakan skema Zod.
5. Engine analitik menghitung ringkasan keuangan, klasifikasi pengeluaran, deteksi pola, batas aman, dan indikator runway.
6. Dataset, transaksi, hasil analitik, serta narasi disimpan ke database dalam satu transaksi database.
7. Dashboard menyajikan hasil analisis, sedangkan halaman Simulasi menggunakan data dan analitik tersebut untuk menghitung skenario target.

## API Internal

Komunikasi data aplikasi menggunakan tRPC. Router utama didefinisikan di `src/server/api/root.ts` dan diakses melalui endpoint HTTP `/api/trpc`.

| Router | Operasi | Fungsi |
| --- | --- | --- |
| `directory` | `list`, `get` | Mengambil daftar dan detail direktori milik pengguna. |
| `directory` | `create`, `rename`, `updateTheme`, `delete` | Mengelola direktori dan tema kartu dataset. |
| `dataset` | `save` | Memvalidasi, menganalisis, dan menyimpan dataset transaksi. |
| `simulation` | `save`, `delete` | Menyimpan, memperbarui, dan menghapus skenario simulasi. |

Seluruh operasi data menggunakan prosedur terlindungi (*protected procedure*) dan konteks sesi pengguna. Pemeriksaan kepemilikan direktori dilakukan di sisi server sebelum data diakses atau diubah.

## Perintah Pengembangan

| Perintah | Kegunaan |
| --- | --- |
| `bun run dev` | Menjalankan server pengembangan Next.js dengan Turbopack. |
| `bun run build` | Membuat build produksi. |
| `bun run start` | Menjalankan server produksi hasil build. |
| `bun run preview` | Build lalu menjalankan server produksi secara lokal. |
| `bun run typecheck` | Memeriksa tipe TypeScript. |
| `bun run lint` | Menjalankan ESLint melalui skrip proyek. |
| `bun run lint:fix` | Menjalankan lint dengan opsi perbaikan. |
| `bun run format:check` | Memeriksa format kode dengan Prettier. |
| `bun run format:write` | Memformat kode dengan Prettier. |
| `bun run test` | Menjalankan pengujian menggunakan Bun Test. |

## Kontribusi

1. Buat branch dari `main` untuk setiap fitur atau perbaikan.
2. Gunakan TypeScript dan ikuti pola struktur serta penamaan yang sudah ada.
3. Validasi input pada batas sistem menggunakan Zod.
4. Letakkan aturan bisnis dan akses database pada lapisan server/service, bukan di komponen UI.
5. Pastikan setiap operasi data memeriksa sesi dan kepemilikan resource.
6. Jalankan pemeriksaan tipe, pengujian, dan format sebelum mengajukan pull request.
7. Jangan sertakan secret, data pengguna, atau berkas environment lokal dalam commit.
