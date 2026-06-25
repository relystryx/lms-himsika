import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';

interface JwtPayload {
  id: string;
  email: string;
  role: string;
}

export function signAuthToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn as jwt.SignOptions['expiresIn'],
  });
}
