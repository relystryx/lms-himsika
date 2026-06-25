'use client';

import { GoogleOAuthProvider } from '@react-oauth/google';
import type { ReactNode } from 'react';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/**
 * Wrapper provider untuk Google Identity Services.
 * Jika NEXT_PUBLIC_GOOGLE_CLIENT_ID tidak di-set (mis. saat dev tanpa OAuth),
 * komponen tetap render anak tanpa provider — tombol Google akan
 * disabled secara otomatis lewat `isGoogleAuthEnabled`.
 */
export function GoogleAuthProvider({ children }: { children: ReactNode }) {
  if (!GOOGLE_CLIENT_ID) return <>{children}</>;
  return <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{children}</GoogleOAuthProvider>;
}

export function isGoogleAuthEnabled(): boolean {
  return !!GOOGLE_CLIENT_ID;
}
