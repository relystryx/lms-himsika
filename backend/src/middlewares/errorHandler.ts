import { Request, Response, NextFunction } from 'express';

interface AppError {
  statusCode?: number;
  message?: string;
  code?: string;
  name?: string;
}

export const errorHandler = (err: AppError, _req: Request, res: Response, _next: NextFunction) => {
  // Error Multer (mis. LIMIT_FILE_SIZE) dilempar tanpa statusCode. Itu kesalahan
  // input klien (berkas terlalu besar / tipe tidak diizinkan), jadi petakan ke 400.
  const statusCode = err.statusCode ?? (err.name === 'MulterError' ? 400 : 500);
  const message = err.message ?? 'Terjadi kesalahan di server';

  if (statusCode >= 500) {
    console.error('[errorHandler]', err);
  }

  res.status(statusCode).json({ success: false, message, code: err.code });
};
