import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/lib/auth';
import { GoogleAuthProvider } from '@/lib/googleAuth';
import './globals.css';

// Font UI: Plus Jakarta Sans — modern, readable untuk konten edukasi.
// Font mono: JetBrains Mono — dipakai untuk blok kode lesson.
const fontSans = Plus_Jakarta_Sans({
  variable: '--font-sans',
  subsets: ['latin'],
  display: 'swap',
});

const fontMono = JetBrains_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#1e3a8a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: {
    default: 'LMS HIMSIKA',
    template: '%s · LMS HIMSIKA',
  },
  description:
    'Platform pembelajaran HIMSIKA untuk Study Club, mentoring, dan berbagi materi mahasiswa Sistem Informasi UNSIKA.',
  icons: { icon: '/favicon.ico' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${fontSans.variable} ${fontMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[var(--bg-base)] text-[var(--text-primary)]">
        <GoogleAuthProvider>
          <AuthProvider>
            {children}
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 3000,
                style: {
                  background: '#FFFFFF',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '14px',
                  boxShadow: 'var(--shadow-md)',
                },
                success: { iconTheme: { primary: 'var(--status-success)', secondary: 'white' } },
                error: { iconTheme: { primary: 'var(--status-error)', secondary: 'white' } },
              }}
            />
          </AuthProvider>
        </GoogleAuthProvider>
      </body>
    </html>
  );
}
