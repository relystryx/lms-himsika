'use client';

import { useState, type FormEvent } from 'react';
import {
  HiOutlineChatBubbleBottomCenterText,
  HiOutlineCheckCircle,
  HiOutlineDocumentText,
  HiOutlineEnvelope,
  HiOutlineExclamationCircle,
  HiOutlineGlobeAlt,
  HiOutlineMapPin,
  HiOutlineUser,
} from 'react-icons/hi2';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { ApiResponse } from '@/types';

const CONTACT_INFO = [
  {
    icon: <HiOutlineEnvelope className="w-5 h-5" aria-hidden />,
    label: 'Email',
    value: 'himsika@cs.unsika.ac.id',
    href: 'mailto:himsika@cs.unsika.ac.id',
  },
  {
    icon: <HiOutlineMapPin className="w-5 h-5" aria-hidden />,
    label: 'Kampus',
    value: 'Universitas Singaperbangsa Karawang',
    href: null,
  },
  {
    icon: <HiOutlineGlobeAlt className="w-5 h-5" aria-hidden />,
    label: 'Website',
    value: 'himsika.unsika.ac.id',
    href: 'https://himsika.unsika.ac.id',
  },
];

interface FormState {
  name: string;
  email: string;
  subject: string;
  message: string;
}

type FieldErrors = Partial<Record<keyof FormState, string>>;

const INITIAL_FORM: FormState = { name: '', email: '', subject: '', message: '' };

/** Parse error per-field dari backend (mengikuti envelope `errors: [{field, message}]`). */
function parseFieldErrors(errors: unknown): FieldErrors {
  if (!Array.isArray(errors)) return {};
  const map: FieldErrors = {};
  for (const item of errors) {
    if (item && typeof item === 'object') {
      const { field, message } = item as Record<string, unknown>;
      if (typeof field === 'string' && typeof message === 'string') {
        (map as Record<string, string>)[field] = message;
      }
    }
  }
  return map;
}

const inputBase =
  'w-full pl-10 pr-4 py-2.5 rounded-xl border bg-[var(--bg-input)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 transition-all duration-150';
const inputNormalCls = cn(
  inputBase,
  'border-[var(--border-default)] focus:border-[var(--border-focus)] focus:ring-[var(--primary)]/10',
);
const inputErrorCls = cn(
  inputBase,
  'border-red-400 focus:border-red-500 focus:ring-red-500/10',
);

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
      <HiOutlineExclamationCircle className="w-3.5 h-3.5 shrink-0" />
      {message}
    </p>
  );
}

export default function ContactForm() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setError(null);
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleReset = () => {
    setSent(false);
    setError(null);
    setFieldErrors({});
    setForm(INITIAL_FORM);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setFieldErrors({});

    try {
      const res = await apiClient<ApiResponse>('/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      if (!res.success) {
        const parsed = parseFieldErrors(res.errors);
        if (Object.keys(parsed).length > 0) {
          setFieldErrors(parsed);
          setError(res.message || 'Periksa kembali isian form di bawah.');
        } else {
          setError(res.message || 'Pesan gagal terkirim. Coba lagi beberapa saat.');
        }
        return;
      }
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat menghubungi server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-5 gap-10 items-start">
      {/* Info samping */}
      <div className="lg:col-span-2 space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-2">Hubungi kami</h2>
          <p className="text-[var(--text-secondary)] text-sm leading-relaxed">
            Punya pertanyaan, masukan, atau ingin kerja sama dengan HIMSIKA? Kirim pesan, dan kami
            akan segera membalas.
          </p>
        </div>

        <div className="space-y-4">
          {CONTACT_INFO.map((c) => (
            <div key={c.label} className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-[var(--primary-light)] text-[var(--primary)] flex items-center justify-center shrink-0">
                {c.icon}
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-0.5">
                  {c.label}
                </p>
                {c.href ? (
                  <a
                    href={c.href}
                    target={c.href.startsWith('http') ? '_blank' : undefined}
                    rel={c.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="text-sm font-medium text-[var(--primary)] hover:underline"
                  >
                    {c.value}
                  </a>
                ) : (
                  <p className="text-sm font-medium text-[var(--text-primary)]">{c.value}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Form */}
      <div className="lg:col-span-3">
        <div className="bg-white rounded-2xl border border-[var(--border-subtle)] shadow-[var(--shadow-md)] p-6 sm:p-8">
          {sent ? (
            <div className="flex flex-col items-center justify-center py-12 text-center space-y-4 animate-scale-in">
              <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center">
                <HiOutlineCheckCircle className="w-8 h-8 text-emerald-500" />
              </div>
              <h3 className="text-xl font-bold text-[var(--text-primary)]">Pesan terkirim</h3>
              <p className="text-sm text-[var(--text-secondary)] max-w-xs leading-relaxed">
                Terima kasih telah menghubungi HIMSIKA. Kami akan membaca pesanmu dan membalas via
                email.
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="mt-2 text-sm font-semibold text-[var(--primary)] hover:underline"
              >
                Kirim pesan lain
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3"
                >
                  <HiOutlineExclamationCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}

              <FormField
                label="Nama lengkap / instansi"
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                placeholder="Nama kamu atau nama instansi"
                icon={<HiOutlineUser className="w-4 h-4" />}
                error={fieldErrors.name}
              />

              <FormField
                label="Email aktif"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                required
                placeholder="alamat-email@contoh.com"
                icon={<HiOutlineEnvelope className="w-4 h-4" />}
                error={fieldErrors.email}
              />

              <FormField
                label="Subjek"
                name="subject"
                value={form.subject}
                onChange={handleChange}
                required
                placeholder="Contoh: pertanyaan tentang course"
                icon={<HiOutlineDocumentText className="w-4 h-4" />}
                error={fieldErrors.subject}
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="contact-message-input"
                  className="block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Pesan <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <HiOutlineChatBubbleBottomCenterText className="absolute left-3.5 top-3.5 w-4 h-4 text-[var(--text-muted)]" />
                  <textarea
                    id="contact-message-input"
                    name="message"
                    required
                    rows={5}
                    placeholder="Tulis pesan kamu di sini…"
                    value={form.message}
                    onChange={handleChange}
                    aria-invalid={!!fieldErrors.message}
                    className={cn(
                      fieldErrors.message ? inputErrorCls : inputNormalCls,
                      'resize-none',
                    )}
                  />
                </div>
                <FieldError message={fieldErrors.message} />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold btn-brand disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Mengirim…
                  </>
                ) : (
                  <>
                    <HiOutlineEnvelope className="w-4 h-4" />
                    Kirim pesan
                  </>
                )}
              </button>

              <p className="text-xs text-[var(--text-muted)] text-center">
                Pesan akan diteruskan ke pengurus HIMSIKA via email.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────── Helper field ─────────── */

interface FormFieldProps {
  label: string;
  name: keyof FormState;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  icon: React.ReactNode;
  error?: string;
}

function FormField({
  label,
  name,
  value,
  onChange,
  type = 'text',
  required,
  placeholder,
  icon,
  error,
}: FormFieldProps) {
  const id = `contact-${name}-input`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--text-primary)]">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
          {icon}
        </span>
        <input
          id={id}
          name={name}
          type={type}
          required={required}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          aria-invalid={!!error}
          className={error ? inputErrorCls : inputNormalCls}
        />
      </div>
      <FieldError message={error} />
    </div>
  );
}
