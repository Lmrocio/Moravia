import mongoose from 'mongoose';

export const POLL_STATUS = Object.freeze({ OPEN: 'open', CLOSED: 'closed' });

const optionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true, trim: true, maxlength: 100 },
  },
  { _id: false },
);

// Consulta vecinal orientativa. Las opciones no se pueden cambiar una vez creada.
const pollSchema = new mongoose.Schema(
  {
    communityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    question: { type: String, required: true, trim: true, maxlength: 200 },
    options: { type: [optionSchema], required: true },
    status: {
      type: String,
      enum: Object.values(POLL_STATUS),
      default: POLL_STATUS.OPEN,
    },
    // Cierre automático opcional. Pasada esta fecha, la consulta se trata como cerrada.
    closesAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

pollSchema.index({ communityId: 1, createdAt: -1 });

// Una consulta está cerrada si el presidente la cerró o si ya pasó su fecha de cierre.
export function isPollClosed(poll, now = new Date()) {
  return poll.status === POLL_STATUS.CLOSED || Boolean(poll.closesAt && poll.closesAt <= now);
}

export const Poll = mongoose.model('Poll', pollSchema);