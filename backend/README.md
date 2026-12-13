# Moravía — Backend.

![Backend](../docs/assets/backend.svg) [![Seguridad](../docs/assets/seguridad.svg)](#autenticación) [![Pruebas](../docs/assets/pruebas.svg)](#scripts)

API REST de Moravía con Node.js, Express 5 y MongoDB (Mongoose 8).


## Índice.

- [Requisitos](#requisitos)
- [Puesta en marcha](#puesta-en-marcha)
- [Variables de entorno](#variables-de-entorno)
- [Scripts](#scripts)
- [Autenticación](#autenticación)
- [Comunidades e invitaciones](#comunidades-e-invitaciones)
- [Datos personales (RGPD)](#datos-personales-rgpd)
- [Tablón comunal](#tablón-comunal)
- [Incidencias y fotos](#incidencias-y-fotos)
- [Consultas vecinales](#consultas-vecinales)
- [Estructura](#estructura)
- [Modelos](#modelos)


## Requisitos:

- Node.js 22 o superior (recomendado 24 LTS)
- Acceso al clúster de MongoDB Atlas del proyecto, con un usuario de base de datos y tu IP permitida en **Database & Network Access**


## Puesta en marcha:

```bash
cd backend
npm install
cp .env.example .env   # en PowerShell: copy .env.example .env
```

Rellena en `.env` al menos `MONGODB_URI` (cadena de conexión de Atlas) y `JWT_SECRET`. Para generar un secreto:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Después:

```bash
npm run db:check       # comprueba la conexión con Atlas
npm run dev            # arranca la API con recarga automática
```

La API queda en `http://localhost:4000`. `GET /api/health` devuelve `200` si la base de datos está conectada y `503` si no lo está.


## Variables de entorno:

| Variable | Por defecto | Descripción |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test` o `production`. |
| `PORT` | `4000` | Puerto de la API. |
| `MONGODB_URI` | — | Cadena de conexión de MongoDB Atlas (obligatoria). |
| `JWT_SECRET` | — | Secreto para firmar los JWT, mínimo 32 caracteres (obligatoria). |
| `JWT_EXPIRES_IN_HOURS` | `24` | Duración de la sesión. |
| `BCRYPT_ROUNDS` | `12` | Coste del hash de contraseñas con bcrypt. |
| `CLIENT_ORIGIN` | `http://localhost:5173` | URL del frontend autorizada por CORS. |
| `COOKIE_SAMESITE` | `lax` | `lax` en local; `none` si frontend y API están en dominios distintos. |
| `COOKIE_SECURE` | `true` en producción | Cookies solo por HTTPS. Obligatorio con `COOKIE_SAMESITE=none`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | — | Credenciales de Cloudinary. Si falta alguna, la subida de fotos queda desactivada. |
| `IMAGE_URL_TTL_SECONDS` | `300` | Segundos que dura la URL firmada de una foto (entre 30 y 3600). |


## Scripts:

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Arranca la API y la reinicia al guardar cambios en los `.js`. |
| `npm start` | Arranca la API (producción). |
| `npm run db:check` | Crea un usuario y una comunidad de prueba en Atlas, los lee y los borra. |
| `npm test` | Ejecuta los tests con una MongoDB en memoria (no toca Atlas). |


## Autenticación:

La sesión es un **JWT guardado en una cookie `HttpOnly`** (`moravia_token`): el JavaScript del navegador no puede leerla. Las peticiones que modifican datos (`POST`, `PUT`, `PATCH`, `DELETE`) requieren además un **token CSRF** en la cabecera `X-CSRF-Token`.

| Método | Ruta | Sesión | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/auth/csrf` | No | Devuelve `{ csrfToken }` y deja la cookie CSRF. |
| `POST` | `/api/auth/register` | No | Crea la cuenta (`name`, `email`, `password`) e inicia sesión. `201`, `400`, `409`. |
| `POST` | `/api/auth/login` | No | Inicia sesión (`email`, `password`). `200`, `400`, `401`. |
| `GET` | `/api/auth/me` | Sí | Devuelve el usuario conectado. `200`, `401`. |
| `POST` | `/api/auth/logout` | No | Borra la cookie de sesión. `204`. |

Los dos formularios de alta envían `acceptPolicies: true` al marcar la casilla de aceptación.

Flujo desde el frontend (con `fetch` o Axios, siempre con `credentials: 'include'` / `withCredentials: true`):

1. Al cargar la app: `GET /api/auth/csrf` y guardar `csrfToken` en memoria.
2. En cada `POST`/`PUT`/`PATCH`/`DELETE`: enviar la cabecera `X-CSRF-Token: <csrfToken>`.
3. Para saber si hay sesión: `GET /api/auth/me` (`401` = no hay sesión).

Los errores contienen `{ "error": "mensaje" }` y pueden incluir `details` en errores de validación. Si el token CSRF falta o no es válido, la respuesta es `403` e incluye `"code": "CSRF_INVALID"`; el cliente puede renovar el token y reintentar la petición.


## Comunidades e invitaciones:

Una persona que ya tiene una cuenta y todavía no pertenece a una comunidad puede solicitar una vivienda con `POST /api/invitations/accept`, enviando `{ "token", "dwellingId" }` con su sesión y el token CSRF. La solicitud queda pendiente de validación por el presidente. La invitación debe estar activa y la vivienda debe pertenecer a esa comunidad y estar disponible.

Las peticiones que modifican datos requieren la cabecera `X-CSRF-Token`. La validación de una invitación y el registro por invitación son públicos; el resto requiere una sesión.

| Método | Ruta | Quién | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/communities` | Usuario sin comunidad | Crea la comunidad y sus viviendas; el creador pasa a ser presidente. `201`, `400`, `401`, `409`. |
| `POST` | `/api/communities/:id/invitation` | Presidente de esa comunidad | Genera un token de invitación válido 48 h. `201`, `401`, `403`, `404`. |
| `DELETE` | `/api/communities/:id/invitation` | Presidente de esa comunidad | Revoca la invitación vigente. `204`, `401`, `403`, `404`. |
| `POST` | `/api/invitations/validate` | Público | Comprueba el token y devuelve el nombre de la finca y sus viviendas disponibles. Requiere CSRF. |
| `POST` | `/api/invitations/register` | Público | Recibe `token`, `dwellingId`, `name`, `email` y `password`. Crea una cuenta pendiente e inicia sesión. Requiere CSRF. |
| `GET` | `/api/communities/:id/membership-requests` | Presidente de esa comunidad | Lista las solicitudes pendientes. |
| `PATCH` | `/api/communities/:id/membership-requests/:userId` | Presidente de esa comunidad | Resuelve la solicitud mediante `{ "decision": "approve" }` o `{ "decision": "reject" }`. Requiere CSRF. |

**Crear una comunidad.** El servidor genera las viviendas a partir de la estructura del edificio:

```json
{
  "name": "Comunidad Los Olivos",
  "address": "Calle Larga 10, Jerez",
  "floors": 4,
  "doorsPerFloor": 4,
  "groundFloorDoors": 2
}
```

Crea `Bajo A`, `Bajo B` y de `1º A` a `4º D` (18 viviendas). `floors` va de 0 a 50; `doorsPerFloor` y `groundFloorDoors` (opcional, 0 por defecto) de 0 a 26. La comunidad, sus viviendas y el cambio de rol del usuario se guardan en una transacción: si algo falla, no se guarda nada.

Si cada planta tiene una distribución distinta, se puede añadir `floorDoorCounts`, un array con el número de viviendas de cada planta superior, en orden. Debe contener exactamente `floors` valores enteros entre 0 y 26; en ese caso sustituye a `doorsPerFloor` al generar las viviendas. La planta baja se indica por separado con `groundFloorDoors`.

**Invitación.** Responde `{ invitation: { token, expiresAt, joinUrl } }`. El token en claro solo se devuelve en ese momento; en la base de datos se guarda su hash SHA-256 con un índice TTL que lo borra al caducar. Cada comunidad tiene una única invitación activa: generar otra invalida la anterior. El frontend dibuja el QR a partir de `joinUrl` (`CLIENT_ORIGIN/unirse?token=…`).

Tanto la validación inicial como el registro comprueban el hash y `expiresAt`, ya que el borrado por TTL puede retrasarse. La vivienda se reserva desde que se presenta la solicitud. Aprobar confirma la vinculación y denegar libera la vivienda y conserva la cuenta con estado `rejected`.


## Datos personales (RGPD):

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/users/me/export` | Descarga un JSON (`moravia-mis-datos-AAAA-MM-DD.json`) con el perfil, la comunidad, la vivienda y el historial de incidencias del usuario. `200`, `401`. |
| `DELETE` | `/api/users/me` | Elimina la cuenta. Pide `{ "password": "…" }`. `204`, `400`, `401`, `403`, `409`. |
| `POST` | `/api/users/me/presidency/transfer` | El presidente cede la presidencia a un vecino validado de su comunidad (`{ "userId": "…" }`) y pasa a ser vecino. `200`, `400`, `401`, `403`, `404`. |

Las rutas `DELETE` y `POST` requieren la cabecera `X-CSRF-Token`.

**Eliminar la cuenta** no borra el documento: lo **anonimiza** para que las incidencias y otros registros que lo referencian sigan siendo válidos. El nombre pasa a `Usuario eliminado`, el correo a `eliminado-<aleatorio>@moravia.invalid` (el original queda libre y nadie puede registrarse con el dominio `moravia.invalid`), la contraseña a un valor aleatorio desconocido, se desvincula de su comunidad y vivienda, y se marca `deletedAt`. Las sesiones abiertas dejan de funcionar al momento.

**Baja del presidente:**

- Si hay vecinos validados, recibe `409`: primero debe transferir la presidencia.
- Si no hay vecinos validados, se revoca la invitación y se cancelan las solicitudes pendientes sin borrar las cuentas que las presentaron. La comunidad y sus viviendas se conservan si tienen historial de incidencias. En ese caso se marca la comunidad con `archivedAt`. Si no hay historial, se borran.

La exportación incluye las incidencias presentadas por el usuario y su conversación. Si el usuario escribió en una incidencia ajena, solo se incluyen sus propios mensajes de esa incidencia. El modelo `Ticket` es el mismo que usan las rutas de [incidencias](#incidencias-y-fotos).

La baja y la creación de una comunidad se ejecutan en transacciones: si coinciden en el tiempo, nunca queda una comunidad cuyo presidente ha eliminado su cuenta.


## Tablón comunal:

| Método | Ruta | Quién | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/notices` | Vecino validado o presidente | Devuelve `{ notices, pagination }` con los avisos de su comunidad: primero los urgentes y, dentro de cada grupo, del más reciente al más antiguo. Admite `?page=1&limit=20` (máximo 50) y `?urgent=true` o `false`. `200`, `400`, `401`, `403`. |
| `POST` | `/api/notices` | Presidente de la comunidad | Publica `{ "title": "…", "body": "…", "isUrgent": false }` y devuelve `{ notice }`. `201`, `400`, `401`, `403`. |

Cada aviso devuelve `id`, `communityId`, `authorId`, `title` (hasta 120 caracteres), `body` (hasta 3000), `isUrgent` y `createdAt`. La comunidad sale siempre de la sesión: el cliente no puede elegirla ni leer avisos de otra finca.

**Permisos.** El middleware `requireCommunityRole` comprueba que el usuario es un vecino validado de una comunidad activa y que tiene el rol necesario. El rol de presidente se confirma con el `presidentId` de la comunidad, no solo con el campo `role` del usuario. Un vecino que intenta publicar recibe `403` antes de que se valide el aviso. El `POST` requiere `X-CSRF-Token`.

Si el presidente se da de baja y la comunidad se borra por no tener incidencias, sus avisos se borran con ella. Si la comunidad se archiva, se conservan.

## Incidencias y fotos:

| Método | Ruta | Quién | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/tickets` | Vecino validado o presidente | Crea una incidencia en su comunidad con `title`, `description`, `category` y una foto opcional en el campo `image`. `201`, `400`, `401`, `403`, `413`, `415`, `503`. |
| `GET` | `/api/tickets/:id/image` | Autor o presidente de la comunidad | Devuelve `{ url, expiresAt }` con una URL firmada y temporal de la foto. `200`, `401`, `403`, `404`, `503`. |
| `GET` | `/api/incidents` | Vecino validado o presidente | Lista las incidencias propias o, para presidencia, las de su comunidad. `200`, `401`, `403`. |
| `PATCH` | `/api/incidents/:id/status` | Presidente de la comunidad | Avanza el estado con `{ "status": "en_tramite" }` o `{ "status": "resuelta" }`. `200`, `400`, `401`, `403`, `404`, `409`. |
| `GET` | `/api/incidents/:id` | Autor o presidente de la comunidad | Devuelve `{ incident }` con sus datos y el hilo de mensajes completo en orden cronológico. `200`, `401`, `403`, `404`. |
| `GET` | `/api/incidents/:id/messages` | Autor o presidente de la comunidad | Devuelve `{ messages }` en orden cronológico. `200`, `401`, `403`, `404`. |
| `POST` | `/api/incidents/:id/messages` | Autor o presidente de la comunidad | Envía `{ "body": "…" }` (1 a 1000 caracteres) y devuelve `{ message }` con `id`, `senderId`, `senderRole`, `body` y `createdAt`. `201`, `400`, `401`, `403`, `404`, `409`. |

El `POST` requiere la cabecera `X-CSRF-Token`. Sin foto se puede enviar como JSON; con foto, como `multipart/form-data`. Las categorías son `ascensor`, `cerrajeria`, `electricidad`, `fontaneria`, `limpieza`, `zonas_comunes`, `seguridad` y `otros`. Toda incidencia nueva empieza en estado `pendiente` (los otros son `en_tramite` y `resuelta`), aunque el cliente envíe otro.

El cambio de estado también exige `X-CSRF-Token` y solo admite el paso siguiente: de `pendiente` a `en_tramite` y de ahí a `resuelta`. Si la incidencia ya ha cambiado o se intenta saltar un paso, devuelve `409` para que se actualice el listado.

**Chat privado.** Cada incidencia guarda su conversación dentro del propio documento, en el array `messages`. Solo participan el autor y el presidente de su comunidad: cualquier otro vecino, o el presidente de otra comunidad, recibe `403`. El servidor decide el `senderRole` (`resident` o `president`) según quién escribe; el cliente no puede enviarlo. Cada mensaje se añade con un `$push` atómico, y un hilo admite como máximo 500 mensajes (`409` al superarlo). La lectura obtiene la incidencia y su hilo en una sola consulta. El `POST` requiere `X-CSRF-Token`.

**Validación de la foto.** Solo se admite una imagen JPEG, PNG o WebP de hasta 5 MB. El servidor comprueba el tipo real leyendo los primeros bytes del archivo, no solo el `Content-Type` que envía el navegador. Un archivo mayor devuelve `413` y uno de otro tipo, `415`. La foto se procesa en memoria y nunca se guarda en el disco del servidor.

**Privacidad de las fotos.** Se suben a Cloudinary como JPEG con el tipo de entrega `authenticated` y un nombre aleatorio. Cloudinary no entrega esas imágenes sin una firma válida. Para verlas, la API genera con `private_download_url` una URL firmada que caduca a los `IMAGE_URL_TTL_SECONDS` segundos, y solo se la da al autor y al presidente. La respuesta lleva `Cache-Control: no-store`. Si el ticket no llega a guardarse, la foto se borra de Cloudinary.

Esta protección funciona en el plan gratuito de Cloudinary. Si la API arranca sin credenciales de Cloudinary, la subida queda desactivada: una incidencia con foto devuelve `503` y sin foto se crea con normalidad.

**Comprobación manual del acceso privado.** Con las credenciales en `.env`, crea una incidencia con foto y copia su `imageId`. Al abrir `https://res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/image/authenticated/<imageId>.jpg` sin firma, Cloudinary responde `401` y no muestra la imagen. La URL de `GET /api/tickets/:id/image` sí la muestra, pero deja de funcionar cuando pasa su plazo.


## Consultas vecinales:

| Método | Ruta | Quién | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/polls` | Presidente de la comunidad | Crea una consulta abierta con `{ "question": "…", "options": ["Sí", "No"], "closesAt": "2026-12-20T20:00:00Z" }`. `closesAt` es opcional. `201`, `400`, `401`, `403`. |
| `GET` | `/api/polls` | Vecino validado o presidente | Devuelve `{ polls }` con las consultas de su comunidad, de la más reciente a la más antigua. `200`, `401`, `403`. |
| `GET` | `/api/polls/:id` | Vecino validado o presidente | Devuelve `{ poll }`. `200`, `401`, `403`, `404`. |
| `PATCH` | `/api/polls/:id/close` | Presidente de la comunidad | Cierra la consulta y devuelve `{ poll }` con los resultados. `200`, `401`, `403`, `404`, `409`. |
| `POST` | `/api/polls/:id/votes` | Vecino con vivienda validada | Vota con `{ "optionId": "opcion-1" }` y devuelve `{ hasParticipated: true }`. `201`, `400`, `401`, `403`, `404`, `409`. |

Cada consulta devuelve `id`, `communityId`, `question`, `options` (`id` y `label`), `status` (`open` | `closed`), `closesAt`, `closedAt`, `createdAt`, `hasParticipated` (si la vivienda del usuario ya votó, o `null` si no tiene vivienda) y, solo cuando está cerrada, `results` (`id`, `label` y `count` por opción) y `totalVotes`. Mientras está abierta, `results` y `totalVotes` son `null`. Las peticiones que cambian datos requieren `X-CSRF-Token`.

**Ciclo de vida.** El presidente crea la consulta, que queda abierta al momento. Se cierra cuando el presidente la cierra a mano o cuando pasa su `closesAt`; el servidor lo comprueba en cada petición. Las opciones no se pueden cambiar después de crearla. Se puede crear una consulta de 2 a 10 opciones distintas, con una fecha de cierre futura y como mucho a un año vista.

El cierre por fecha se persiste al leer una consulta vencida antes de contar las papeletas. Cada voto realiza una escritura sobre la consulta dentro de su transacción: así se coordina con el cierre manual y por fecha. Si el cierre gana, el voto recibe `409` sin guardar participación ni papeleta; si el voto gana, el cierre espera a que se confirme y lo incluye en el recuento. Los resultados publicados no pueden recibir votos posteriores. Crear y cerrar también revalidan la presidencia y la comunidad activa dentro de una transacción para coordinarse con un traspaso o una baja.

**Un voto por vivienda.** Vota la vivienda, no la persona: hace falta una vivienda validada en la comunidad. El voto se guarda con `session.withTransaction` en dos colecciones:
- `participations` guarda **qué vivienda** ha votado, sin la opción. Su índice único `(pollId, dwellingId)` rechaza los votos duplicados, también los que llegan a la vez (`409`).
- `ballots` guarda **qué opción** se ha elegido, sin usuario ni vivienda. Su `_id` es un UUID aleatorio y no un `ObjectId`, que incluiría la hora y permitiría emparejarla con la participación.

Si cualquiera de las dos escrituras falla, la transacción revierte las dos. El índice único se crea al arrancar la API, antes de aceptar peticiones.

Se comprueba que la vivienda existe y pertenece a la comunidad y que la cuenta sigue validada y vinculada al votar. `hasParticipated` es `null` si no existe una vivienda válida. La coordinación incrementa versiones internas de la cuenta y la consulta sin actualizar sus fechas, para no añadir marcas de tiempo de voto a esos documentos.

**Privacidad.** Separar la participación de la papeleta reduce la vinculación directa, pero no garantiza el anonimato absoluto: en comunidades pequeñas, el recuento o el momento del voto pueden permitir deducciones. Por eso los resultados solo se muestran al cerrar la consulta. Un vecino de otra comunidad recibe `403` al consultar o votar.

## Estructura:

```
backend/
├── scripts/db-check.js        # comprobación de la conexión con Atlas
├── src/
│   ├── app.js                 # aplicación Express (middlewares y rutas)
│   ├── server.js              # conexión a la base de datos y arranque
│   ├── config/                # variables de entorno, conexión a MongoDB y Cloudinary
│   ├── controllers/           # lógica de cada endpoint
│   ├── middlewares/           # validación, errores, sesión, CSRF, subida de fotos y permisos por comunidad
│   ├── models/                # esquemas de Mongoose (User, Community, Dwelling, Invitation, Ticket, Notice)
│   ├── routes/                # definición de rutas
│   ├── utils/                 # contraseñas, JWT, cookies, tokens, viviendas, imágenes y AppError
│   └── validators/            # esquemas de Zod para validar peticiones
└── tests/                     # tests con Vitest, Supertest y mongodb-memory-server
```

## Modelos:

- **User:** `name`, `email` (único y en minúsculas), `passwordHash` (no se devuelve nunca), `role` (`president` | `resident`), `communityId` y `dwellingId`, `membershipStatus` (`none` | `pending` | `validated` | `rejected`) y `deletedAt` (fecha de eliminación de la cuenta o null). Cada vivienda puede estar vinculada a una sola cuenta.
- **Community:** `name`, `address`, `presidentId`.
- **Poll:** `communityId`, `authorId`, `question`, `options` (`id`, `label`), `status` (`open` | `closed`), `closesAt`, `closedAt` y `createdAt`/`updatedAt`. Índice por comunidad y fecha.
- **Participation:** `pollId` y `dwellingId`, sin la opción ni fechas. Índice único `(pollId, dwellingId)`.
- **Ballot:** `_id` (UUID aleatorio), `pollId` y `optionId`, sin usuario ni vivienda. Índice por consulta y opción.
- **Dwelling:** `communityId`, `floor` (0 = planta baja), `door`, `label` (`Bajo A`, `1º B`…). Índice único `(communityId, label)`.
- **Notice:** `communityId`, `authorId`, `title`, `body`, `isUrgent` (por defecto `false`) y `createdAt`/`updatedAt`. Índice por comunidad, urgencia y fecha.
- **Invitation:** `communityId` (única por comunidad), `tokenHash` (SHA-256), `createdBy`, `expiresAt` (índice TTL).
- **Ticket:** `communityId`, `authorId`, `title`, `description`, `category`, `status` (`pendiente` | `en_tramite` | `resuelta`), `imageId` (public_id de la foto en Cloudinary o null) y `messages` (`authorId`, `body`, `createdAt`). Índices por comunidad y estado, por autor y por autor de los mensajes.
