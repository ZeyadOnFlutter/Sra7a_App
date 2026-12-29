import multer from 'multer';
import path from 'path';
import fs from 'fs';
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
