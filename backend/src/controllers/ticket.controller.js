import mongoose from 'mongoose';
import {
  deleteTicketImage,
  isImageUploadEnabled,
  signedTicketImageUrl,
  uploadTicketImage,
} from '../config/cloudinary.js';
import { Community } from '../models/Community.js';
import { TICKET_STATUS, Ticket } from '../models/Ticket.js';
import { MEMBERSHIP_STATUS } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

// POST /api/tickets
// Un vecino validado (o el presidente) crea una incidencia en su comunidad, con una
// foto opcional. La foto se sube a Cloudinary y el ticket guarda su public_id.
export async function createTicket(req, res) {
  const user = req.user;
  const community =
    user.communityId && user.membershipStatus === MEMBERSHIP_STATUS.VALIDATED
      ? await Community.findOne({ _id: user.communityId, archivedAt: null }).select('_id')
      : null;
  if (!community) {
    throw new AppError(403, 'Solo los vecinos validados de una comunidad pueden crear incidencias');
  }

  if (req.file && !isImageUploadEnabled()) {
    throw new AppError(503, 'La subida de fotos está desactivada. Crea la incidencia sin foto.');
  }

  const imageId = req.file ? await uploadTicketImage(req.file.buffer, community._id) : null;

  try {
    const ticket = await Ticket.create({
      ...req.body,
      communityId: community._id,
      authorId: user._id,
      status: TICKET_STATUS.PENDING,
      imageId,
    });
    res.status(201).json({ ticket });
  } catch (error) {
    // Si el ticket no se guarda, la foto no debe quedarse huérfana en Cloudinary.
    if (imageId) {
      await deleteTicketImage(imageId).catch((cleanupError) => console.error(cleanupError));
    }
    throw error;
  }
}

// GET /api/tickets/:id/image
// Devuelve una URL firmada y temporal de la foto. Solo pueden verla el autor de la
// incidencia y el presidente de su comunidad.
export async function getTicketImage(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'Incidencia no encontrada');
  }

  const ticket = await Ticket.findById(id).select('communityId authorId imageId');
  if (!ticket) {
    throw new AppError(404, 'Incidencia no encontrada');
  }

  const isAuthor = ticket.authorId.equals(req.user._id);
  const isPresident =
    !isAuthor &&
    Boolean(await Community.exists({ _id: ticket.communityId, presidentId: req.user._id }));
  if (!isAuthor && !isPresident) {
    throw new AppError(403, 'No tienes acceso a esta incidencia');
  }

  if (!ticket.imageId) {
    throw new AppError(404, 'La incidencia no tiene foto');
  }
  if (!isImageUploadEnabled()) {
    throw new AppError(503, 'Las fotos no están disponibles en este momento');
  }

  // La URL caduca enseguida: que ni el navegador ni un proxy la guarden.
  res.set('Cache-Control', 'no-store');
  res.json(signedTicketImageUrl(ticket.imageId));
}