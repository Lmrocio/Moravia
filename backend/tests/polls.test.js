import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { Ballot } from '../src/models/Ballot.js';
import { Community } from '../src/models/Community.js';
import { Dwelling } from '../src/models/Dwelling.js';
import { Participation } from '../src/models/Participation.js';
import { Poll } from '../src/models/Poll.js';
import { User } from '../src/models/User.js';
import { signToken } from '../src/utils/auth.js';

let president, ana, luis, marta, outsider, otherResident, community, otherCommunity;

async function createUser(name, role = 'resident') {
  return User.create({ name, email: `${name}@example.com`, passwordHash: 'test', role });
}

async function dwelling(communityId, label, floor) {
  return Dwelling.create({ communityId, floor, door: label.slice(-1), label });
}

// Inicia sesión firmando directamente el token, como en incidents.test.js.
function session(user) {
  const agent = request.agent(app);
  agent.jar.setCookie(`moravia_token=${signToken(user.id)}; Path=/`);
  return agent;
}

async function send(user, method, url, body) {
  const agent = session(user);
  const { body: csrf } = await agent.get('/api/auth/csrf').expect(200);
  return agent[method](url).set('X-CSRF-Token', csrf.csrfToken).send(body);
}

const vote = (user, pollId, optionId) =>
  send(user, 'post', `/api/polls/${pollId}/votes`, { optionId });

function createPoll(data = {}) {
  return Poll.create({
    communityId: community.id,
    authorId: president.id,
    question: '¿Pintamos el portal?',
    options: [
      { id: 'opcion-1', label: 'Sí' },
      { id: 'opcion-2', label: 'No' },
    ],
    ...data,
  });
}

beforeAll(async () => {
  // El índice único de participaciones tiene que existir antes de votar.
  await Participation.init();
});

beforeEach(async () => {
  president = await createUser('presidenta', 'president');
  ana = await createUser('ana');
  luis = await createUser('luis');
  marta = await createUser('marta');
  outsider = await createUser('sincomunidad');
  const otherPresident = await createUser('otropresidente', 'president');
  otherResident = await createUser('vecinaajena');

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

  const member = (communityId, dwellingId) => ({
    communityId,
    dwellingId,
    membershipStatus: 'validated',
  });
  // La presidenta no tiene vivienda asignada, como al crear una comunidad.
  await User.updateOne({ _id: president.id }, member(community.id, null));
  await User.updateOne(
    { _id: ana.id },
    member(community.id, (await dwelling(community.id, '1º A', 1)).id),
  );
  await User.updateOne(
    { _id: luis.id },
    member(community.id, (await dwelling(community.id, '1º B', 1)).id),
  );
  await User.updateOne(
    { _id: marta.id },
    member(community.id, (await dwelling(community.id, '2º A', 2)).id),
  );
  await User.updateOne({ _id: otherPresident.id }, member(otherCommunity.id, null));
  await User.updateOne(
    { _id: otherResident.id },
    member(otherCommunity.id, (await dwelling(otherCommunity.id, '1º A', 1)).id),
  );
  [ana, luis, marta] = await Promise.all([ana, luis, marta].map((u) => User.findById(u.id)));
});

describe('POST /api/polls', () => {
  it('la presidencia crea una consulta abierta con sus opciones (201)', async () => {
    const closesAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const res = await send(president, 'post', '/api/polls', {
      question: '  ¿Cambiamos la puerta del garaje?  ',
      options: ['Sí', 'No', 'Más adelante'],
      closesAt,
    });
    expect(res.status).toBe(201);
    expect(res.body.poll).toMatchObject({
      communityId: community.id,
      question: '¿Cambiamos la puerta del garaje?',
      options: [
        { id: 'opcion-1', label: 'Sí' },
        { id: 'opcion-2', label: 'No' },
        { id: 'opcion-3', label: 'Más adelante' },
      ],
      status: 'open',
      closesAt,
      results: null,
      totalVotes: null,
    });
  });

  it('impide crear consultas a un vecino (403)', async () => {
    const res = await send(ana, 'post', '/api/polls', {
      question: '¿Fiesta?',
      options: ['Sí', 'No'],
    });
    expect(res.status).toBe(403);
    expect(await Poll.countDocuments()).toBe(0);
  });

  it('valida la pregunta, las opciones y la fecha de cierre (400)', async () => {
    for (const body of [
      { question: '¿Sí?', options: ['Sí', 'No'] },
      { question: '¿Pintamos el portal?', options: ['Sí'] },
      { question: '¿Pintamos el portal?', options: ['Sí', 'sí'] },
      { question: '¿Pintamos el portal?', options: ['Sí', 'No'], closesAt: '2020-01-01T00:00:00Z' },
      { question: '¿Pintamos el portal?', options: ['Sí', 'No'], communityId: otherCommunity.id },
    ]) {
      expect((await send(president, 'post', '/api/polls', body)).status).toBe(400);
    }
  });
});

describe('POST /api/polls/:id/votes', () => {
  it('guarda la participación y la papeleta por separado', async () => {
    const poll = await createPoll();
    const res = await vote(ana, poll.id, 'opcion-1');
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ hasParticipated: true });

    const participations = await Participation.find().lean();
    expect(participations).toHaveLength(1);
    expect(String(participations[0].dwellingId)).toBe(String(ana.dwellingId));
    expect(participations[0]).not.toHaveProperty('optionId');

    const ballots = await Ballot.find().lean();
    expect(ballots).toHaveLength(1);
    // La papeleta no contiene ni usuario ni vivienda, y su _id no lleva fecha.
    expect(Object.keys(ballots[0]).sort()).toEqual(['_id', 'optionId', 'pollId']);
    expect(ballots[0]._id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('rechaza el segundo voto de la misma vivienda (409)', async () => {
    const poll = await createPoll();
    expect((await vote(ana, poll.id, 'opcion-1')).status).toBe(201);
    const res = await vote(ana, poll.id, 'opcion-2');
    expect(res.status).toBe(409);
    expect(await Participation.countDocuments()).toBe(1);
    expect(await Ballot.countDocuments()).toBe(1);
  });

  it('con dos votos simultáneos de la misma vivienda solo acepta uno', async () => {
    const poll = await createPoll();
    const results = await Promise.all([
      vote(ana, poll.id, 'opcion-1'),
      vote(ana, poll.id, 'opcion-2'),
      vote(ana, poll.id, 'opcion-1'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(await Participation.countDocuments()).toBe(1);
    expect(await Ballot.countDocuments()).toBe(1);
  });

  it('si falla la segunda escritura, revierte también la primera', async () => {
    const poll = await createPoll();
    const create = vi.spyOn(Ballot, 'create').mockRejectedValueOnce(new Error('Fallo intermedio'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect((await vote(ana, poll.id, 'opcion-1')).status).toBe(500);
    expect(await Participation.countDocuments()).toBe(0);
    expect(await Ballot.countDocuments()).toBe(0);

    create.mockRestore();
    errors.mockRestore();
    // Como no quedó nada a medias, la vivienda puede volver a votar.
    expect((await vote(ana, poll.id, 'opcion-1')).status).toBe(201);
  });

  it('rechaza una opción que no existe (400) y una consulta cerrada (409)', async () => {
    const poll = await createPoll();
    expect((await vote(ana, poll.id, 'opcion-9')).status).toBe(400);

    await Poll.updateOne({ _id: poll.id }, { status: 'closed', closedAt: new Date() });
    expect((await vote(ana, poll.id, 'opcion-1')).status).toBe(409);

    const expired = await createPoll({ closesAt: new Date(Date.now() - 1000) });
    expect((await vote(ana, expired.id, 'opcion-1')).status).toBe(409);
    expect(await Participation.countDocuments()).toBe(0);
  });

  it('exige una vivienda para votar (403) y sesión (401)', async () => {
    const poll = await createPoll();
    expect((await vote(president, poll.id, 'opcion-1')).status).toBe(403);
    const anonymous = request.agent(app);
    const { body: csrf } = await anonymous.get('/api/auth/csrf');
    await anonymous
      .post(`/api/polls/${poll.id}/votes`)
      .set('X-CSRF-Token', csrf.csrfToken)
      .send({ optionId: 'opcion-1' })
      .expect(401);
  });
});

describe('Acceso entre comunidades', () => {
  it('un vecino de otra comunidad no puede votar ni ver la consulta (403)', async () => {
    const poll = await createPoll();
    expect((await vote(otherResident, poll.id, 'opcion-1')).status).toBe(403);
    await session(otherResident).get(`/api/polls/${poll.id}`).expect(403);

    const list = await session(otherResident).get('/api/polls').expect(200);
    expect(list.body.polls).toEqual([]);
    expect(await Participation.countDocuments()).toBe(0);
  });

  it('sin comunidad no se accede a las consultas (403) y sin sesión tampoco (401)', async () => {
    await session(outsider).get('/api/polls').expect(403);
    await request(app).get('/api/polls').expect(401);
  });
});

describe('Cierre y resultados', () => {
  it('no muestra resultados mientras está abierta y los agrega al cerrar', async () => {
    const poll = await createPoll();
    expect((await vote(ana, poll.id, 'opcion-1')).status).toBe(201);
    expect((await vote(luis, poll.id, 'opcion-1')).status).toBe(201);
    expect((await vote(marta, poll.id, 'opcion-2')).status).toBe(201);

    const open = await session(ana).get(`/api/polls/${poll.id}`).expect(200);
    expect(open.body.poll).toMatchObject({ status: 'open', hasParticipated: true, results: null });

    expect((await send(ana, 'patch', `/api/polls/${poll.id}/close`)).status).toBe(403);
    const closed = await send(president, 'patch', `/api/polls/${poll.id}/close`);
    expect(closed.status).toBe(200);
    expect(closed.body.poll).toMatchObject({
      status: 'closed',
      closedAt: expect.any(String),
      results: [
        { id: 'opcion-1', label: 'Sí', count: 2 },
        { id: 'opcion-2', label: 'No', count: 1 },
      ],
      totalVotes: 3,
      hasParticipated: null,
    });

    expect((await send(president, 'patch', `/api/polls/${poll.id}/close`)).status).toBe(409);
  });

  it('se cierra sola al pasar la fecha de cierre', async () => {
    const poll = await createPoll({ closesAt: new Date(Date.now() + 60 * 1000) });
    expect((await vote(ana, poll.id, 'opcion-2')).status).toBe(201);
    await Poll.updateOne({ _id: poll.id }, { closesAt: new Date(Date.now() - 1000) });

    const res = await session(luis).get('/api/polls').expect(200);
    expect(res.body.polls).toHaveLength(1);
    expect(res.body.polls[0]).toMatchObject({
      status: 'closed',
      hasParticipated: false,
      results: [
        { id: 'opcion-1', label: 'Sí', count: 0 },
        { id: 'opcion-2', label: 'No', count: 1 },
      ],
      totalVotes: 1,
    });
  });
});