import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../config/index.js';

// Layanan mailer reusable dengan dua transport:
//   - 'smtp'  → Nodemailer/Gmail (dev lokal, atau hosting yang mengizinkan SMTP).
//   - 'brevo' → HTTP API Brevo (Railway free memblokir port SMTP, API lewat 443).
// Pilihan transport diatur lewat config.mail.provider.
//
// Pengiriman notifikasi dilakukan best-effort dan di background (lihat
// `trySendTemplated`): action user tidak menunggu email, dan kegagalan/timeout/
// limit provider tidak pernah memblokir flow aplikasi.

const SEND_TIMEOUT_MS = 10_000;

interface BaseSendOptions {
  to: string | string[];
  subject: string;
  /** Override default From. Format bebas: "Nama <email>" atau "email". */
  from?: string;
  /** Header Reply-To opsional. */
  replyTo?: string;
  /** Body HTML lengkap. Jika diisi, `text` jadi fallback plain-text otomatis. */
  html?: string;
  /** Body plain-text. Boleh dipakai sendiri tanpa HTML. */
  text?: string;
}

interface TemplatedSendOptions extends BaseSendOptions {
  /** Konten utama (paragraf, daftar) — akan dibungkus shell template. */
  body: string;
  /** Heading di atas body. Default: nilai `subject`. */
  heading?: string;
  /** Salam pembuka, mis. "Halo, Vian!". Opsional. */
  greeting?: string;
  /** Kalimat penutup. Default: tanda tangan tim LMS HIMSIKA. */
  closing?: string;
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Pecah "Nama <email>" menjadi { name, email }. */
function parseAddress(input: string): { name?: string; email: string } {
  const match = input.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1] || undefined, email: match[2].trim() };
  return { email: input.trim() };
}

// ── Transport: SMTP (Nodemailer) ──
let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.port === 465,
    auth: { user: config.mail.user, pass: config.mail.pass },
    // Timeout supaya koneksi yang menggantung gagal cepat, bukan menumpuk.
    connectionTimeout: SEND_TIMEOUT_MS,
    greetingTimeout: SEND_TIMEOUT_MS,
    socketTimeout: SEND_TIMEOUT_MS,
  });
  return transporter;
}

async function sendViaSmtp(opts: BaseSendOptions, html?: string, text?: string) {
  await getTransporter().sendMail({
    from: opts.from ?? config.mail.from,
    to: Array.isArray(opts.to) ? opts.to.join(', ') : opts.to,
    replyTo: opts.replyTo,
    subject: opts.subject,
    html,
    text,
  });
}

// ── Transport: Brevo (HTTP API) ──
async function sendViaBrevo(opts: BaseSendOptions, html?: string, text?: string) {
  if (!config.mail.brevoApiKey) {
    throw new Error('BREVO_API_KEY belum diset');
  }
  const recipients = (Array.isArray(opts.to) ? opts.to : [opts.to]).map((email) => ({ email }));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': config.mail.brevoApiKey,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: parseAddress(opts.from ?? config.mail.from),
        to: recipients,
        replyTo: opts.replyTo ? { email: opts.replyTo } : undefined,
        subject: opts.subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Brevo API ${res.status}: ${await res.text()}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Kirim email mentah lewat transport aktif. From default mengikuti `config.mail.from`. */
export async function sendMail(opts: BaseSendOptions) {
  const html = opts.html;
  const text = opts.text ?? (html ? htmlToPlainText(html) : undefined);
  if (config.mail.provider === 'brevo') {
    await sendViaBrevo(opts, html, text);
  } else {
    await sendViaSmtp(opts, html, text);
  }
}

/**
 * Bungkus konten dalam template HTML standar HIMSIKA.
 * Pakai ini saat ingin tampilan email konsisten antar flow.
 */
export function renderTemplate(opts: {
  heading: string;
  body: string;
  greeting?: string;
  closing?: string;
}) {
  const greeting = opts.greeting ? `<p style="margin:0 0 16px;">${opts.greeting}</p>` : '';
  const closing =
    opts.closing ??
    'Salam,<br/>LMS HIMSIKA<br/><span style="color:#94a3b8;font-size:12px;">Himpunan Mahasiswa Sistem Informasi Universitas Singaperbangsa Karawang</span>';

  return `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:32px;">
      <h2 style="margin:0 0 16px;color:#1e3a5f;font-size:20px;">${opts.heading}</h2>
      ${greeting}
      <div style="font-size:14px;line-height:1.6;color:#111827;">${opts.body}</div>
      <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />
      <p style="margin:0;font-size:13px;color:#6b7280;">${closing}</p>
    </div>
  </body>
</html>`;
}

/** Kirim email lewat template standar — body diisi konten utama saja. */
export async function sendTemplated(opts: TemplatedSendOptions) {
  const html = renderTemplate({
    heading: opts.heading ?? opts.subject,
    body: opts.body,
    greeting: opts.greeting,
    closing: opts.closing,
  });
  return sendMail({
    to: opts.to,
    subject: opts.subject,
    from: opts.from,
    replyTo: opts.replyTo,
    html,
  });
}

/**
 * Kirim email notifikasi di BACKGROUND (fire-and-forget): fungsi langsung
 * resolve tanpa menunggu pengiriman selesai, sehingga action user tidak
 * pernah ikut menunggu email. Kegagalan SMTP/HTTP cukup di-log, tidak
 * melempar exception ke pemanggil. Cocok untuk seluruh flow notifikasi
 * (OTP, approve mentor, sertifikat, kontak, dll.).
 */
export async function trySendTemplated(opts: TemplatedSendOptions): Promise<void> {
  void sendTemplated(opts).catch((error) => {
    console.error('[mailer] gagal kirim email:', error);
  });
}
