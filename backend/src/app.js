import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { csrfProtection } from './middlewares/csrf.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import authRoutes from './routes/auth.routes.js';
import communityRoutes from './routes/community.routes.js';
import userRoutes from './routes/user.routes.js';
import invitationRoutes from './routes/invitation.routes.js';
import ticketRoutes from './routes/ticket.routes.js';
import pollRoutes from './routes/poll.routes.js';
import incidentRoutes from './routes/incident.routes.js';
import noticeRoutes from './routes/notice.routes.js';

const app = express();

app.disable('x-powered-by');
// Render está detrás de un proxy: necesario para que Express sepa que la conexión es HTTPS.
app.set('trust proxy', 1);

app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(csrfProtection);

// Comprobación rápida de que la API está viva y de si la base de datos está conectada.
app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? 'ok' : 'degraded',
    db: dbConnected ? 'connected' : 'disconnected',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/communities', communityRoutes);
app.use('/api/users', userRoutes);
app.use('/api/invitations', invitationRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/polls', pollRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/notices', noticeRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;