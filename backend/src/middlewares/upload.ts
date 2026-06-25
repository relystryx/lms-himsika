import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const baseUploadDir = path.resolve(__dirname, '../../uploads');

// Sub-folder berdasar fieldname multer.
const uploadDirByField: Record<string, string> = {
  thumbnail: path.resolve(baseUploadDir, 'thumbnail'),
  chatImage: path.resolve(baseUploadDir, 'chat'),
  submission: path.resolve(baseUploadDir, 'submission'),
  certificate: path.resolve(baseUploadDir, 'certificate'),
  programImage: path.resolve(baseUploadDir, 'program'),
  avatar: path.resolve(baseUploadDir, 'avatar'),
  cv: path.resolve(baseUploadDir, 'cv'),
};

// Pastikan semua direktori upload tersedia di startup.
[baseUploadDir, ...Object.values(uploadDirByField)].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const storage = multer.diskStorage({
  destination: (_req, file, cb) => {
    cb(null, uploadDirByField[file.fieldname] ?? baseUploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-zip',
  'multipart/x-zip',
  'application/octet-stream',
  'text/plain',
]);

const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.zip', '.txt']);

const fileFilter = (
  _req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_MIME.has(file.mimetype) || ALLOWED_EXT.has(ext)) {
    cb(null, true);
  } else {
    // Tandai sebagai kesalahan input klien (400), bukan error server (500).
    cb(Object.assign(new Error('Tipe file tidak diizinkan'), { statusCode: 400 }));
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
});

export const uploadCV = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(Object.assign(new Error('Hanya file PDF yang diizinkan'), { statusCode: 400 }));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
}).single('cv');
