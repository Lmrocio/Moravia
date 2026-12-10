import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { Community } from '../src/models/Community.js';
import { Dwelling } from '../src/models/Dwelling.js';
import { Ticket } from '../src/models/Ticket.js';
import { User } from '../src/models/User.js';
import { signToken } from '../src/utils/auth.js';

vi.mock('../src/config/cloudinary.js', () => ({
  isImageUploadEnabled: () => true,
  uploadTicketImage: vi.fn(async () => 'private-new-image'),
  deleteTicketImage: vi.fn(),
  signedTicketImageUrl: vi.fn(() => ({
    url: 'https://example.test/temporary-image',
    expiresAt: '2026-12-31T12:05:00.000Z',
  })),
}));

let president,
  resident,
  otherResident,
  otherPresident,
  community,
  otherCommunity,
  ownTicket,
  otherTicket;
async function user(name, role = 'resident') {
  return User.create({ name, email: `${name}@example.com`, passwordHash: 'test', role });
}
function session(user) {
  const agent = request.agent(app);
  agent.jar.setCookie(`moravia_token=${signToken(user.id)}; Path=/`);
  return agent;
}
async function patch(agent, id, body) {
  const csrf = await agent.get('/api/auth/csrf').expect(200);
  return agent
    .patch(`/api/incidents/${id}/status`)
    .set('X-CSRF-Token', csrf.body.csrfToken)
    .send(body);
}
beforeEach(async () => {
  president = await user('president', 'president');
  otherPresident = await user('otherpresident', 'president');
  resident = await user('resident');
  otherResident = await user('otherresident');
  community = await Community.create({
    name: 'Los Olivos',
    address: 'Calle uno',
    presidentId: president.id,
  });
  otherCommunity = await Community.create({
    name: 'Las Palmeras',
    address: 'Calle dos',
    presidentId: otherPresident.id,
  });
  const dwelling = await Dwelling.create({
    communityId: community.id,
    floor: 1,
    door: 'A',
    label: '1 A',
  });
  await User.updateOne(
    { _id: president.id },
    { communityId: community.id, membershipStatus: 'validated' },
  );
  await User.updateOne(
    { _id: resident.id },
    { communityId: community.id, membershipStatus: 'validated', dwellingId: dwelling.id },
  );
  await User.updateOne(
    { _id: otherResident.id },
    { communityId: community.id, membershipStatus: 'validated' },
  );
  await User.updateOne(
    { _id: otherPresident.id },
    { communityId: otherCommunity.id, membershipStatus: 'validated' },
  );
  ownTicket = await Ticket.create({
    communityId: community.id,
    authorId: resident.id,
    title: 'Fuga de agua',
    description: 'En el portal',
    category: 'fontaneria',
    status: 'pendiente',
    imageId: 'private-id',
  });
  otherTicket = await Ticket.create({
    communityId: community.id,
    authorId: otherResident.id,
    title: 'Luz',
    description: 'No funciona',
    category: 'electricidad',
    status: 'en_tramite',
  });
  await Ticket.create({
    communityId: otherCommunity.id,
    authorId: otherPresident.id,
    title: 'Otra finca',
    description: 'Texto',
    category: 'otros',
    status: 'resuelta',
  });
});

it('lista solo las incidencias de la comunidad al presidente y las propias al vecino', async () => {
  const response = await session(president).get('/api/incidents').expect(200);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.body.incidents.map((item) => item.title)).toEqual(
    expect.arrayContaining(['Fuga de agua', 'Luz']),
  );
  expect(response.body.incidents).toHaveLength(2);
  const item = response.body.incidents.find((entry) => entry.id === ownTicket.id);
  expect(item).toMatchObject({ hasImage: true, author: { name: 'resident', dwelling: '1 A' } });
  expect(JSON.stringify(item)).not.toContain('private-id');
  const own = await session(resident).get('/api/incidents').expect(200);
  expect(own.body.incidents.map((entry) => entry.id)).toEqual([ownTicket.id]);
  await request(app).get('/api/incidents').expect(401);
});

it('permite gestionar una incidencia creada con foto privada', async () => {
  const residentAgent = session(resident);
  const csrf = await residentAgent.get('/api/auth/csrf').expect(200);
  const created = await residentAgent
    .post('/api/tickets')
    .set('X-CSRF-Token', csrf.body.csrfToken)
    .field('title', 'Fuga en el portal')
    .field('description', 'Sale agua en el portal')
    .field('category', 'fontaneria')
    .attach('image', Buffer.from([0xff, 0xd8, 0xff, 0xe0]), {
      filename: 'foto.jpg',
      contentType: 'image/jpeg',
    })
    .expect(201);
  const id = created.body.ticket.id;
  const presidentAgent = session(president);
  const listing = await presidentAgent.get('/api/incidents').expect(200);
  expect(listing.body.incidents.find((item) => item.id === id)).toMatchObject({ hasImage: true });
  const image = await presidentAgent.get(`/api/tickets/${id}/image`).expect(200);
  expect(image.headers['cache-control']).toBe('no-store');
  expect(image.body.url).toBe('https://example.test/temporary-image');
  await session(otherResident).get(`/api/tickets/${id}/image`).expect(403);
  await patch(presidentAgent, id, { status: 'en_tramite' }).then((res) =>
    expect(res.status).toBe(200),
  );
  expect((await Ticket.findById(id)).status).toBe('en_tramite');
});

it('autoriza cambios solo al presidente de la comunidad y valida el estado', async () => {
  expect((await patch(session(resident), ownTicket.id, { status: 'resuelta' })).status).toBe(403);
  expect((await patch(session(otherPresident), ownTicket.id, { status: 'resuelta' })).status).toBe(
    404,
  );
  expect((await patch(session(president), ownTicket.id, { status: 'otro' })).status).toBe(400);
  expect((await patch(session(president), 'id-invalido', { status: 'resuelta' })).status).toBe(404);
  expect((await patch(session(president), ownTicket.id, { status: 'resuelta' })).status).toBe(409);
  expect((await patch(session(president), ownTicket.id, { status: 'en_tramite' })).status).toBe(
    200,
  );
  expect((await patch(session(president), ownTicket.id, { status: 'en_tramite' })).status).toBe(
    409,
  );
  expect((await patch(session(president), ownTicket.id, { status: 'resuelta' })).status).toBe(200);
  expect((await patch(session(president), ownTicket.id, { status: 'pendiente' })).status).toBe(409);
  expect((await Ticket.findById(ownTicket.id)).status).toBe('resuelta');
  expect((await Ticket.findById(otherTicket.id)).status).toBe('en_tramite');
});

it('protege el cambio de estado frente a peticiones sin CSRF', async () => {
  await session(president)
    .patch(`/api/incidents/${ownTicket.id}/status`)
    .send({ status: 'en_tramite' })
    .expect(403);
  expect((await Ticket.findById(ownTicket.id)).status).toBe('pendiente');
});

it('deniega el acceso si el vecino no está validado o la comunidad está archivada', async () => {
  await User.updateOne({ _id: resident.id }, { membershipStatus: 'pending' });
  await session(resident).get('/api/incidents').expect(403);
  await Community.updateOne({ _id: community.id }, { archivedAt: new Date() });
  await session(president).get('/api/incidents').expect(403);
});
