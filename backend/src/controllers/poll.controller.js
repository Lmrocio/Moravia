import mongoose from 'mongoose';
import { Ballot } from '../models/Ballot.js';
import { Community } from '../models/Community.js';
import { Dwelling } from '../models/Dwelling.js';
import { Participation } from '../models/Participation.js';
import { POLL_STATUS, Poll, isPollClosed } from '../models/Poll.js';
import { MEMBERSHIP_STATUS, User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

// Comprueba que el usuario es un vecino validado de una comunidad activa.
// El rol de presidente se confirma con la comunidad, no solo con el campo del usuario.
async function getMembership(user) {
  const community =
    user.communityId && user.membershipStatus === MEMBERSHIP_STATUS.VALIDATED
      ? await Community.findOne({ _id: user.communityId, archivedAt: null }).select(
          '_id presidentId',
        )
      : null;
  if (!community) {
    throw new AppError(403, 'Necesitas pertenecer a una comunidad para acceder a las consultas');
  }
  return { community, isPresident: community.presidentId.equals(user._id) };
}

// Busca la consulta y comprueba que pertenece a la comunidad del usuario.
async function findCommunityPoll(req) {
  const membership = await getMembership(req.user);
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, 'Consulta no encontrada');
  const poll = await Poll.findById(req.params.id);
  if (!poll) throw new AppError(404, 'Consulta no encontrada');
  if (!poll.communityId.equals(membership.community._id)) {
    throw new AppError(403, 'Esta consulta pertenece a otra comunidad');
  }
  return { ...membership, poll };
}

// Recuento agregado por opción. Solo se calcula cuando la consulta está cerrada.
async function countResults(poll) {
  const counts = await Ballot.aggregate([
    { $match: { pollId: poll._id } },
    { $group: { _id: '$optionId', count: { $sum: 1 } } },
  ]);
  const byOption = new Map(counts.map((c) => [c._id, c.count]));
  return poll.options.map((o) => ({ id: o.id, label: o.label, count: byOption.get(o.id) ?? 0 }));
}

async function assertPresidency(communityId, userId, session) {
  const guard = await Community.updateOne(
    { _id: communityId, presidentId: userId, archivedAt: null },
    { $inc: { __v: 1 } },
    { session, timestamps: false },
  );
  if (!guard.matchedCount)
    throw new AppError(
      403,
      'Solo la presidencia de una comunidad activa puede realizar esta acción',
    );
}

async function getDwellingId(user, communityId) {
  return user.dwellingId && (await Dwelling.exists({ _id: user.dwellingId, communityId }))
    ? user.dwellingId
    : null;
}

async function toPollJSON(poll, hasParticipated) {
  if (poll.status === POLL_STATUS.OPEN && isPollClosed(poll)) {
    // El cierre por fecha escribe el mismo documento que bloquea cada voto.
    // Así espera a los votos aceptados antes del plazo antes de publicar resultados.
    const closedPoll = await Poll.findOneAndUpdate(
      { _id: poll._id, status: POLL_STATUS.OPEN, closesAt: { $lte: new Date() } },
      { $set: { status: POLL_STATUS.CLOSED, closedAt: poll.closesAt } },
      { new: true },
    );
    poll = closedPoll ?? (await Poll.findById(poll._id));
    if (!poll) throw new AppError(404, 'Consulta no encontrada');
  }
  const closed = poll.status === POLL_STATUS.CLOSED;
  const results = closed ? await countResults(poll) : null;
  return {
    id: String(poll._id),
    communityId: String(poll.communityId),
    question: poll.question,
    options: poll.options.map((o) => ({ id: o.id, label: o.label })),
    status: closed ? POLL_STATUS.CLOSED : POLL_STATUS.OPEN,
    closesAt: poll.closesAt,
    closedAt: poll.closedAt ?? (closed ? poll.closesAt : null),
    createdAt: poll.createdAt,
    // null si el usuario no tiene vivienda (por ejemplo, un presidente sin vivienda asignada).
    hasParticipated,
    results,
    totalVotes: results ? results.reduce((sum, r) => sum + r.count, 0) : null,
  };
}

// POST /api/polls
// El presidente crea una consulta abierta, con cierre manual o en una fecha.
export async function createPoll(req, res) {
  const { community, isPresident } = await getMembership(req.user);
  if (!isPresident) throw new AppError(403, 'Solo la presidencia puede crear consultas');

  const { question, options, closesAt } = req.body;
  const poll = await mongoose.connection.transaction(async (session) => {
    await assertPresidency(community._id, req.user._id, session);
    const [created] = await Poll.create(
      [
        {
          communityId: community._id,
          authorId: req.user._id,
          question,
          options: options.map((label, index) => ({ id: `opcion-${index + 1}`, label })),
          closesAt: closesAt ?? null,
        },
      ],
      { session },
    );
    return created;
  });

  const dwellingId = await getDwellingId(req.user, community._id);
  res.status(201).json({ poll: await toPollJSON(poll, dwellingId ? false : null) });
}

// GET /api/polls
// Consultas de la comunidad del usuario, de la más reciente a la más antigua.
export async function listPolls(req, res) {
  const { community } = await getMembership(req.user);
  const polls = await Poll.find({ communityId: community._id }).sort({ createdAt: -1, _id: -1 });

  const dwellingId = await getDwellingId(req.user, community._id);
  const participated = dwellingId
    ? new Set(
        (
          await Participation.find({ pollId: { $in: polls.map((p) => p._id) }, dwellingId })
            .select('pollId')
            .lean()
        ).map((p) => String(p.pollId)),
      )
    : null;

  const items = await Promise.all(
    polls.map((poll) => toPollJSON(poll, participated ? participated.has(String(poll._id)) : null)),
  );
  res.set('Cache-Control', 'no-store').json({ polls: items });
}

// GET /api/polls/:id
export async function getPoll(req, res) {
  const { poll } = await findCommunityPoll(req);
  const dwellingId = await getDwellingId(req.user, poll.communityId);
  const hasParticipated = dwellingId
    ? Boolean(await Participation.exists({ pollId: poll._id, dwellingId }))
    : null;
  res.set('Cache-Control', 'no-store').json({ poll: await toPollJSON(poll, hasParticipated) });
}

// PATCH /api/polls/:id/close
// Cierre manual. Si el cierre manual o por fecha ya se ha guardado, devuelve 409.
export async function closePoll(req, res) {
  const { poll, isPresident } = await findCommunityPoll(req);
  if (!isPresident) throw new AppError(403, 'Solo la presidencia puede cerrar consultas');

  const closed = await mongoose.connection.transaction(async (session) => {
    await assertPresidency(poll.communityId, req.user._id, session);
    const now = new Date();
    const result = await Poll.findOneAndUpdate(
      { _id: poll._id, status: POLL_STATUS.OPEN },
      {
        status: POLL_STATUS.CLOSED,
        closedAt: poll.closesAt && poll.closesAt <= now ? poll.closesAt : now,
      },
      { new: true, session },
    );
    if (!result) throw new AppError(409, 'La consulta ya estaba cerrada');
    return result;
  });

  const dwellingId = await getDwellingId(req.user, poll.communityId);
  const hasParticipated = dwellingId
    ? Boolean(await Participation.exists({ pollId: poll._id, dwellingId }))
    : null;
  res.json({ poll: await toPollJSON(closed, hasParticipated) });
}

// POST /api/polls/:id/votes
// Emite el voto de la vivienda del usuario en una transacción: registra la participación
// (vivienda) y guarda la papeleta (opción) por separado. Si algo falla, no queda ninguna.
export async function vote(req, res) {
  const { poll } = await findCommunityPoll(req);
  const dwellingId = req.user.dwellingId;
  if (!dwellingId) {
    throw new AppError(403, 'Necesitas una vivienda validada para votar');
  }
  const { optionId } = req.body;
  if (!poll.options.some((o) => o.id === optionId)) {
    throw new AppError(400, 'La opción elegida no existe en esta consulta');
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      // Coordina el voto con la baja y la pérdida de vinculación del usuario.
      // Se incrementan versiones internas sin guardar nuevas fechas de voto.
      const voter = await User.updateOne(
        {
          _id: req.user._id,
          deletedAt: null,
          communityId: poll.communityId,
          membershipStatus: MEMBERSHIP_STATUS.VALIDATED,
          dwellingId,
        },
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      );
      const dwelling = await Dwelling.exists({
        _id: dwellingId,
        communityId: poll.communityId,
      }).session(session);
      if (!voter.matchedCount || !dwelling)
        throw new AppError(403, 'Necesitas una vivienda validada de esta comunidad para votar');
      // El plazo se vuelve a comprobar dentro de la transacción por si se ha cerrado justo antes.
      const current = await Poll.findById(poll._id).session(session);
      if (!current || isPollClosed(current)) {
        throw new AppError(409, 'La consulta está cerrada');
      }
      // Una lectura aislada no impide que un cierre concurrente se confirme.
      // Esta escritura obliga a serializar el voto con ambos tipos de cierre.
      const open = await Poll.updateOne(
        {
          _id: poll._id,
          status: POLL_STATUS.OPEN,
          $or: [{ closesAt: null }, { closesAt: { $gt: new Date() } }],
        },
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      );
      if (!open.matchedCount) throw new AppError(409, 'La consulta está cerrada');
      // El índice único (pollId, dwellingId) rechaza el segundo voto de la vivienda.
      await Participation.create([{ pollId: poll._id, dwellingId }], { session });
      await Ballot.create([{ pollId: poll._id, optionId }], { session });
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'Tu vivienda ya ha participado en esta consulta');
    }
    throw error;
  } finally {
    await session.endSession();
  }

  // No se devuelve la opción elegida ni un identificador de la papeleta.
  res.status(201).json({ hasParticipated: true });
}
