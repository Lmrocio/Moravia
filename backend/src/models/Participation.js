import mongoose from 'mongoose';

// Registra QUE una vivienda ha votado en una consulta, pero no QUÉ ha votado.
// No guarda fechas propias para no facilitar el cruce con las papeletas.
const participationSchema = new mongoose.Schema(
  {
    pollId: { type: mongoose.Schema.Types.ObjectId, ref: 'Poll', required: true },
    dwellingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Dwelling', required: true },
  },
  { versionKey: false },
);

// Una sola participación por vivienda y consulta: rechaza votos duplicados o simultáneos.
participationSchema.index({ pollId: 1, dwellingId: 1 }, { unique: true });

export const Participation = mongoose.model('Participation', participationSchema);