import prisma from '../../lib/prisma.js';
import { config } from '../../config/index.js';
import { trySendTemplated } from '../../lib/mailer.js';
import type { ContactInput } from './contact.validator.js';

export const contactService = {
  async send(data: ContactInput) {
    // Simpan dulu ke database — agar pesan tidak hilang meski email gagal.
    await prisma.contactMessage.create({
      data: {
        name: data.name,
        email: data.email,
        subject: data.subject,
        message: data.message,
      },
    });

    // Best-effort: pesan sudah tersimpan di DB, jadi kegagalan SMTP tidak boleh
    // menggagalkan permintaan pengunjung (T2-7).
    const receivedAt = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    await trySendTemplated({
      to: config.mail.contactTo,
      replyTo: data.email,
      subject: `[Kontak] ${data.subject}`,
      heading: 'Pesan baru dari halaman kontak',
      body: `
        <p style="color:#6b7280;margin:0 0 12px;">Diterima ${receivedAt} WIB</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
          <tr>
            <td style="padding:6px 0;color:#6b7280;width:120px;">Nama</td>
            <td style="padding:6px 0;color:#111827;font-weight:600;">${data.name}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#6b7280;">Email</td>
            <td style="padding:6px 0;"><a href="mailto:${data.email}" style="color:#2563eb;">${data.email}</a></td>
          </tr>
          ${data.company ? `<tr><td style="padding:6px 0;color:#6b7280;">Instansi</td><td style="padding:6px 0;color:#111827;">${data.company}</td></tr>` : ''}
          <tr>
            <td style="padding:6px 0;color:#6b7280;">Subjek</td>
            <td style="padding:6px 0;color:#111827;">${data.subject}</td>
          </tr>
        </table>
        <div style="background:#f9fafb;border-radius:8px;padding:16px;color:#111827;font-size:14px;white-space:pre-wrap;">${data.message}</div>
      `,
    });
  },
};
