import multer from 'multer';
import { AppError } from '../utils/AppError.js';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, detectImageType } from '../utils/images.js';

// La foto se queda en memoria solo mientras se envía a Cloudinary; nunca se guarda en disco.
const parseForm = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 10, fieldSize: 10 * 1024 },
}).single('image');

// Acepta un formulario multipart con una foto opcional en el campo "image".
// Si la petición es JSON, no hace nada y la procesa express.json().
export function ticketImageUpload(req, res, next) {
  parseForm(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError(413, 'La imagen no puede superar los 5 MB'));
      }
      if (error.code === 'LIMIT_UNEXPECTED_FILE' || error.code === 'LIMIT_FILE_COUNT') {
        return next(new AppError(400, 'Envía una sola imagen en el campo "image"'));
      }
      return next(new AppError(400, 'El formulario no es válido'));
    }
    if (error) {
      return next(new AppError(400, 'El formulario no es válido'));
    }

    if (req.file) {
      const realType = detectImageType(req.file.buffer);
      // El tipo declarado y el real deben coincidir y estar en la lista permitida.
      if (!ALLOWED_IMAGE_TYPES.includes(req.file.mimetype) || realType !== req.file.mimetype) {
        return next(new AppError(415, 'La imagen debe ser JPEG, PNG o WebP'));
      }
    }

    next();
  });
}