import crypto from 'node:crypto';
import mongoose from 'mongoose';

// Papeleta: solo la consulta y la opción elegida, sin usuario ni vivienda.
// El _id es un UUID aleatorio en lugar de un ObjectId, porque un ObjectId incluye la
// fecha de creación y permitiría emparejar la papeleta con su participación por la hora.
const ballotSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    pollId: { type: mongoose.Schema.Types.ObjectId, ref: 'Poll', required: true },
    optionId: { type: String, required: true },
  },
  { versionKey: false },
);

ballotSchema.index({ pollId: 1, optionId: 1 });

export const Ballot = mongoose.model('Ballot', ballotSchema);