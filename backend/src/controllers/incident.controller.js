import mongoose from 'mongoose';
import { Community } from '../models/Community.js';
import { Ticket } from '../models/Ticket.js';
import { MEMBERSHIP_STATUS, ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

async function incidentScope(user, requirePresident = false) {
  if (!user.communityId || user.membershipStatus !== MEMBERSHIP_STATUS.VALIDATED) {
    throw new AppError(403, 'Debes pertenecer a una comunidad validada');
  }
  const community = await Community.findOne({ _id: user.communityId, archivedAt: null });
  if (!community) throw new AppError(403, 'La comunidad no está disponible');
  const president = user.role === ROLES.PRESIDENT && community.presidentId.equals(user._id);
  if (requirePresident && !president)
    throw new AppError(403, 'Solo la presidencia puede cambiar el estado');
  return president
    ? { communityId: community._id }
    : { communityId: community._id, authorId: user._id };
}

export async function listIncidents(req, res) {
  const scope = await incidentScope(req.user);
  const tickets = await Ticket.find(scope)
    .select('title description category status imageId authorId createdAt')
    .populate({
      path: 'authorId',
      select: 'name dwellingId',
      populate: { path: 'dwellingId', select: 'label' },
    })
    .sort({ createdAt: -1, _id: -1 });
  res.set('Cache-Control', 'no-store').json({
    incidents: tickets.map((ticket) => ({
      id: String(ticket._id),
      title: ticket.title,
      description: ticket.description,
      category: ticket.category,
      status: ticket.status,
      createdAt: ticket.createdAt,
      hasImage: Boolean(ticket.imageId),
      author: {
        name: ticket.authorId?.name || 'Usuario no disponible',
        dwelling: ticket.authorId?.dwellingId?.label || null,
      },
    })),
  });
}

export async function updateIncidentStatus(req, res) {
  const scope = await incidentScope(req.user, true);
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, 'Incidencia no encontrada');
  const previous = { en_tramite: 'pendiente', resuelta: 'en_tramite' }[req.body.status];
  const ticket = await Ticket.findOneAndUpdate(
    { ...scope, _id: req.params.id, status: previous || { $exists: false } },
    { $set: { status: req.body.status } },
    { new: true, runValidators: true },
  );
  if (!ticket) {
    if (!(await Ticket.exists({ ...scope, _id: req.params.id }))) {
      throw new AppError(404, 'Incidencia no encontrada');
    }
    throw new AppError(
      409,
      'El estado ha cambiado o la transición no está permitida. Actualiza el listado.',
    );
  }
  res.set('Cache-Control', 'no-store').json({ id: String(ticket._id), status: ticket.status });
}
