import { clsx, type ClassValue } from 'clsx';

/** Gabungkan class kondisional (alias clsx untuk konvensi shadcn-like). */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/** Origin backend (NEXT_PUBLIC_API_URL tanpa suffix /api) — untuk link file upload. */
export const BACKEND_ORIGIN =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/?$/, '') ?? 'http://localhost:5000';

/**
 * Resolusi URL aset upload (avatar, thumbnail course, file submission).
 * - Jika path absolut (http/https), kembalikan apa adanya.
 * - Jika path relatif (mulai dari /uploads/...), prefix dengan origin backend.
 * - Jika kosong/null, kembalikan null supaya pemanggil bisa pakai placeholder.
 */
export function getImageUrl(path?: string | null): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${BACKEND_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Format relative time singkat (mis. "Baru saja", "5m lalu", "3j lalu", "2h lalu"). */
export function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins}m lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}j lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}h lalu`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}b lalu`;
  return `${Math.floor(months / 12)}t lalu`;
}

/** Format tanggal panjang Indonesia (mis. "23 Mei 2026"). */
export function formatDateID(
  date: string | Date,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('id-ID', options);
}
