import { config } from '../../config/index.js';

/**
 * Validasi mahasiswa Program Studi Sistem Informasi UNSIKA saat registrasi.
 *
 * Strategi dua lapis (urutannya wajib lokal dulu, baru API):
 *   1. Gerbang lokal  — tanpa memanggil API. Email harus `@student.unsika.ac.id`
 *      dan NPM hasil ekstraksi harus cocok pola SI (`^\d{2}<prefix>\d+$`).
 *   2. Validasi API   — sumber kebenaran. Memastikan NPM benar-benar terdaftar
 *      di basis data kampus, dengan cross-check kode prodi bila tersedia.
 *
 * Catatan keterbatasan (lihat summary.md): response API UNSIKA tidak memuat
 * field status keaktifan, sehingga lapis ini membuktikan "terdaftar", bukan
 * "aktif". NPM tak terdaftar dijawab upstream dengan HTTP 500 "Server Error",
 * sehingga 500 diperlakukan sebagai "tidak ditemukan", bukan kegagalan fatal.
 */

export type SiValidationCode =
  | 'ELIGIBLE'
  | 'NOT_STUDENT_DOMAIN'
  | 'NOT_SI_PATTERN'
  | 'NIM_NOT_FOUND'
  | 'NOT_SI_PRODI';

export interface SiValidationResult {
  eligible: boolean;
  /** Pesan siap tampil ke user (Bahasa Indonesia). */
  reason: string;
  code: SiValidationCode;
  npm?: string;
  nama?: string;
  prodi?: string;
}

/** Error terstruktur yang dipakai saat API tidak bisa diandalkan (degradasi). */
function unavailable(): never {
  throw {
    statusCode: 503,
    code: 'UNSIKA_UNAVAILABLE',
    message:
      'Validasi data mahasiswa sedang tidak tersedia. Silakan coba lagi nanti atau hubungi admin HIMSIKA.',
  };
}

export function isStudentEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${config.unsika.studentEmailDomain}`);
}

/** Ambil local-part (kandidat NPM) dari email `npm@student.unsika.ac.id`. */
function extractNpmFromEmail(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  const at = normalized.indexOf('@');
  if (at <= 0) return null;
  return normalized.slice(0, at);
}

/** Gerbang lokal: 2 digit angkatan + segmen prodi SI + nomor urut. */
function matchesSiNpmPattern(npm: string): boolean {
  const pattern = new RegExp(`^\\d{2}${config.unsika.siNpmPrefix}\\d+$`);
  return pattern.test(npm);
}

interface UnsikaMahasiswa {
  nim?: string;
  nama_mahasiswa?: string;
  prodi?: string;
  kode_prodi?: string | number;
}

/**
 * Validasi satu email mahasiswa. Selalu mengembalikan hasil terstruktur untuk
 * kasus "tidak eligible". Hanya melempar (UNSIKA_UNAVAILABLE) ketika API benar-
 * benar tidak bisa dipercaya (jaringan, timeout, kredensial), agar pemanggil
 * bisa men-degradasi tanpa salah menolak mahasiswa yang sah.
 */
export async function validateSiStudent(email: string): Promise<SiValidationResult> {
  // ── Lapis 1: gerbang lokal ──
  if (!isStudentEmail(email)) {
    return {
      eligible: false,
      code: 'NOT_STUDENT_DOMAIN',
      reason:
        'Registrasi mandiri hanya untuk email mahasiswa (@student.unsika.ac.id). Untuk email lain, silakan hubungi admin HIMSIKA.',
    };
  }

  const npm = extractNpmFromEmail(email);
  if (!npm || !matchesSiNpmPattern(npm)) {
    return {
      eligible: false,
      code: 'NOT_SI_PATTERN',
      reason: 'Email ini bukan email mahasiswa Program Studi Sistem Informasi UNSIKA.',
    };
  }

  // ── Lapis 2: validasi API ──
  if (!config.unsika.apiBaseUrl || !config.unsika.apiToken) {
    // Belum dikonfigurasi → jangan menolak diam-diam, perlakukan sbg unavailable.
    unavailable();
  }

  let res: Response;
  try {
    res = await fetch(`${config.unsika.apiBaseUrl}/mahasiswa/nim/${encodeURIComponent(npm)}`, {
      headers: {
        Authorization: `Bearer ${config.unsika.apiToken}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(config.unsika.timeoutMs),
    });
  } catch {
    // Jaringan putus / timeout.
    unavailable();
  }

  // Kredensial salah → jangan diartikan sebagai "tidak terdaftar".
  if (res.status === 401 || res.status === 403) {
    unavailable();
  }

  // Upstream membalas 500 "Server Error" untuk NIM yang tidak terdaftar; 404
  // diperlakukan sama. Selain itu, status >=502 dianggap gangguan upstream.
  if (res.status === 404 || res.status === 500) {
    return {
      eligible: false,
      code: 'NIM_NOT_FOUND',
      reason:
        'NPM tidak terdaftar sebagai mahasiswa Sistem Informasi UNSIKA. Periksa kembali email kampusmu atau hubungi admin HIMSIKA.',
    };
  }
  if (!res.ok) {
    unavailable();
  }

  const body = (await res.json().catch(() => null)) as { data?: UnsikaMahasiswa[] } | null;
  const mhs = body?.data?.[0];
  if (!mhs || !mhs.nim) {
    return {
      eligible: false,
      code: 'NIM_NOT_FOUND',
      reason:
        'NPM tidak terdaftar sebagai mahasiswa Sistem Informasi UNSIKA. Periksa kembali email kampusmu atau hubungi admin HIMSIKA.',
    };
  }

  // Cross-check sekunder kode prodi (bila API menyediakannya).
  if (
    config.unsika.siProdiCode &&
    mhs.kode_prodi != null &&
    String(mhs.kode_prodi) !== config.unsika.siProdiCode
  ) {
    return {
      eligible: false,
      code: 'NOT_SI_PRODI',
      reason: 'Berdasarkan data kampus, email ini bukan mahasiswa Program Studi Sistem Informasi.',
    };
  }

  return {
    eligible: true,
    code: 'ELIGIBLE',
    reason: 'Tervalidasi sebagai mahasiswa Sistem Informasi UNSIKA.',
    npm: mhs.nim,
    nama: mhs.nama_mahasiswa,
    prodi: mhs.prodi,
  };
}
