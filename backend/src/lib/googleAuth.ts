import { OAuth2Client } from 'google-auth-library';
import { config } from '../config/index.js';

// Verifikasi Google ID token dari frontend. Wajib set GOOGLE_CLIENT_ID di env.

const oauthClient = new OAuth2Client(config.google.clientId);

export interface GooglePayload {
  email: string;
  name?: string;
  picture?: string;
  emailVerified: boolean;
  sub: string;
}

export async function verifyGoogleIdToken(idToken: string): Promise<GooglePayload> {
  if (!config.google.clientId) {
    throw { statusCode: 500, message: 'Google OAuth belum dikonfigurasi di server' };
  }

  let ticket;
  try {
    ticket = await oauthClient.verifyIdToken({
      idToken,
      audience: config.google.clientId,
    });
  } catch {
    throw { statusCode: 401, message: 'Token Google tidak valid' };
  }

  const payload = ticket.getPayload();
  if (!payload?.email) {
    throw { statusCode: 401, message: 'Token Google tidak memiliki email' };
  }

  return {
    email: payload.email,
    name: payload.name,
    picture: payload.picture,
    emailVerified: payload.email_verified ?? false,
    sub: payload.sub,
  };
}
