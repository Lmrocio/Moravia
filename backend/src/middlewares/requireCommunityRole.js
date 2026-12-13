import { Community } from '../models/Community.js';
import { MEMBERSHIP_STATUS, ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

// Exige que el usuario (ya autenticado con requireAuth) pertenezca a una comunidad
// activa como vecino validado y que tenga uno de los roles indicados.
// Deja la comunidad en req.community.
export const requireCommunityRole =
  (...roles) =>
  async (req, res, next) => {
    const user = req.user;
    const community =
      user.communityId && user.membershipStatus === MEMBERSHIP_STATUS.VALIDATED
        ? await Community.findOne({ _id: user.communityId, archivedAt: null }).select(
            '_id presidentId',
          )
        : null;
    if (!community) {
      throw new AppError(403, 'Necesitas pertenecer a una comunidad para acceder al tablón');
    }

    // El rol de presidente se confirma con la comunidad, no solo con el campo del usuario.
    const role = community.presidentId.equals(user._id) ? ROLES.PRESIDENT : ROLES.RESIDENT;
    if (!roles.includes(role)) {
      throw new AppError(403, 'Solo la presidencia puede realizar esta acción');
    }

    req.community = community;
    next();
  };