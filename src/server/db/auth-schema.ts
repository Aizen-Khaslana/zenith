// Tabel autentikasi Better Auth (PRD Lampiran A.2). Google OAuth satu-satunya
// penyedia. Kolom tambahan: users.ai_consent_at dan users.ai_consent (K10).
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const createdAtCol = () =>
  integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date());
const updatedAtCol = () =>
  integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date());

const userColumns = () => ({
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  aiConsentAt: integer("ai_consent_at", { mode: "timestamp" }), // nullable, FT-05
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
});

export const users = sqliteTable("users", {
  ...userColumns(),
  // Keputusan persetujuan AI (KEPUTUSAN K10). null berarti belum diputuskan.
  aiConsent: text("ai_consent", { enum: ["GRANTED", "DECLINED"] }),
});

// Tabel yang sama tanpa ai_consent, khusus adapter Better Auth. Adapter memakai
// select() penuh, sehingga kolom yang belum dimigrasikan akan memutus login.
// Tidak diekspor sebagai tabel agar drizzle-kit hanya melihat `users`.
const betterAuthUsers = sqliteTable("users", userColumns());

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [
    uniqueIndex("sessions_token_uq").on(t.token),
    index("sessions_user_idx").on(t.userId),
  ],
);

export const accounts = sqliteTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    providerId: text("provider_id").notNull(), // selalu "google"
    accountId: text("account_id").notNull(), // ID akun pada Google
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp",
    }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp",
    }),
    scope: text("scope"),
    password: text("password"), // tidak dipakai, selalu NULL, jangan dihapus dari skema
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [
    uniqueIndex("accounts_provider_account_uq").on(t.providerId, t.accountId),
    index("accounts_user_idx").on(t.userId),
  ],
);

export const verifications = sqliteTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

/** Skema untuk drizzleAdapter Better Auth (lihat betterAuthUsers). */
export const betterAuthSchema = {
  users: betterAuthUsers,
  sessions,
  accounts,
  verifications,
};
