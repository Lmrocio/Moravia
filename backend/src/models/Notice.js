import mongoose from 'mongoose';

// Aviso del tablón comunal. Solo lo publica la presidencia y lo leen los vecinos de la finca.
const noticeSchema = new mongoose.Schema(
  {
    communityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 3000 },
    isUrgent: { type: Boolean, default: false },
  },
  {
    // createdAt y updatedAt los gestiona Mongoose.
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// El tablón se lee por comunidad: primero los urgentes y después los más recientes.
noticeSchema.index({ communityId: 1, isUrgent: -1, createdAt: -1 });

export const Notice = mongoose.model('Notice', noticeSchema);