import mongoose from 'mongoose';
import { Community } from '../models/Community.js';
import { MAX_TICKET_MESSAGES, Ticket } from '../models/Ticket.js';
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

// ── Chat privado de la incidencia ──────────────────────────────────────────

function toMessageJSON(message) {
  return {
    id: String(message._id),
    senderId: String(message.senderId),
    senderRole: message.senderRole,
    body: message.body,
    createdAt: message.createdAt,
  };
}

// Solo participan en el chat el autor de la incidencia y el presidente de su comunidad.
// Devuelve el papel con el que participa el usuario, o null si no puede participar.
async function participantRole(user, ticket) {
  if (
    user.membershipStatus !== MEMBERSHIP_STATUS.VALIDATED ||
    !user.communityId?.equals(ticket.communityId)
  )
    return null;
  const community = await Community.findOne({ _id: ticket.communityId, archivedAt: null })
    .select('presidentId')
    .lean();
  if (!community) return null;
  if (community.presidentId.equals(user._id)) return ROLES.PRESIDENT;
  if (ticket.authorId.equals(user._id)) return ROLES.RESIDENT;
  return null;
}

// Busca la incidencia con una sola consulta y comprueba que el usuario participa en ella.
async function findTicketForParticipant(req, fields) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, 'Incidencia no encontrada');
  const ticket = await Ticket.findById(req.params.id).select(fields).lean();
  if (!ticket) throw new AppError(404, 'Incidencia no encontrada');
  const role = await participantRole(req.user, ticket);
  if (!role) throw new AppError(403, 'Solo el autor y la presidencia pueden ver este chat');
  return { ticket, role };
}

function chronological(messages = []) {
  return [...messages]
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map(toMessageJSON);
}

// GET /api/incidents/:id
// Detalle de la incidencia con el hilo completo, leído en una sola consulta.
export async function getIncident(req, res) {
  const { ticket } = await findTicketForParticipant(
    req,
    'communityId authorId title description category status imageId createdAt updatedAt messages',
  );
  res.set('Cache-Control', 'no-store').json({
    incident: {
      id: String(ticket._id),
      communityId: String(ticket.communityId),
      authorId: String(ticket.authorId),
      title: ticket.title,
      description: ticket.description,
      category: ticket.category,
      status: ticket.status,
      hasImage: Boolean(ticket.imageId),
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
      messages: chronological(ticket.messages),
    },
  });
}

// GET /api/incidents/:id/messages
export async function listMessages(req, res) {
  const { ticket } = await findTicketForParticipant(req, 'communityId authorId messages');
  res.set('Cache-Control', 'no-store').json({ messages: chronological(ticket.messages) });
}

// POST /api/incidents/:id/messages
// El autor o el presidente añaden un mensaje al hilo. Un vecino que no es el autor recibe 403.
export async function sendMessage(req, res) {
  const { ticket, role } = await findTicketForParticipant(req, 'communityId authorId');

  const message = {
    _id: new mongoose.Types.ObjectId(),
    senderId: req.user._id,
    senderRole: role,
    body: req.body.body,
    createdAt: new Date(),
  };
  // $push es atómico: dos mensajes a la vez no se pisan. La condición evita superar el límite.
  const result = await Ticket.updateOne(
    { _id: ticket._id, [`messages.${MAX_TICKET_MESSAGES - 1}`]: { $exists: false } },
    { $push: { messages: message } },
    { runValidators: true },
  );
  if (result.matchedCount === 0) {
    throw new AppError(409, 'La conversación ha alcanzado el máximo de mensajes');
  }

  res.status(201).json({ message: toMessageJSON(message) });
}
