import { Request, Response, NextFunction } from 'express';
import { userService } from './user.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const userController = {
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const users = await userService.getAll({
        role: req.query.role as string | undefined,
        status: req.query.status as string | undefined,
      });
      sendSuccess({ res, message: 'Daftar user', data: users });
    } catch (e) {
      next(e);
    }
  },

  async getSuperAdmins(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await userService.getSuperAdmins();
      sendSuccess({ res, message: 'Daftar Super Admin', data });
    } catch (e) {
      next(e);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await userService.getById(String(req.params.id));
      sendSuccess({ res, message: 'Detail user', data: user });
    } catch (e) {
      next(e);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await userService.update(
        String(req.params.id),
        req.body,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Profil berhasil diperbarui', data: user });
    } catch (e) {
      next(e);
    }
  },

  async createAccount(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await userService.createAccount(req.body, req.user!.role);
      sendSuccess({ res, statusCode: 201, message: 'Akun berhasil dibuat', data: result });
    } catch (e) {
      next(e);
    }
  },

  async changeRole(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await userService.changeRole(
        String(req.params.id),
        req.body,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Role berhasil diubah', data: result });
    } catch (e) {
      next(e);
    }
  },

  async activate(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await userService.activate(String(req.params.id), req.user!.role);
      sendSuccess({ res, message: 'Akun berhasil diaktifkan', data: result });
    } catch (e) {
      next(e);
    }
  },

  async deactivate(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await userService.deactivate(String(req.params.id), req.user!.role);
      sendSuccess({ res, message: 'Akun berhasil dinonaktifkan', data: result });
    } catch (e) {
      next(e);
    }
  },

  async deleteAccount(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await userService.deleteAccount(String(req.params.id), req.user!.role);
      sendSuccess({ res, message: 'Akun berhasil dihapus', data: result });
    } catch (e) {
      next(e);
    }
  },

  async bulkCreate(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await userService.bulkCreateStudents(req.body);
      sendSuccess({ res, statusCode: 201, message: 'Bulk create selesai', data });
    } catch (e) {
      next(e);
    }
  },

  async getAllMentorApplications(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await userService.getAllMentorApplications(
        req.query.status as string | undefined,
      );
      sendSuccess({ res, message: 'Daftar pengajuan mentor', data });
    } catch (e) {
      next(e);
    }
  },

  async getPendingMentors(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await userService.getPendingMentors();
      sendSuccess({ res, message: 'Daftar mentor pending', data });
    } catch (e) {
      next(e);
    }
  },

  async getPendingMentorCount(_req: Request, res: Response, next: NextFunction) {
    try {
      const count = await userService.getPendingMentorCount();
      sendSuccess({ res, message: 'Jumlah mentor pending', data: { count } });
    } catch (e) {
      next(e);
    }
  },

  async updateMentorStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await userService.updateMentorStatus(String(req.params.id), req.body);
      sendSuccess({ res, message: 'Status pengajuan mentor diperbarui', data });
    } catch (e) {
      next(e);
    }
  },

  async requestMentor(req: Request, res: Response, next: NextFunction) {
    try {
      const cvUrl = req.file ? `/uploads/cv/${req.file.filename}` : undefined;
      const data = await userService.requestMentor(req.user!.id, { ...req.body, cvUrl });
      sendSuccess({ res, message: 'Pengajuan mentor berhasil dikirim', data });
    } catch (e) {
      next(e);
    }
  },

  async getMyMentorApplications(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await userService.getMyMentorApplications(req.user!.id);
      sendSuccess({ res, message: 'Riwayat pengajuan mentor', data });
    } catch (e) {
      next(e);
    }
  },

  async updateAvatar(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.file) throw { statusCode: 400, message: 'File foto tidak ditemukan' };
      const avatarUrl = `/uploads/avatar/${req.file.filename}`;
      const data = await userService.updateAvatar(req.user!.id, avatarUrl);
      sendSuccess({ res, message: 'Foto profil berhasil diperbarui', data });
    } catch (e) {
      next(e);
    }
  },
};
