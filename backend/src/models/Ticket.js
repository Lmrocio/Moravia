import mongoose from 'mongoose';
import { ROLES } from './User.js';

// Estados de una incidencia: pendiente → en trámite → resuelta.
export const TICKET_STATUS = Object.freeze({
  PENDING: 'pendiente',
  IN_PROGRESS: 'en_tramite',
  RESOLVED: 'resuelta',
});

export const TICKET_CATEGORIES = Object.freeze([
  'ascensor',
  'electricidad',
  'fontaneria',
  'cerrajeria',
  'limpieza',
  'zonas_comunes',
  'seguridad',
  'otros',
]);

// Límite del hilo para que el documento de la incidencia no crezca sin control.
export const MAX_TICKET_MESSAGES = 500;

// Mensaje del chat privado entre el autor de la incidencia y la presidencia.
const messageSchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  senderRole: { type: String, required: true, enum: Object.values(ROLES) },
  body: { type: String, required: true, trim: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now },
});

const ticketSchema = new mongoose.Schema(
  {
    communityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    category: { type: String, required: true, enum: TICKET_CATEGORIES },
    status: {
      type: String,
      required: true,
      enum: Object.values(TICKET_STATUS),
      default: TICKET_STATUS.PENDING,
    },
    // public_id de la imagen en Cloudinary (tipo authenticated), o null si no tiene foto.
    imageId: { type: String, default: null },
    messages: { type: [messageSchema], default: [] },
  },
  {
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

ticketSchema.index({ communityId: 1, status: 1 });
ticketSchema.index({ authorId: 1 });
ticketSchema.index({ 'messages.senderId': 1 });

export const Ticket = mongoose.model('Ticket', ticketSchema);