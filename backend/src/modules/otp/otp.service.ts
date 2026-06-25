import crypto from 'crypto';
import prisma from '../../lib/prisma.js';
import { trySendTemplated } from '../../lib/mailer.js';

const OTP_TTL_MS = 5 * 60 * 1000;

export const otpService = {
  async sendOtp(userId: string, type: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw { statusCode: 404, message: 'User tidak ditemukan' };

    // Invalidasi OTP lama dengan tipe yang sama supaya hanya kode terbaru yang valid.
    await prisma.otpCode.updateMany({
      where: { userId, type, used: false },
      data: { used: true },
    });

    const code = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);
    await prisma.otpCode.create({ data: { userId, code, type, expiresAt } });

    await trySendTemplated({
      to: user.email,
      subject: 'Kode OTP LMS HIMSIKA',
      heading: 'Kode OTP Anda',
      greeting: `Halo ${user.name ?? ''},`.trim(),
      body: `
        <p>Berikut kode OTP Anda. Berlaku selama 5 menit.</p>
        <div style="background:#f1f5f9;padding:20px;text-align:center;border-radius:8px;margin:16px 0;">
          <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#1e293b;">${code}</span>
        </div>
        <p style="color:#64748b;font-size:13px;">Jangan bagikan kode ini ke siapa pun. Jika Anda tidak meminta kode ini, abaikan email ini.</p>
      `,
    });

    return { message: 'Kode OTP berhasil dikirim ke email Anda' };
  },

  async verifyOtp(userId: string, code: string, type: string) {
    const otp = await prisma.otpCode.findFirst({
      where: { userId, code, type, used: false, expiresAt: { gte: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp) throw { statusCode: 400, message: 'Kode OTP tidak valid atau sudah kedaluwarsa' };
    return { valid: true };
  },
};
