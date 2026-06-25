import { Request, Response, NextFunction } from 'express';
import { contactService } from './contact.service.js';
import { sendError, sendSuccess } from '../../utils/apiResponse.js';

export const contactController = {
  async send(req: Request, res: Response, next: NextFunction) {
    try {
      await contactService.send(req.body);
      sendSuccess({
        res,
        statusCode: 201,
        message: 'Pesan berhasil dikirim. Terima kasih telah menghubungi kami.',
      });
    } catch (error) {
      // Pesan sudah masuk DB; kalau SMTP gagal, beri tahu user dengan jujur.
      if (error instanceof Error && /EAUTH|ECONN|getaddrinfo/i.test(error.message)) {
        sendError({
          res,
          statusCode: 502,
          message:
            'Pesan tersimpan tetapi notifikasi email belum terkirim. Tim kami akan tetap menindaklanjuti.',
        });
        return;
      }
      next(error);
    }
  },
};
