import bcrypt from 'bcrypt';
import prisma from '../../lib/prisma.js';
import { signAuthToken } from '../../utils/jwt.js';
import { verifyGoogleIdToken } from '../../lib/googleAuth.js';
import { isStudentEmail, validateSiStudent, type SiValidationResult } from './unsika.service.js';
import type {
  ActivateInput,
  GoogleAuthInput,
  LoginInput,
  RegisterInput,
} from './auth.validator.js';

const USER_PROFILE_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  status: true,
  provider: true,
  mentorStatus: true,
  bio: true,
  avatarUrl: true,
  linkedinUrl: true,
  githubUrl: true,
  portfolioUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Ubah hasil validasi SI yang tidak eligible menjadi error berdomain. Email
 * non-student diarahkan ke jalur admin (404), sisanya ditolak (403). Hasil
 * `eligible` tidak menghasilkan error.
 */
function rejectIneligible(result: SiValidationResult): void {
  if (result.eligible) return;
  const statusCode = result.code === 'NOT_STUDENT_DOMAIN' ? 404 : 403;
  throw { statusCode, message: result.reason, code: result.code };
}

export const authService = {
  async login(data: LoginInput) {
    const user = await prisma.user.findUnique({ where: { email: data.email } });

    if (!user) {
      throw { statusCode: 401, message: 'Email atau password salah' };
    }

    if (user.status === 'PENDING') {
      throw {
        statusCode: 403,
        message: 'Akun belum diaktivasi. Silakan daftar terlebih dahulu.',
        code: 'ACCOUNT_PENDING',
      };
    }

    if (user.status === 'INACTIVE') {
      throw {
        statusCode: 403,
        message: 'Akun Anda telah dinonaktifkan. Silakan hubungi admin HIMSIKA.',
        code: 'ACCOUNT_INACTIVE',
      };
    }

    if (!user.password) {
      throw {
        statusCode: 401,
        message: 'Akun ini terdaftar via Google. Silakan masuk dengan tombol Google.',
        code: 'PROVIDER_MISMATCH',
      };
    }

    const isPasswordValid = await bcrypt.compare(data.password, user.password);
    if (!isPasswordValid) {
      throw { statusCode: 401, message: 'Email atau password salah' };
    }

    const token = signAuthToken({ id: user.id, email: user.email, role: user.role });
    const { password: _password, ...userWithoutPassword } = user;
    return { user: userWithoutPassword, token };
  },

  /** Admin-only: buat shell akun PENDING. */
  async register(data: RegisterInput) {
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw { statusCode: 409, message: 'Email sudah terdaftar' };

    return prisma.user.create({
      data: {
        email: data.email,
        name: data.name ?? null,
        role: data.role,
        status: 'PENDING',
        mentorStatus: data.role === 'MENTOR' ? 'APPROVED' : undefined,
      },
      select: { id: true, email: true, name: true, role: true, status: true, createdAt: true },
    });
  },

  /**
   * Publik: aktifkan akun PENDING (mengisi nama + password). Bila akun belum
   * ada DAN email-nya mahasiswa SI yang lolos validasi kampus, akun STUDENT
   * dibuat otomatis (self-register). Email non-student tetap diarahkan ke jalur
   * admin, sehingga Kelola Akun manual tidak terganggu.
   */
  async activate(data: ActivateInput) {
    const email = data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    // ── Self-register otomatis untuk mahasiswa SI (akun belum ada) ──
    if (!user) {
      const validation = await validateSiStudent(email);
      rejectIneligible(validation);

      const hashedPassword = await bcrypt.hash(data.password, 10);
      const created = await prisma.user.create({
        data: {
          email,
          name: data.name,
          password: hashedPassword,
          role: 'STUDENT',
          status: 'ACTIVE',
          provider: 'LOCAL',
        },
        select: USER_PROFILE_SELECT,
      });
      const token = signAuthToken({
        id: created.id,
        email: created.email,
        role: created.role,
      });
      return { user: created, token };
    }
    if (user.status === 'ACTIVE') {
      throw { statusCode: 409, message: 'Akun sudah aktif. Silakan login.' };
    }
    if (user.status === 'INACTIVE') {
      throw {
        statusCode: 403,
        message: 'Akun Anda telah dinonaktifkan. Silakan hubungi admin HIMSIKA.',
      };
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const updatedUser = await prisma.user.update({
      where: { email },
      data: {
        name: data.name,
        password: hashedPassword,
        status: 'ACTIVE',
        provider: 'LOCAL',
      },
      select: USER_PROFILE_SELECT,
    });

    const token = signAuthToken({
      id: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
    });
    return { user: updatedUser, token };
  },

  async requestOtp(userId: string, type: 'PASSWORD_CHANGE') {
    const { otpService } = await import('../otp/otp.service.js');
    return otpService.sendOtp(userId, type);
  },

  /**
   * Publik: minta kode OTP untuk reset password (lupa password). Untuk mencegah
   * enumerasi akun, respons selalu generik tanpa membocorkan apakah email
   * terdaftar. OTP hanya benar-benar dikirim bila akun ada dan berstatus ACTIVE.
   */
  async forgotPassword(email: string) {
    const normalized = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalized } });
    const genericMessage =
      'Jika email terdaftar, kami telah mengirim kode OTP untuk reset password.';

    if (!user || user.status !== 'ACTIVE') return { message: genericMessage };

    const { otpService } = await import('../otp/otp.service.js');
    await otpService.sendOtp(user.id, 'PASSWORD_RESET');
    return { message: genericMessage };
  },

  /**
   * Publik: verifikasi kode OTP reset tanpa mengonsumsinya, agar frontend bisa
   * menampilkan langkah pembuatan password baru hanya setelah OTP benar.
   */
  async verifyResetOtp(email: string, otpCode: string) {
    const normalized = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalized } });
    if (!user) throw { statusCode: 400, message: 'Kode OTP tidak valid atau sudah kedaluwarsa' };

    const otp = await prisma.otpCode.findFirst({
      where: {
        userId: user.id,
        code: otpCode,
        type: 'PASSWORD_RESET',
        used: false,
        expiresAt: { gte: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp) throw { statusCode: 400, message: 'Kode OTP tidak valid atau sudah kedaluwarsa' };
    return { valid: true };
  },

  /**
   * Publik: tetapkan password baru memakai OTP reset. OTP dikonsumsi di sini.
   * Untuk akun Google tanpa password lokal, alur ini sekaligus memberi mereka
   * kredensial lokal (provider tetap, user dapat login dua cara).
   */
  async resetPassword(email: string, otpCode: string, newPassword: string) {
    const normalized = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalized } });
    if (!user) throw { statusCode: 400, message: 'Kode OTP tidak valid atau sudah kedaluwarsa' };
    if (user.status !== 'ACTIVE') {
      throw { statusCode: 403, message: 'Akun tidak aktif. Silakan hubungi admin HIMSIKA.' };
    }

    const otp = await prisma.otpCode.findFirst({
      where: {
        userId: user.id,
        code: otpCode,
        type: 'PASSWORD_RESET',
        used: false,
        expiresAt: { gte: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp) throw { statusCode: 400, message: 'Kode OTP tidak valid atau sudah kedaluwarsa' };

    await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id: user.id }, data: { password: hashedPassword } });

    return { message: 'Password berhasil diperbarui. Silakan login dengan password baru Anda.' };
  },

  async changePassword(userId: string, oldPassword: string, newPassword: string, otpCode: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw { statusCode: 404, message: 'User tidak ditemukan' };
    if (!user.password) {
      throw {
        statusCode: 400,
        message: 'Akun ini belum punya password lokal. Set password lewat menu Settings.',
      };
    }

    const isOldValid = await bcrypt.compare(oldPassword, user.password);
    if (!isOldValid) throw { statusCode: 401, message: 'Password lama salah' };

    const otp = await prisma.otpCode.findFirst({
      where: {
        userId,
        code: otpCode,
        type: 'PASSWORD_CHANGE',
        used: false,
        expiresAt: { gte: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp) throw { statusCode: 400, message: 'Kode OTP tidak valid atau sudah kedaluwarsa' };

    await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id: userId }, data: { password: hashedPassword } });

    return { message: 'Password berhasil diubah' };
  },

  /**
   * Set password awal untuk akun yang dibuat via Google register.
   * Bedanya dari changePassword: tidak butuh oldPassword karena belum
   * pernah ada password lokal. Endpoint ini ditolak kalau:
   *  - akun bukan provider GOOGLE, atau
   *  - akun sudah punya password (gunakan change-password untuk update).
   */
  async setPassword(userId: string, newPassword: string, otpCode: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw { statusCode: 404, message: 'User tidak ditemukan' };

    if (user.provider !== 'GOOGLE') {
      throw {
        statusCode: 403,
        message: 'Endpoint ini hanya untuk akun Google. Gunakan menu ubah password.',
        code: 'NOT_GOOGLE_ACCOUNT',
      };
    }
    if (user.password) {
      throw {
        statusCode: 409,
        message: 'Password sudah pernah diatur. Gunakan menu ubah password untuk mengubahnya.',
        code: 'PASSWORD_ALREADY_SET',
      };
    }

    const otp = await prisma.otpCode.findFirst({
      where: {
        userId,
        code: otpCode,
        type: 'PASSWORD_CHANGE',
        used: false,
        expiresAt: { gte: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp) throw { statusCode: 400, message: 'Kode OTP tidak valid atau sudah kedaluwarsa' };

    await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id: userId }, data: { password: hashedPassword } });

    return { message: 'Password berhasil diatur' };
  },

  async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { ...USER_PROFILE_SELECT, password: true },
    });
    if (!user) throw { statusCode: 404, message: 'User tidak ditemukan' };
    // Jangan bocorkan hash; cukup beri tahu apakah akun punya password lokal
    // agar UI dapat membedakan alur "ubah password" vs "tetapkan password".
    const { password, ...profile } = user;
    return { ...profile, hasPassword: !!password };
  },

  /**
   * Login via Google: hanya untuk akun yang sudah ACTIVE.
   * Jika email belum terdaftar atau belum aktif, frontend diarahkan ke flow register Google.
   */
  async googleLogin(data: GoogleAuthInput) {
    const payload = await verifyGoogleIdToken(data.idToken);
    if (!payload.emailVerified) {
      throw { statusCode: 401, message: 'Akun Google Anda belum memverifikasi email' };
    }

    const user = await prisma.user.findUnique({ where: { email: payload.email } });
    if (!user) {
      throw {
        statusCode: 404,
        message: 'Akun Google ini belum terdaftar. Silakan daftar terlebih dahulu.',
        code: 'GOOGLE_NEEDS_REGISTER',
      };
    }
    if (user.status === 'PENDING') {
      throw {
        statusCode: 403,
        message: 'Akun belum diaktivasi. Silakan selesaikan registrasi.',
        code: 'ACCOUNT_PENDING',
      };
    }
    if (user.status === 'INACTIVE') {
      throw {
        statusCode: 403,
        message: 'Akun Anda telah dinonaktifkan. Silakan hubungi admin HIMSIKA.',
        code: 'ACCOUNT_INACTIVE',
      };
    }

    // Update profil kalau provider sebelumnya LOCAL — sinkronkan ke GOOGLE
    // tanpa menghapus password lokal (user tetap bisa pakai keduanya).
    const patch: { provider?: 'GOOGLE'; avatarUrl?: string } = {};
    if (user.provider !== 'GOOGLE') patch.provider = 'GOOGLE';
    if (!user.avatarUrl && payload.picture) patch.avatarUrl = payload.picture;

    const updated =
      Object.keys(patch).length > 0
        ? await prisma.user.update({
            where: { id: user.id },
            data: patch,
            select: USER_PROFILE_SELECT,
          })
        : await prisma.user.findUniqueOrThrow({
            where: { id: user.id },
            select: USER_PROFILE_SELECT,
          });

    const token = signAuthToken({ id: updated.id, email: updated.email, role: updated.role });
    return { user: updated, token };
  },

  /**
   * Register via Google: buat akun baru langsung ACTIVE sebagai STUDENT.
   * Frontend dipandu untuk redirect ke /dashboard/settings supaya user
   * dapat melengkapi password lokal sesudahnya.
   */
  async googleRegister(data: GoogleAuthInput) {
    const payload = await verifyGoogleIdToken(data.idToken);
    if (!payload.emailVerified) {
      throw { statusCode: 401, message: 'Akun Google Anda belum memverifikasi email' };
    }

    const email = payload.email.toLowerCase();

    // Kebijakan domain: registrasi mandiri (termasuk Google) hanya untuk email
    // mahasiswa. Akun Google lain (mis. Gmail pribadi) diarahkan ke jalur admin.
    if (!isStudentEmail(email)) {
      throw {
        statusCode: 403,
        message:
          'Registrasi mandiri hanya untuk email mahasiswa (@student.unsika.ac.id). Untuk akun Google lain, silakan hubungi admin HIMSIKA.',
        code: 'GOOGLE_NEEDS_ADMIN',
      };
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (existing.status === 'INACTIVE') {
        throw {
          statusCode: 403,
          message: 'Akun Anda telah dinonaktifkan. Silakan hubungi admin HIMSIKA.',
        };
      }
      throw {
        statusCode: 409,
        message: 'Email sudah terdaftar. Silakan login dengan akun Google Anda.',
        code: 'ACCOUNT_EXISTS',
      };
    }

    // Validasi UNSIKA (gerbang lokal sudah lolos di atas → lanjut ke API).
    const validation = await validateSiStudent(email);
    rejectIneligible(validation);

    const user = await prisma.user.create({
      data: {
        email,
        name: payload.name ?? email.split('@')[0],
        role: 'STUDENT',
        status: 'ACTIVE',
        provider: 'GOOGLE',
        avatarUrl: payload.picture ?? null,
      },
      select: USER_PROFILE_SELECT,
    });

    const token = signAuthToken({ id: user.id, email: user.email, role: user.role });
    return {
      user,
      token,
      needsPasswordSetup: true,
      redirectTo: '/dashboard/settings',
    };
  },
};
