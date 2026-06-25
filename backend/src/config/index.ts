import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env dari root folder backend (dua level di atas src/config/).
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  // PORT diinjeksi platform PaaS (mis. Railway); BACKEND_PORT untuk lokal.
  port: parseInt(process.env.PORT ?? process.env.BACKEND_PORT ?? '5000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  jwt: {
    secret: process.env.JWT_SECRET ?? 'fallback-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  },
  database: {
    url: process.env.DATABASE_URL ?? '',
  },
  mail: {
    // Transport email: 'smtp' (Gmail, untuk dev lokal / hosting yang mengizinkan
    // SMTP) atau 'brevo' (HTTP API, untuk Railway free yang memblokir port SMTP).
    // Default mengikuti keberadaan BREVO_API_KEY agar cukup set satu env saja.
    provider: (process.env.MAIL_PROVIDER ?? (process.env.BREVO_API_KEY ? 'brevo' : 'smtp')) as
      | 'smtp'
      | 'brevo',
    host: process.env.MAIL_HOST ?? 'smtp.gmail.com',
    port: parseInt(process.env.MAIL_PORT ?? '587', 10),
    user: process.env.MAIL_USER ?? '',
    pass: process.env.MAIL_PASS ?? '',
    from: process.env.MAIL_FROM ?? 'LMS HIMSIKA <noreply@himsika.unsika.ac.id>',
    contactTo: process.env.MAIL_CONTACT_TO ?? 'himsika@cs.unsika.ac.id',
    brevoApiKey: process.env.BREVO_API_KEY ?? '',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? '',
  },
  // ── Validasi mahasiswa SI via API kampus saat registrasi mandiri ──
  // Segmen prodi (siNpmPrefix) dan kode prodi resmi (siProdiCode) sengaja
  // dipisah dari kode supaya mudah diganti bila kode prodi berubah.
  unsika: {
    apiBaseUrl: process.env.UNSIKA_API_BASE_URL ?? '',
    apiToken: process.env.UNSIKA_API_TOKEN ?? '',
    siNpmPrefix: process.env.UNSIKA_SI_NPM_PREFIX ?? '10631250',
    siProdiCode: process.env.UNSIKA_SI_PRODI_CODE ?? '57201',
    studentEmailDomain: process.env.UNSIKA_STUDENT_EMAIL_DOMAIN ?? 'student.unsika.ac.id',
    timeoutMs: parseInt(process.env.UNSIKA_API_TIMEOUT_MS ?? '8000', 10),
  },
} as const;
