import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileTypeFromBuffer } from 'file-type';
import { BadRequestException } from '../Response/error.response.js';

const DETECTION_SAMPLE_SIZE = 4100; // video 3gb

const collectFiles = (req) => {
  if (req.file) return [req.file];
  if (Array.isArray(req.files)) return req.files;
  if (req.files) return Object.values(req.files).flat();
  return [];
};

const readMagicNumber = async (filePath) => {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(DETECTION_SAMPLE_SIZE);
    const { bytesRead } = await handle.read(buffer, 0, DETECTION_SAMPLE_SIZE, 0);

    return await fileTypeFromBuffer(buffer.subarray(0, bytesRead));
  } finally {
    await handle.close();
  }
};

export const validationMagicNumber = (allowedTypes = []) => {
  const allowed = allowedTypes.map((t) => (t === 'image/jpg' ? 'image/jpeg' : t));

  return async (req, res, next) => {
    const files = collectFiles(req);
    if (!files.length) return next();

    try {
      for (const file of files) {
        const type = await readMagicNumber(file.path);

        if (!type || !allowed.includes(type.mime)) {
          throw BadRequestException({
            message: `Invalid file type: ${file.originalname} content does not match an allowed type`,
          });
        }
      }

      return next();
    } catch (error) {
      await removeFiles(files);
      return next(error);
    }
  };
};

export const fileValidation = {
  images: ['image/png', 'images/jpg', 'images/jpeg'],
  videos: ['video/mp4', 'video/mpeg', 'video/jpeg'],
  audios: ['audio/webp', 'audio/mpeg', 'audio/mp4'],
  documents: [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/vnd.ms-excel',
  ],
};
export const localFileUpload = ({ customPath = 'general', validation = [] }) => {
  const basePath = `Uploads/${customPath}`;
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      let userBasePath = basePath;
      if (req.user?._id) userBasePath += `/${req.user._id}`;
      const fullPath = path.resolve(`./src/${userBasePath}`);
      if (!fs.existsSync(fullPath)) fs.mkdirSync(fullPath, { recursive: true });
      cb(null, path.resolve(fullPath));
    },
    filename: (req, file, cb) => {
      const uniqeFileName = Date.now() + '__' + Math.random() + '__' + file.originalname;
      file.finalPath = `${basePath}/${req.user?._id}/${uniqeFileName}`;
      cb(null, uniqeFileName); //unique file name to avoid overwriting files with the same name
    },
  });
  const fileFilter = (req, file, cb) => {
    if (!validation.includes(file.mimetype)) {
      return cb(new Error('Invalid File Type'), false);
    } else {
      cb(null, true);
    }
  };
  return multer({ fileFilter, storage });
};
