import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import * as cloudinary from '../src/config/cloudinary.js';
import { Community } from '../src/models/Community.js';
import { Dwelling } from '../src/models/Dwelling.js';
import { Ticket } from '../src/models/Ticket.js';
import { User } from '../src/models/User.js';

// Cloudinary se sustituye por un doble de pruebas: los tests no suben nada a internet.
vi.mock('../src/config/cloudinary.js', () => ({
  isImageUploadEnabled: vi.fn(() => true),
  uploadTicketImage: vi.fn(async () => 'moravia/tickets/comunidad/foto-de-prueba'),
  deleteTicketImage: vi.fn(async () => {}),
  signedTicketImageUrl: vi.fn((publicId) => ({
    url: `https://api.cloudinary.com/v1_1/demo/image/download?public_id=${publicId}&signature=firma`,
    expiresAt: '2026-12-04T12:05:00.000Z',
  })),
}));

const building = {
  name: 'Comunidad Los Olivos',
  address: 'Calle Larga 10',
  floors: 1,
  doorsPerFloor: 3,
};
const ticketData = {
  title: 'Luz del portal',
  description: 'La luz del portal no enciende por la noche',
  category: 'electricidad',
};

// Cabeceras mínimas de cada formato, seguidas de relleno.
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(100),
]);
const webp = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.alloc(4),
  Buffer.from('WEBP'),
  Buffer.alloc(100),
]);
const gif = Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(100)]);

// Registra un usuario y devuelve su "navegador" (agent) con la sesión y el token CSRF.
async function signUp(email) {
  const agent = request.agent(app);
  const { body } = await agent.get('/api/auth/csrf').expect(200);
  const csrf = body.csrfToken;
  const res = await agent
    .post('/api/auth/register')
    .set('X-CSRF-Token', csrf)
    .send({ name: 'Usuario de prueba', email, password: 'contraseña-segura', acceptPolicies: true })
    .expect(201);
  return { agent, csrf, user: res.body.user };
}

// Crea una comunidad con su presidente y un vecino ya validado en otra vivienda.
async function communityWithResident(prefix = 'olivos') {
  const president = await signUp(`presidente-${prefix}@example.com`);
  const { body } = await president.agent
    .post('/api/communities')
    .set('X-CSRF-Token', president.csrf)
    .send(building)
    .expect(201);

  const resident = await signUp(`vecino-${prefix}@example.com`);
  const dwelling = body.dwellings.find((d) => d.id !== body.user.dwellingId);
  await User.updateOne(
    { _id: resident.user.id },
    { communityId: body.community.id, dwellingId: dwelling.id, membershipStatus: 'validated' },
  );
  return { president, resident, community: body.community };
}

// Sin async: así devuelve la petición de Supertest y se puede encadenar .expect().
function postTicket(session) {
  return session.agent.post('/api/tickets').set('X-CSRF-Token', session.csrf);
}

function withImage(session, buffer, contentType, filename = 'foto') {
  return postTicket(session)
    .field('title', ticketData.title)
    .field('description', ticketData.description)
    .field('category', ticketData.category)
    .attach('image', buffer, { filename, contentType });
}

beforeAll(async () => {
  await Promise.all([User.init(), Community.init(), Dwelling.init(), Ticket.init()]);
});

beforeEach(() => {
  vi.clearAllMocks();
  cloudinary.isImageUploadEnabled.mockReturnValue(true);
});

describe('POST /api/tickets', () => {
  it('exige iniciar sesión (401)', async () => {
    const agent = request.agent(app);
    const { body } = await agent.get('/api/auth/csrf');
    await agent
      .post('/api/tickets')
      .set('X-CSRF-Token', body.csrfToken)
      .send(ticketData)
      .expect(401);
  });

  it('impide crear incidencias a quien no es vecino validado (403)', async () => {
    const lucia = await signUp('lucia@example.com');
    await postTicket(lucia).send(ticketData).expect(403);

    await User.updateOne({ _id: lucia.user.id }, { membershipStatus: 'pending' });
    await postTicket(lucia).send(ticketData).expect(403);
    expect(await Ticket.countDocuments()).toBe(0);
  });

  it('crea una incidencia sin foto en la comunidad del vecino (201)', async () => {
    const { resident, community } = await communityWithResident();
    const res = await postTicket(resident).send(ticketData).expect(201);

    expect(res.body.ticket).toMatchObject({
      ...ticketData,
      communityId: community.id,
      authorId: resident.user.id,
      status: 'pendiente',
      imageId: null,
      messages: [],
    });
    expect(res.body.ticket.id).toBeDefined();
    expect(cloudinary.uploadTicketImage).not.toHaveBeenCalled();
    expect(await Ticket.countDocuments({ communityId: community.id })).toBe(1);
  });

  it('el presidente también puede crear incidencias', async () => {
    const { president } = await communityWithResident();
    await postTicket(president).send(ticketData).expect(201);
  });

  it('admite la categoría de cerrajería', async () => {
    const { resident } = await communityWithResident();
    const res = await postTicket(resident)
      .send({ ...ticketData, category: 'cerrajeria' })
      .expect(201);
    expect(res.body.ticket.category).toBe('cerrajeria');
  });

  it('ignora el estado y la comunidad que envíe el cliente', async () => {
    const { resident, community } = await communityWithResident();
    const res = await postTicket(resident)
      .send({ ...ticketData, status: 'resuelta', communityId: resident.user.id })
      .expect(201);
    expect(res.body.ticket).toMatchObject({ status: 'pendiente', communityId: community.id });
  });

  it('valida el título, la descripción y la categoría (400)', async () => {
    const { resident } = await communityWithResident();
    const res = await postTicket(resident)
      .send({ title: 'A', description: 'Corta', category: 'jardineria' })
      .expect(400);
    expect(res.body.details.map((d) => d.field)).toEqual(
      expect.arrayContaining(['title', 'description', 'category']),
    );
  });

  it.each([
    ['JPEG', jpeg, 'image/jpeg'],
    ['PNG', png, 'image/png'],
    ['WebP', webp, 'image/webp'],
  ])('sube una foto %s a Cloudinary y guarda su identificador', async (_, buffer, type) => {
    const { resident, community } = await communityWithResident();
    const res = await withImage(resident, buffer, type).expect(201);

    expect(cloudinary.uploadTicketImage).toHaveBeenCalledTimes(1);
    const [uploaded, communityId] = cloudinary.uploadTicketImage.mock.calls[0];
    expect(Buffer.compare(uploaded, buffer)).toBe(0);
    expect(String(communityId)).toBe(community.id);

    expect(res.body.ticket.imageId).toBe('moravia/tickets/comunidad/foto-de-prueba');
    const saved = await Ticket.findById(res.body.ticket.id);
    expect(saved.imageId).toBe('moravia/tickets/comunidad/foto-de-prueba');
  });

  it('rechaza un archivo que no es JPEG, PNG ni WebP (415)', async () => {
    const { resident } = await communityWithResident();
    await withImage(resident, gif, 'image/gif').expect(415);
    expect(cloudinary.uploadTicketImage).not.toHaveBeenCalled();
    expect(await Ticket.countDocuments()).toBe(0);
  });

  it('rechaza un archivo que dice ser una imagen pero no lo es (415)', async () => {
    const { resident } = await communityWithResident();
    await withImage(resident, Buffer.from('<script>alert(1)</script>'), 'image/png').expect(415);
    // Un JPEG real enviado como PNG tampoco se acepta.
    await withImage(resident, jpeg, 'image/png').expect(415);
    expect(cloudinary.uploadTicketImage).not.toHaveBeenCalled();
  });

  it('rechaza una foto de más de 5 MB (413)', async () => {
    const { resident } = await communityWithResident();
    const big = Buffer.concat([jpeg, Buffer.alloc(5 * 1024 * 1024)]);
    const res = await withImage(resident, big, 'image/jpeg').expect(413);
    expect(res.body.error).toMatch(/5 MB/);
    expect(cloudinary.uploadTicketImage).not.toHaveBeenCalled();
  });

  it('rechaza una imagen en un campo distinto de "image" (400)', async () => {
    const { resident } = await communityWithResident();
    await postTicket(resident)
      .field('title', ticketData.title)
      .field('description', ticketData.description)
      .field('category', ticketData.category)
      .attach('foto', jpeg, { filename: 'foto.jpg', contentType: 'image/jpeg' })
      .expect(400);
  });

  it('si la subida de fotos está desactivada, no crea la incidencia con foto (503)', async () => {
    cloudinary.isImageUploadEnabled.mockReturnValue(false);
    const { resident } = await communityWithResident();

    const res = await withImage(resident, jpeg, 'image/jpeg').expect(503);
    expect(res.body.error).toMatch(/desactivada/);
    expect(cloudinary.uploadTicketImage).not.toHaveBeenCalled();
    expect(await Ticket.countDocuments()).toBe(0);

    // Sin foto se puede seguir creando.
    await postTicket(resident).send(ticketData).expect(201);
  });

  it('borra la foto de Cloudinary si el ticket no se puede guardar', async () => {
    const { resident } = await communityWithResident();
    const create = vi.spyOn(Ticket, 'create').mockRejectedValueOnce(new Error('Fallo de MongoDB'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

    await withImage(resident, jpeg, 'image/jpeg').expect(500);
    expect(cloudinary.deleteTicketImage).toHaveBeenCalledWith(
      'moravia/tickets/comunidad/foto-de-prueba',
    );

    create.mockRestore();
    errors.mockRestore();
  });
});

describe('GET /api/tickets/:id/image', () => {
  async function ticketWithImage() {
    const data = await communityWithResident();
    const res = await withImage(data.resident, jpeg, 'image/jpeg').expect(201);
    return { ...data, ticketId: res.body.ticket.id };
  }

  it('exige iniciar sesión (401) y no genera ninguna URL', async () => {
    const { ticketId } = await ticketWithImage();
    await request(app).get(`/api/tickets/${ticketId}/image`).expect(401);
    expect(cloudinary.signedTicketImageUrl).not.toHaveBeenCalled();
  });

  it('el autor recibe una URL firmada y temporal que no se guarda en caché', async () => {
    const { resident, ticketId } = await ticketWithImage();
    const res = await resident.agent.get(`/api/tickets/${ticketId}/image`).expect(200);

    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({
      url: expect.stringContaining('signature='),
      expiresAt: '2026-12-04T12:05:00.000Z',
    });
    expect(cloudinary.signedTicketImageUrl).toHaveBeenCalledWith(
      'moravia/tickets/comunidad/foto-de-prueba',
    );
  });

  it('el presidente de la comunidad también puede verla', async () => {
    const { president, ticketId } = await ticketWithImage();
    await president.agent.get(`/api/tickets/${ticketId}/image`).expect(200);
  });

  it('otro vecino de la misma comunidad no puede verla (403)', async () => {
    const { community, ticketId } = await ticketWithImage();
    const other = await signUp('otro-vecino@example.com');
    const used = (await User.find({ communityId: community.id }))
      .map((u) => u.dwellingId)
      .filter(Boolean);
    const dwelling = await Dwelling.findOne({ communityId: community.id, _id: { $nin: used } });
    await User.updateOne(
      { _id: other.user.id },
      { communityId: community.id, dwellingId: dwelling._id, membershipStatus: 'validated' },
    );

    await other.agent.get(`/api/tickets/${ticketId}/image`).expect(403);
    expect(cloudinary.signedTicketImageUrl).not.toHaveBeenCalled();
  });

  it('el presidente de otra comunidad no puede verla (403)', async () => {
    const { ticketId } = await ticketWithImage();
    const { president: otherPresident } = await communityWithResident('pinos');
    await otherPresident.agent.get(`/api/tickets/${ticketId}/image`).expect(403);
  });

  it('devuelve 404 si la incidencia no existe o no tiene foto', async () => {
    const { resident } = await communityWithResident();
    await resident.agent.get('/api/tickets/no-es-un-id/image').expect(404);
    await resident.agent.get('/api/tickets/507f1f77bcf86cd799439011/image').expect(404);

    const { body } = await postTicket(resident).send(ticketData).expect(201);
    const res = await resident.agent.get(`/api/tickets/${body.ticket.id}/image`).expect(404);
    expect(res.body.error).toMatch(/no tiene foto/);
  });
});
