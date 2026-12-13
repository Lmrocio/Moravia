import mongoose from 'mongoose';
import { Community } from '../models/Community.js';
import { Notice } from '../models/Notice.js';
import { AppError } from '../utils/AppError.js';
import { listNoticesQuerySchema } from '../validators/notice.schemas.js';

function toNoticeJSON(notice) {
  return {
    id: String(notice._id),
    communityId: String(notice.communityId),
    authorId: String(notice.authorId),
    title: notice.title,
    body: notice.body,
    isUrgent: notice.isUrgent,
    createdAt: notice.createdAt,
  };
}

// GET /api/notices?page=1&limit=20&urgent=true
// Cualquier vecino validado ve los avisos de SU comunidad, paginados: primero los
// urgentes y, dentro de cada grupo, del más reciente al más antiguo.
export async function listNotices(req, res) {
  const parsed = listNoticesQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    throw new AppError(400, 'Parámetros no válidos', details);
  }
  const { page, limit, urgent } = parsed.data;

  // La comunidad sale de la sesión, nunca de un parámetro del cliente.
  const filter = { communityId: req.community._id };
  if (urgent) filter.isUrgent = urgent === 'true';

  const [notices, total] = await Promise.all([
    Notice.find(filter)
      .sort({ isUrgent: -1, createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Notice.countDocuments(filter),
  ]);

  res.set('Cache-Control', 'no-store').json({
    notices: notices.map(toNoticeJSON),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

// POST /api/notices
// Solo la presidencia publica avisos (lo comprueba requireCommunityRole en la ruta).
export async function createNotice(req, res) {
  const notice = await mongoose.connection.transaction(async (session) => {
    // Coordina la publicación con la baja y el traspaso de presidencia.
    const community = await Community.updateOne(
      { _id: req.community._id, presidentId: req.user._id, archivedAt: null },
      { $currentDate: { updatedAt: true } },
      { session, timestamps: false },
    );
    if (!community.matchedCount) {
      throw new AppError(403, 'Solo la presidencia de una comunidad activa puede publicar avisos');
    }
    const [created] = await Notice.create(
      [
        {
          ...req.body,
          communityId: req.community._id,
          authorId: req.user._id,
        },
      ],
      { session },
    );
    return created;
  });
  res.status(201).json({ notice: toNoticeJSON(notice) });
}
