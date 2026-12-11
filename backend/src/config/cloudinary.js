import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

// Las fotos se suben con el tipo "authenticated": Cloudinary no las entrega sin una
// firma, ni el original ni sus versiones transformadas. Para verlas, la API genera una
// URL de descarga firmada que caduca a los pocos minutos (private_download_url).
const DELIVERY_TYPE = 'authenticated';
// Todas las fotos se guardan como JPEG, así la URL de descarga no depende del formato original.
const IMAGE_FORMAT = 'jpg';

const enabled = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
);

if (enabled) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

// Sin credenciales de Cloudinary, la subida de fotos queda desactivada por seguridad.
export function isImageUploadEnabled() {
  return enabled;
}

// Sube la foto y devuelve su public_id. El nombre es aleatorio para que no se pueda adivinar.
export function uploadTicketImage(buffer, communityId) {
  const publicId = `moravia/tickets/${communityId}/${crypto.randomBytes(16).toString('hex')}`;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        type: DELIVERY_TYPE,
        resource_type: 'image',
        format: IMAGE_FORMAT,
        overwrite: false,
      },
      (error, result) => (error ? reject(error) : resolve(result.public_id)),
    );
    stream.end(buffer);
  });
}

export async function deleteTicketImage(publicId) {
  await cloudinary.uploader.destroy(publicId, { type: DELIVERY_TYPE, resource_type: 'image' });
}

// URL firmada y temporal para ver una foto. Pasado el plazo, Cloudinary la rechaza.
export function signedTicketImageUrl(publicId) {
  const expiresAt = Math.floor(Date.now() / 1000) + env.IMAGE_URL_TTL_SECONDS;
  const url = cloudinary.utils.private_download_url(publicId, IMAGE_FORMAT, {
    type: DELIVERY_TYPE,
    resource_type: 'image',
    expires_at: expiresAt,
  });
  return { url, expiresAt: new Date(expiresAt * 1000).toISOString() };
}