import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { Community } from '../src/models/Community.js';
import { MAX_TICKET_MESSAGES, Ticket } from '../src/models/Ticket.js';
import { User } from '../src/models/User.js';
import { signToken } from '../src/utils/auth.js';

let president, author, neighbour, otherPresident, community, ticket;

async function createUser(name, role = 'resident') {
  return User.create({ name, email: `${name}@example.com`, passwordHash: 'test', role });
}

// Inicia sesión firmando directamente el token, como en incidents.test.js.
function session(user) {
  const agent = request.agent(app);
  agent.jar.setCookie(`moravia_token=${signToken(user.id)}; Path=/`);
  return agent;
}

async function sendMessage(user, ticketId, body) {
  const agent = session(user);
  const { body: csrf } = await agent.get('/api/auth/csrf').expect(200);
  return agent
    .post(`/api/incidents/${ticketId}/messages`)
    .set('X-CSRF-Token', csrf.csrfToken)
    .send(body);
}

beforeEach(async () => {
  president = await createUser('presidenta', 'president');
  author = await createUser('autor');
  neighbour = await createUser('vecina');
  otherPresident = await createUser('otropresidente', 'president');

  community = await Community.create({
    name: 'Los Olivos',
    address: 'Calle uno',
    presidentId: president.id,
  });
  const otherCommunity = await Community.create({
    name: 'Las Palmeras',
    address: 'Calle dos',
    presidentId: otherPresident.id,
  });

  const validated = { communityId: community.id, membershipStatus: 'validated' };
  await User.updateMany({ _id: { $in: [president.id, author.id, neighbour.id] } }, validated);
  await User.updateOne(
    { _id: otherPresident.id },
    { communityId: otherCommunity.id, membershipStatus: 'validated' },
  );
  [president, author, neighbour, otherPresident] = await Promise.all(
    [president, author, neighbour, otherPresident].map((u) => User.findById(u.id)),
  );

  ticket = await Ticket.create({
    communityId: community.id,
    authorId: author.id,
    title: 'Fuga de agua',
    description: 'Gotea el techo del portal',
    category: 'fontaneria',
  });
});

describe('POST /api/incidents/:id/messages', () => {
  it('el autor y el presidente conversan y cada mensaje guarda emisor, papel, texto y fecha', async () => {
    const first = await sendMessage(author, ticket.id, { body: '  ¿Cuándo viene el fontanero?  ' });
    expect(first.status).toBe(201);
    expect(first.body.message).toEqual({
      id: expect.any(String),
      senderId: author.id,
      senderRole: 'resident',
      body: '¿Cuándo viene el fontanero?',
      createdAt: expect.any(String),
    });

    const reply = await sendMessage(president, ticket.id, { body: 'El lunes por la mañana' });
    expect(reply.status).toBe(201);
    expect(reply.body.message).toMatchObject({ senderId: president.id, senderRole: 'president' });

    const saved = await Ticket.findById(ticket.id).lean();
    expect(saved.messages).toHaveLength(2);
    expect(String(saved.messages[0].senderId)).toBe(author.id);
    expect(saved.messages[0]).toMatchObject({
      senderRole: 'resident',
      body: '¿Cuándo viene el fontanero?',
      createdAt: expect.any(Date),
    });
    expect(saved.messages[1].senderRole).toBe('president');
  });

  it('responde 403 si un vecino escribe en la incidencia de otra vivienda', async () => {
    const res = await sendMessage(neighbour, ticket.id, { body: 'Yo también lo he visto' });
    expect(res.status).toBe(403);
    expect((await Ticket.findById(ticket.id)).messages).toHaveLength(0);
  });

  it('responde 403 al presidente de otra comunidad', async () => {
    const res = await sendMessage(otherPresident, ticket.id, { body: 'Hola' });
    expect(res.status).toBe(403);
  });

  it('confirma la presidencia con la comunidad, aunque otro usuario tenga ese rol', async () => {
    await User.updateOne({ _id: neighbour.id }, { role: 'president' });
    expect((await sendMessage(neighbour, ticket.id, { body: 'No autorizado' })).status).toBe(403);
    await session(neighbour).get(`/api/incidents/${ticket.id}/messages`).expect(403);
    expect((await Ticket.findById(ticket.id)).messages).toHaveLength(0);
  });

  it('rechaza la lectura y el envío si el autor ya no está validado', async () => {
    await User.updateOne({ _id: author.id }, { membershipStatus: 'pending' });
    expect((await sendMessage(author, ticket.id, { body: 'No autorizado' })).status).toBe(403);
    await session(author).get(`/api/incidents/${ticket.id}`).expect(403);
  });

  it('rechaza los mensajes y la lectura de una comunidad archivada', async () => {
    await Community.updateOne({ _id: community.id }, { archivedAt: new Date() });
    expect((await sendMessage(president, ticket.id, { body: 'No autorizado' })).status).toBe(403);
    await session(author).get(`/api/incidents/${ticket.id}/messages`).expect(403);
  });

  it('exige sesión (401)', async () => {
    const agent = request.agent(app);
    const { body: csrf } = await agent.get('/api/auth/csrf');
    await agent
      .post(`/api/incidents/${ticket.id}/messages`)
      .set('X-CSRF-Token', csrf.csrfToken)
      .send({ body: 'Hola' })
      .expect(401);
  });

  it('valida el texto del mensaje (400)', async () => {
    for (const body of [
      {},
      { body: '   ' },
      { body: 'x'.repeat(1001) },
      { body: 'Hola', extra: 1 },
    ]) {
      const res = await sendMessage(author, ticket.id, body);
      expect(res.status).toBe(400);
    }
    // El papel lo decide el servidor, no el cliente.
    const res = await sendMessage(author, ticket.id, { body: 'Hola', senderRole: 'president' });
    expect(res.status).toBe(400);
  });

  it('responde 404 si la incidencia no existe', async () => {
    expect((await sendMessage(author, 'no-es-un-id', { body: 'Hola' })).status).toBe(404);
    expect((await sendMessage(author, '507f1f77bcf86cd799439011', { body: 'Hola' })).status).toBe(
      404,
    );
  });

  it('responde 409 si el hilo ya tiene el máximo de mensajes', async () => {
    const full = Array.from({ length: MAX_TICKET_MESSAGES }, () => ({
      senderId: author.id,
      senderRole: 'resident',
      body: 'Mensaje',
    }));
    await Ticket.updateOne({ _id: ticket.id }, { messages: full });
    const res = await sendMessage(author, ticket.id, { body: 'Uno más' });
    expect(res.status).toBe(409);
  });
});

describe('GET /api/incidents/:id y /api/incidents/:id/messages', () => {
  beforeEach(async () => {
    // Se guardan desordenados para comprobar que la respuesta sale en orden cronológico.
    await Ticket.updateOne(
      { _id: ticket.id },
      {
        messages: [
          {
            senderId: president.id,
            senderRole: 'president',
            body: 'Segundo',
            createdAt: new Date('2026-12-02T10:00:00Z'),
          },
          {
            senderId: author.id,
            senderRole: 'resident',
            body: 'Primero',
            createdAt: new Date('2026-12-01T10:00:00Z'),
          },
        ],
      },
    );
  });

  it('el autor recibe la incidencia con el hilo completo en orden cronológico', async () => {
    const res = await session(author).get(`/api/incidents/${ticket.id}`).expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.incident).toMatchObject({
      id: ticket.id,
      title: 'Fuga de agua',
      status: 'pendiente',
      hasImage: false,
    });
    expect(res.body.incident.messages.map((m) => m.body)).toEqual(['Primero', 'Segundo']);
  });

  it('el presidente puede leer el hilo y otros vecinos no (403)', async () => {
    const res = await session(president).get(`/api/incidents/${ticket.id}/messages`).expect(200);
    expect(res.body.messages.map((m) => m.senderRole)).toEqual(['resident', 'president']);

    await session(neighbour).get(`/api/incidents/${ticket.id}`).expect(403);
    await session(neighbour).get(`/api/incidents/${ticket.id}/messages`).expect(403);
    await session(otherPresident).get(`/api/incidents/${ticket.id}/messages`).expect(403);
  });

  it('exige sesión (401) y devuelve 404 si no existe', async () => {
    await request(app).get(`/api/incidents/${ticket.id}/messages`).expect(401);
    await session(author).get('/api/incidents/507f1f77bcf86cd799439011').expect(404);
  });
});
