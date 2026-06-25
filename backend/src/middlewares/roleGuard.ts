import { Request, Response, NextFunction } from 'express';

const ROOT_ADMIN_ROLE = 'ROOT_ADMIN';

/** Izinkan role-role tertentu. ROOT_ADMIN selalu lolos. */
export const authorize = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Tidak terautentikasi' });
      return;
    }
    if (req.user.role === ROOT_ADMIN_ROLE) {
      next();
      return;
    }
    if (!roles.includes(req.user.role)) {
      res
        .status(403)
        .json({ success: false, message: 'Anda tidak memiliki akses untuk resource ini' });
      return;
    }
    next();
  };
};

/** Shortcut: ROOT_ADMIN dan ADMIN. */
export const authorizeAdmin = () => authorize(ROOT_ADMIN_ROLE, 'ADMIN');
