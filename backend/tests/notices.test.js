import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { Community } from '../src/models/Community.js';
import { Notice } from '../src/models/Notice.js';
import { User } from '../src/models/User.js';
import { signToken } from '../src/utils/auth.js';

let president, resident, outsider, otherPresident, community, otherCommunity;

afterEach(() => vi.restoreAllMocks());

async function createUser(name, role = 'resident') {
  return User.create({ name, email: `${name}@example.com`, passwordHash: 'test', role });
}

// Inicia sesión firmando directamente el token, como en incidents.test.js.
function session(user) {
  const agent = request.agent(app);
  agent.jar.setCookie(`moravia_token=${signToken(user.id)}; Path=/`);
  return agent;
}

async function publish(user, body) {
  const agent = session(user);
  const { body: csrf } = await agent.get('/api/auth/csrf').expect(200);
  return agent.post('/api/notices').set('X-CSRF-Token', csrf.csrfToken).send(body);
}

function notice(data) {
  return Notice.create({
    communityId: community.id,
    authorId: president.id,
    body: 'Texto',
    ...data,
  });
}

beforeEach(async () => {
  president = await createUser('presidenta', 'president');
  resident = await createUser('vecino');
  outsider = await createUser('sincomunidad');
  otherPresident = await createUser('otropresidente', 'president');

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

  await User.updateMany(
    { _id: { $in: [president.id, resident.id] } },
    { communityId: community.id, membershipStatus: 'validated' },
  );
  await User.updateOne(
    { _id: otherPresident.id },
    { communityId: otherCommunity.id, membershipStatus: 'validated' },
  );
});

describe('POST /api/notices', () => {
  it('la presidencia publica un aviso en su comunidad (201)', async () => {
    const res = await publish(president, {
      title: '  Corte de agua  ',
      body: 'El martes de 9 a 12',
    });
    expect(res.status).toBe(201);
    expect(res.body.notice).toEqual({
      id: expect.any(String),
      communityId: community.id,
      authorId: president.id,
      title: 'Corte de agua',
      body: 'El martes de 9 a 12',
      isUrgent: false,
      createdAt: expect.any(String),
    });

    const saved = await Notice.findById(res.body.notice.id).lean();
    expect(String(saved.communityId)).toBe(community.id);
    expect(String(saved.authorId)).toBe(president.id);
    expect(saved.createdAt).toBeInstanceOf(Date);
  });

  it('guarda los avisos urgentes', async () => {
    const res = await publish(president, {
      title: 'Ascensor',
      body: 'Fuera de servicio',
      isUrgent: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.notice.isUrgent).toBe(true);
  });

  it('bloquea la publicación a un vecino con rol de vecino (403)', async () => {
    const res = await publish(resident, { title: 'Fiesta', body: 'En la azotea' });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/presidencia/);
    expect(await Notice.countDocuments()).toBe(0);
  });

  it('confirma la presidencia con la comunidad y no solo con el rol del usuario (403)', async () => {
    await User.updateOne({ _id: resident.id }, { role: 'president' });
    expect((await publish(resident, { title: 'Aviso', body: 'Texto' })).status).toBe(403);
  });

  it.each(['traspaso', 'archivo'])(
    'rechaza publicar si hay un %s después de comprobar el permiso',
    async (change) => {
      const originalFindOne = Community.findOne.bind(Community);
      vi.spyOn(Community, 'findOne').mockImplementationOnce((...args) => {
        const query = originalFindOne(...args);
        const originalExec = query.exec.bind(query);
        query.exec = async () => {
          const previous = await originalExec();
          await Community.updateOne(
            { _id: community.id },
            change === 'traspaso' ? { presidentId: resident.id } : { archivedAt: new Date() },
          );
          return previous;
        };
        return query;
      });
      const res = await publish(president, { title: 'Aviso tardío', body: 'No se debe guardar' });
      expect(res.status).toBe(403);
      expect(await Notice.countDocuments()).toBe(0);
    },
  );

  it('impide publicar sin comunidad o en una comunidad archivada (403)', async () => {
    expect((await publish(outsider, { title: 'Aviso', body: 'Texto' })).status).toBe(403);

    await Community.updateOne({ _id: community.id }, { archivedAt: new Date() });
    expect((await publish(president, { title: 'Aviso', body: 'Texto' })).status).toBe(403);
  });

  it('exige sesión (401)', async () => {
    const agent = request.agent(app);
    const { body: csrf } = await agent.get('/api/auth/csrf');
    await agent
      .post('/api/notices')
      .set('X-CSRF-Token', csrf.csrfToken)
      .send({ title: 'Aviso', body: 'Texto' })
      .expect(401);
  });

  it('valida el aviso (400) y no deja elegir la comunidad', async () => {
    for (const body of [
      { body: 'Sin título' },
      { title: 'Sin cuerpo' },
      { title: 'x'.repeat(121), body: 'Texto' },
      { title: 'Aviso', body: 'Texto', isUrgent: 'sí' },
      { title: 'Aviso', body: 'Texto', communityId: otherCommunity.id },
    ]) {
      expect((await publish(president, body)).status).toBe(400);
    }
    expect(await Notice.countDocuments()).toBe(0);
  });
});

describe('GET /api/notices', () => {
  beforeEach(async () => {
    await notice({ title: 'Antiguo', createdAt: new Date('2026-12-01T10:00:00Z') });
    await notice({ title: 'Reciente', createdAt: new Date('2026-12-05T10:00:00Z') });
    await notice({
      title: 'Urgente',
      isUrgent: true,
      createdAt: new Date('2026-12-02T10:00:00Z'),
    });
    await Notice.create({
      communityId: otherCommunity.id,
      authorId: otherPresident.id,
      title: 'De otra finca',
      body: 'Texto',
    });
  });

  it('un vecino ve solo los avisos de su comunidad, primero los urgentes', async () => {
    const res = await session(resident).get('/api/notices').expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.notices.map((n) => n.title)).toEqual(['Urgente', 'Reciente', 'Antiguo']);
    expect(res.body.pagination).toEqual({ page: 1, limit: 20, total: 3, totalPages: 1 });
  });

  it('pagina los resultados', async () => {
    const first = await session(president).get('/api/notices?limit=2').expect(200);
    expect(first.body.notices.map((n) => n.title)).toEqual(['Urgente', 'Reciente']);
    expect(first.body.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });

    const second = await session(president).get('/api/notices?limit=2&page=2').expect(200);
    expect(second.body.notices.map((n) => n.title)).toEqual(['Antiguo']);
  });

  it('mantiene un orden estable entre páginas con avisos de la misma fecha', async () => {
    await Notice.deleteMany({ communityId: community.id });
    const timestamp = new Date('2026-12-10T10:00:00Z');
    const saved = await Notice.insertMany(
      Array.from({ length: 23 }, (_, index) => ({
        communityId: community.id,
        authorId: president.id,
        title: 'Aviso ' + index,
        body: 'Contenido',
        isUrgent: index < 3,
        createdAt: timestamp,
      })),
    );
    const first = await session(resident).get('/api/notices').expect(200);
    const second = await session(resident).get('/api/notices?page=2&limit=20').expect(200);
    expect(first.body.pagination).toEqual({ page: 1, limit: 20, total: 23, totalPages: 2 });
    expect(second.body.notices).toHaveLength(3);
    const ids = [...first.body.notices, ...second.body.notices].map((n) => n.id);
    expect(new Set(ids).size).toBe(23);
    expect(ids).toEqual(
      saved
        .sort((a, b) => Number(b.isUrgent) - Number(a.isUrgent) || b.id.localeCompare(a.id))
        .map((n) => n.id),
    );
  });

  it('filtra por urgencia', async () => {
    const urgent = await session(resident).get('/api/notices?urgent=true').expect(200);
    expect(urgent.body.notices.map((n) => n.title)).toEqual(['Urgente']);

    const normal = await session(resident).get('/api/notices?urgent=false').expect(200);
    expect(normal.body.notices.map((n) => n.title)).toEqual(['Reciente', 'Antiguo']);
  });

  it('rechaza parámetros no válidos (400)', async () => {
    for (const query of ['page=0', 'limit=51', 'page=abc', 'urgent=quizas']) {
      await session(resident).get(`/api/notices?${query}`).expect(400);
    }
  });

  it('exige sesión (401) y pertenecer a una comunidad (403)', async () => {
    await request(app).get('/api/notices').expect(401);
    await session(outsider).get('/api/notices').expect(403);

    await User.updateOne({ _id: resident.id }, { membershipStatus: 'pending' });
    await session(resident).get('/api/notices').expect(403);
  });
});

describe('Baja del presidente', () => {
  it('borra los avisos cuando la comunidad se cierra sin incidencias', async () => {
    const agent = request.agent(app);
    const { body: csrf } = await agent.get('/api/auth/csrf');
    const headers = { 'X-CSRF-Token': csrf.csrfToken };
    await agent
      .post('/api/auth/register')
      .set(headers)
      .send({
        name: 'Carmen',
        email: 'carmen@example.com',
        password: 'contraseña-segura',
        acceptPolicies: true,
      })
      .expect(201);
    const { body } = await agent
      .post('/api/communities')
      .set(headers)
      .send({ name: 'Edificio Sol', address: 'Calle Sol 1', floors: 1, doorsPerFloor: 2 })
      .expect(201);
    await agent
      .post('/api/notices')
      .set(headers)
      .send({ title: 'Hola', body: 'Bienvenidos' })
      .expect(201);

    await agent
      .delete('/api/users/me')
      .set(headers)
      .send({ password: 'contraseña-segura' })
      .expect(204);

    expect(await Community.exists({ _id: body.community.id })).toBeNull();
    expect(await Notice.countDocuments({ communityId: body.community.id })).toBe(0);
  });
});
