# Marco legal de Moravía.

![Seguridad](assets/seguridad.svg) [![Backend](assets/backend.svg)](../backend/README.md#datos-personales-rgpd)

Recogemos la normativa que tendría que cumplir Moravía para funcionar con comunidades reales, qué nos exige cada norma y cómo lo resolvemos en el código. La entrega es una demo académica con datos ficticios, pero hacemos el análisis como si fuéramos a lanzar el [piloto con diez comunidades](financiacion.md). Consultamos las fuentes el 4 de diciembre de 2026. No somos juristas: antes de abrir el servicio a comunidades reales, pediríamos una revisión profesional.


## Índice.

- [1. Normativa aplicable](#1-normativa-aplicable)
- [2. Protección de datos](#2-protección-de-datos)
- [3. Protocolo de derechos de los usuarios](#3-protocolo-de-derechos-de-los-usuarios)
- [4. Cookies y almacenamiento](#4-cookies-y-almacenamiento)
- [5. Accesibilidad web](#5-accesibilidad-web)
- [6. Propiedad intelectual](#6-propiedad-intelectual)
- [7. Páginas legales y plan de implementación](#7-páginas-legales-y-plan-de-implementación)
- [8. Fuentes](#8-fuentes)


## 1. Normativa aplicable.

Moravía guarda datos personales de los vecinos, se ofrece a través de una web y aloja contenido que escriben los usuarios, como las incidencias. Por eso nos afectan las normas de protección de datos, de servicios de la sociedad de la información, de accesibilidad y de propiedad intelectual.

| Norma | Por qué nos afecta | Qué nos exige | Aplicación en Moravía | Estado |
| --- | --- | --- | --- | --- |
| [RGPD](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32016R0679) (Reglamento UE 2016/679) | Tratamos nombre, correo, vivienda y comunidad de personas físicas. | Base jurídica, información transparente, derechos de los interesados, minimización y seguridad. | Política de privacidad, exportación en JSON, baja que sustituye los datos de la cuenta y contraseñas con bcrypt. Detalle en la [sección 2](#2-protección-de-datos). | Parcial |
| [LOPDGDD](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673) (Ley Orgánica 3/2018) | Adapta el RGPD en España. | Edad mínima de 14 años para consentir y deber de confidencialidad. | Fijaremos una edad mínima en los términos de uso. | Pendiente |
| [LSSI-CE](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758) (Ley 34/2002) | Moravía es un servicio de la sociedad de la información. | Datos identificativos del titular (art. 10), información sobre cookies (art. 22.2) y responsabilidad por contenidos alojados (art. 16). | Política de cookies y aviso de cookies. Falta el aviso legal con los datos del titular. | Parcial |
| [Reglamento de Servicios Digitales](https://eur-lex.europa.eu/eli/reg/2022/2065/oj/spa) (Reglamento UE 2022/2065) | Alojamos incidencias y mensajes escritos por los vecinos. | Un mecanismo para notificar contenido ilícito y retirarlo con diligencia (arts. 16 y 17). | Lo añadiremos con el módulo de incidencias. | Pendiente |
| [Ley de Propiedad Horizontal](https://www.boe.es/buscar/act.php?id=BOE-A-1960-10906) (Ley 49/1960) | Regula cómo toma acuerdos una comunidad de propietarios. | Los acuerdos se adoptan en junta de propietarios. | Las consultas de Moravía son orientativas y no sustituyen a la junta. Lo indican los términos de uso. | Cumplido |
| [WCAG 2.1](https://www.w3.org/TR/WCAG21/) (nivel AA) | Es la referencia técnica de accesibilidad web. Muchos de nuestros usuarios serán personas mayores. | Contenido perceptible, operable, comprensible y robusto. | Criterios seleccionados y estado actual en la [sección 5](#5-accesibilidad-web). | Parcial |
| [Ley 11/2023](https://www.boe.es/buscar/act.php?id=BOE-A-2023-11022) (accesibilidad de productos y servicios) | Transpone la Directiva europea de accesibilidad. | Requisitos de accesibilidad para determinados servicios, como el comercio electrónico. | Como microempresa estaríamos exentos, pero seguimos WCAG 2.1 AA de forma voluntaria. | No obligatoria |
| [Ley de Propiedad Intelectual](https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930) (Real Decreto Legislativo 1/1996) | Protege nuestro código y los recursos de terceros que usamos. | Respetar las licencias de librerías, fuentes e imágenes. | Inventario de licencias en la [sección 6](#6-propiedad-intelectual). | Parcial |

**Normas que hemos descartado:**

- **[Real Decreto 1112/2018](https://www.boe.es/buscar/act.php?id=BOE-A-2018-12699):** se aplica a las webs y aplicaciones del sector público, y Moravía es un servicio privado.
- **PCI-DSS y normativa de pagos:** el MVP no cobra a través de la aplicación.
- **Normativa de datos de salud:** no pedimos datos de salud. Como las incidencias son texto libre, los términos de uso pedirán no incluir datos sensibles.
- **Inscripción de ficheros en la AEPD:** el RGPD eliminó esa obligación. En su lugar se lleva un registro de actividades de tratamiento ([sección 2.2](#22-registro-de-actividades-de-tratamiento)).
- **Permisos o licencias para operar:** la LSSI no exige autorización previa para prestar servicios de la sociedad de la información.


## 2. Protección de datos.

### 2.1. Quién es responsable de los datos:

La AEPD considera que **la comunidad de propietarios es la responsable** del tratamiento de los datos de los vecinos, y que quien le presta un servicio de gestión actúa como **encargado** ([AEPD, comunidades de propietarios](https://www.aepd.es/preguntas-frecuentes/9-comunidades-de-propietarios/FAQ-0902-cuales-son-las-principales-obligaciones)). Aplicado a Moravía:

| Situación | Responsable | Encargado | Consecuencia práctica |
| --- | --- | --- | --- |
| Demo académica | El equipo de Moravía | — | Atendemos directamente cualquier solicitud sobre los datos de prueba. |
| Servicio con comunidades reales | Cada comunidad, representada por su presidente | Moravía | Firmaríamos con cada comunidad un contrato de encargo de tratamiento (art. 28 RGPD). |
| Cuentas de usuario antes de unirse a una comunidad | Moravía | — | Somos responsables de las cuentas que todavía no pertenecen a ninguna comunidad. |

El RGPD solo exige un Delegado de Protección de Datos cuando hay observación sistemática a gran escala o datos sensibles a gran escala (art. 37). Moravía no cumple esos supuestos, así que no designaríamos uno, pero sí publicaríamos un correo de contacto para cuestiones de privacidad.

### 2.2. Registro de actividades de tratamiento

| Tratamiento | Datos | Base jurídica | Conservación |
| --- | --- | --- | --- |
| Cuenta de usuario | Nombre, correo y hash de la contraseña. | Ejecución del contrato de uso (art. 6.1.b RGPD). | Mientras la cuenta esté activa. Al darse de baja, se sustituyen sus datos por valores genéricos. |
| Pertenencia a una comunidad | Comunidad, vivienda, rol y estado de la solicitud. | Ejecución del contrato y gestión de la comunidad. | Mientras la persona pertenezca a la comunidad. Si el presidente rechaza la solicitud, se desvinculan la comunidad y la vivienda. |
| Invitaciones | Hash SHA-256 del token, comunidad, autor y caducidad. | Interés legítimo de la comunidad en incorporar vecinos. | 48 horas. Un índice TTL de MongoDB las borra al caducar. |
| Incidencias y mensajes | Título, descripción, categoría, estado, mensajes y, más adelante, una foto. | Gestión de la comunidad. | Mientras exista la comunidad. Si el autor se da de baja, se conservan y siguen apuntando a su cuenta, que queda con datos genéricos. |
| Sesión y protección CSRF | Identificador del usuario dentro del token firmado. | Necesario para prestar el servicio. | 24 horas o hasta cerrar sesión. |

Moravía no guarda direcciones IP ni registros de acceso propios. Los proveedores de alojamiento sí reciben la IP para poder servir las peticiones.


### 2.3. Medidas de seguridad:

El artículo 32 del RGPD pide medidas adecuadas al riesgo. Estas son las que ya tenemos en la API:

- **Contraseñas:** se guardan con bcrypt (12 rondas por defecto) y nunca se devuelven en las respuestas. Limitamos la contraseña a 72 bytes, que es lo máximo que bcrypt tiene en cuenta.
- **Sesión:** un JWT firmado en una cookie `HttpOnly`, que JavaScript no puede leer. La cookie se marca `Secure` en producción.
- **CSRF:** cada operación que cambia datos necesita el token de la cabecera `X-CSRF-Token`.
- **Inicio de sesión:** si el correo no existe, se calcula igualmente un hash de relleno con bcrypt. Así se reduce la diferencia de tiempo entre un correo registrado y uno que no lo está, aunque no garantiza que las respuestas tarden exactamente lo mismo.
- **Validación:** todas las entradas pasan por esquemas Zod antes de llegar a la base de datos.
- **Integridad:** la baja, el traspaso de presidencia y la creación de comunidades se hacen en transacciones de MongoDB.
- **Secretos:** las credenciales están en `.env`, que no se sube al repositorio, y la API no arranca si `JWT_SECRET` tiene menos de 32 caracteres.
- **Base de datos:** Atlas solo acepta conexiones desde las IP autorizadas.

Queda pendiente servir la aplicación por **HTTPS** en el despliegue ([#4](https://github.com/Lmrocio/Moravia/issues/4)). Si hubiera una brecha de seguridad, la notificaríamos a la autoridad de control en un máximo de 72 horas (art. 33 RGPD) o, como encargados, avisaríamos sin dilación a la comunidad responsable.


### 2.4. Proveedores con acceso a los datos:

| Proveedor | Uso | Datos a los que accede | Qué haremos antes del piloto |
| --- | --- | --- | --- |
| MongoDB Atlas | Base de datos | Todos los datos de la aplicación. | Elegir una región de la Unión Europea y aceptar su acuerdo de tratamiento de datos. |
| Render | API | Peticiones a la API y direcciones IP. | Elegir una región europea y revisar su acuerdo de tratamiento de datos. |
| Vercel | Frontend | Direcciones IP de quienes visitan la web. | Revisar su acuerdo de tratamiento de datos. |
| Cloudinary (previsto) | Fotos de incidencias | Imágenes subidas por los vecinos. | Comprobar que solo puedan abrirlas las personas con acceso a la incidencia. |
| Resend (previsto) | Correo transaccional | Correo y nombre del destinatario. | Revisar su acuerdo de tratamiento de datos. |
| Google Fonts | Tipografías | Dirección IP del visitante. | Dejar de usarlo y servir las fuentes desde nuestro dominio ([sección 4](#4-cookies-y-almacenamiento)). |

Si alguno de estos proveedores trata datos fuera del Espacio Económico Europeo, comprobaremos la garantía que usa para la transferencia internacional (capítulo V del RGPD) y la indicaremos en la política de privacidad.


### 2.5. Aceptación de las políticas y menores:

El formulario de registro incluye una casilla obligatoria para aceptar los términos y confirmar la lectura de las políticas. La API rechaza el alta si `acceptPolicies` no es `true`. Para la cuenta, la base jurídica es el contrato y no el consentimiento, así que la casilla sirve para que el usuario acepte los términos y quede informado.

Nos falta poder demostrar qué versión aceptó cada usuario y cuándo. Guardaremos la fecha de aceptación y la versión de los textos en el usuario.

En España, un menor solo puede consentir el tratamiento de sus datos a partir de los 14 años ([AEPD, consentimiento de menores](https://www.aepd.es/preguntas-frecuentes/10-menores-y-educacion/FAQ-1001-cual-es-la-edad-para-que-los-menores-puedan-prestar-consentimiento-para-tratar-sus-datos-personales)). Moravía está pensada para propietarios e inquilinos, así que los términos de uso pedirán ser mayor de edad para registrarse.


## 3. Protocolo de derechos de los usuarios.

### 3.1. Cómo se ejerce cada derecho:

| Derecho | Artículo del RGPD | Cómo se ejerce en Moravía | Estado |
| --- | --- | --- | --- |
| Acceso | 15 | `GET /api/users/me/export` descarga un JSON con la cuenta, la comunidad, la vivienda y las incidencias y mensajes propios. | Implementado |
| Rectificación | 16 | Todavía no hay una vía en la aplicación ni un canal publicado. Añadiremos `PATCH /api/users/me` para cambiar el nombre y un cambio de correo con verificación. La vivienda depende de la validación del presidente. | Pendiente |
| Supresión | 17 | `DELETE /api/users/me`, confirmando la contraseña. Explicado en el [apartado 3.3](#33-qué-ocurre-al-borrar-una-cuenta). | Implementado |
| Portabilidad | 20 | La misma exportación en JSON, un formato estructurado y de lectura mecánica. | Implementado |
| Limitación y oposición | 18 y 21 | Se atenderán caso por caso a través del correo de privacidad, cuando se publique. | Pendiente |
| Reclamación | 77 | Ante la [Agencia Española de Protección de Datos](https://www.aepd.es/). Lo indica la política de privacidad. | Informado |


### 3.2. Pasos para atender una solicitud:

**Canal disponible hoy:** solo la propia aplicación, con la exportación de datos y la baja de la cuenta. El correo de contacto de privacidad está pendiente ([sección 7.2](#72-lo-que-falta)). Mientras no exista, los derechos que no tienen una función en la aplicación no se pueden ejercer por una vía publicada. Los pasos siguientes describen el procedimiento previsto cuando ese correo esté disponible.

1. **Recepción.** La solicitud llega desde la aplicación (exportación o baja) o, cuando se publique, por el correo de contacto de privacidad.
2. **Identidad.** En la aplicación, la sesión identifica a la persona, y la baja además pide la contraseña. Por correo, solo respondemos si el mensaje sale de la dirección asociada a la cuenta.
3. **Reparto de papeles.** Si la solicitud afecta a datos de una comunidad real, se la trasladamos a la comunidad, que es la responsable, y la ayudamos a responder.
4. **Plazo.** Respondemos sin dilación y como máximo en un mes. Si la solicitud es compleja, el plazo se puede ampliar dos meses más, avisando dentro del primer mes (art. 12.3 RGPD).
5. **Respuesta.** Ejecutamos el cambio o explicamos por qué no procede, y recordamos el derecho a reclamar ante la AEPD.
6. **Registro.** Anotamos la fecha, el derecho ejercido y la respuesta para poder demostrar que la atendimos.

Las solicitudes desde la aplicación se resuelven al momento y no hace falta registrarlas a mano.


### 3.3. Qué ocurre al borrar una cuenta:

- **Vecino:** se sustituyen el nombre, el correo y la contraseña por valores genéricos, se desvincula de la comunidad y de la vivienda y se guarda la fecha de baja. El correo pasa a una dirección aleatoria del dominio reservado `moravia.invalid`, que no se puede usar para registrarse.
- **Presidente con vecinos:** debe ceder antes la presidencia a un vecino validado con `POST /api/users/me/presidency/transfer`.
- **Presidente sin vecinos validados:** se borra la invitación y se cancelan las solicitudes pendientes. Si la comunidad tiene incidencias, se archiva para conservar el historial; si no, se borran la comunidad y sus viviendas.
- **Incidencias:** se conservan en el historial de la comunidad y siguen apuntando a la cuenta, que ya solo muestra «Usuario eliminado». No las consideramos completamente anonimizadas: el texto de la incidencia o el contexto, como la vivienda que se menciona, todavía podrían permitir identificar al autor.


## 4. Cookies y almacenamiento.

### 4.1. Inventario:

| Nombre | Tipo | Para qué sirve | Cuándo se crea | Duración | ¿Necesita consentimiento? |
| --- | --- | --- | --- | --- | --- |
| `moravia_token` | Cookie propia, `HttpOnly` | Mantiene la sesión iniciada. | Al iniciar sesión o crear una cuenta. | 24 horas o hasta cerrar sesión. | No, es técnica. |
| `moravia_csrf` | Cookie propia, `HttpOnly` | Protege las operaciones que cambian datos. | Cuando el navegador pide un token en `GET /api/auth/csrf`, incluso antes del alta. | 24 horas o hasta pedir otro token. | No, es técnica. |
| `moravia-cookie-notice` | `localStorage` | Recuerda que la persona ya vio el aviso de cookies. | Al pulsar «Aceptar técnicas». | Hasta que se borre el almacenamiento del navegador. | No, guarda una preferencia pedida por el usuario. |
| Invitación de prueba | `sessionStorage` | Conserva la invitación durante la demo. | Al usar la demo sin servidor. | Hasta cerrar la pestaña. | No, es técnica. |

La API establece las dos cookies con la ruta `/` y los ajustes `COOKIE_SECURE` y `COOKIE_SAMESITE`. La duración se configura con `JWT_EXPIRES_IN_HOURS`. Moravía **no usa cookies de publicidad ni de analítica**.

### 4.2. Por qué no pedimos consentimiento:

La LSSI obliga a informar y pedir consentimiento antes de usar cookies (art. 22.2), pero excluye las técnicas, como las que mantienen la sesión o protegen un formulario ([AEPD, guía sobre el uso de las cookies](https://www.aepd.es/guias/guia-cookies.pdf)). Todas las cookies de Moravía son de ese tipo. Por eso el aviso solo informa y su botón no activa nada nuevo. No ofrecemos «Rechazar» porque no hay cookies opcionales que rechazar.

Si en el futuro añadimos analítica o cualquier cookie no técnica, cambiaremos el aviso: no la cargaremos hasta que el usuario la acepte, y rechazar será tan fácil como aceptar.

### 4.3. Riesgo pendiente con Google Fonts:

`frontend/src/styles.css` carga DM Sans y DM Serif Display desde los servidores de Google. Cada visita envía así la dirección IP del usuario a Google, aunque no se cree ninguna cookie. Un tribunal de Múnich consideró ilícita esta transmisión sin consentimiento en una sentencia de enero de 2022. Las dos fuentes tienen licencia libre, así que las serviremos desde nuestro propio dominio y quitaremos el `@import`.


## 5. Accesibilidad web.

### 5.1. Criterios seleccionados:

Tomamos como referencia **WCAG 2.1 nivel AA**. Muchos presidentes y vecinos son personas mayores, con más probabilidad de tener baja visión, menos precisión con el ratón o la pantalla táctil y menos costumbre de usar aplicaciones. Por eso damos prioridad a estos criterios:

| Criterio | Nivel | Qué exige | Cómo lo aplicamos |
| --- | --- | --- | --- |
| 1.4.3 Contraste mínimo | AA | 4,5:1 para el texto normal y 3:1 para el texto grande. | Todos los textos informativos, incluidos los secundarios y las ayudas de los formularios. Pendiente: cuatro colores no llegan ([apartado 5.2](#52-estado-actual-y-correcciones)). |
| 1.4.11 Contraste no textual | AA | 3:1 para los bordes de los campos, los iconos y los indicadores de foco. | Bordes de los campos y anillo de foco. Pendiente: el anillo de foco actual no llega a 3:1. |
| 1.4.4 Cambio de tamaño del texto | AA | El texto se puede ampliar al 200 % sin perder contenido. | Comprobaremos la aplicación con el zoom del navegador al 200 %. |
| 1.4.10 Reajuste | AA | Sin desplazamiento horizontal con 320 px de ancho. | Diseño *mobile-first* con una columna en móvil. |
| 1.4.12 Espaciado del texto | AA | El contenido no se corta si se aumenta el espaciado. | Interlineado de al menos 1,5 en los textos largos. |
| 2.1.1 Teclado | A | Todo se puede usar con el teclado. | Usamos botones y enlaces nativos de HTML, sin `div` clicables. |
| 2.4.7 Foco visible | AA | Siempre se ve qué elemento tiene el foco. | Pendiente: los campos tienen un anillo de foco poco visible, y en botones y enlaces aún hay que revisarlo ([apartado 5.2](#52-estado-actual-y-correcciones)). |
| 1.3.1 Información y relaciones | A | La estructura se transmite con el código. | HTML semántico: `header`, `main`, `nav`, `article`, encabezados en orden y `label` en cada campo. |
| 3.3.1 y 3.3.2 Errores y etiquetas | A | Etiquetas visibles y errores descritos con texto. | Mensajes en `role="alert"` que explican cómo corregir el dato. |
| 1.1.1 Contenido no textual | A | Alternativa textual para las imágenes con significado. | El QR tiene el título «Código QR de invitación» y el enlace se muestra también como texto. |
| 3.1.1 Idioma de la página | A | El idioma está declarado. | `<html lang="es">` en `frontend/index.html`. |
| 4.1.2 Nombre, función y valor | A | Los controles tienen un nombre accesible. | `aria-label` en los botones que no se entienden solos, como «Aprobar a…» y «Denegar a…». |

Además, aunque sean criterios de nivel AAA, nos fijamos un tamaño mínimo de **16 px** para el texto normal y **44 × 44 px** para los botones y enlaces táctiles (2.5.5).

### 5.2. Estado actual y correcciones:

Medimos el contraste de los colores de `frontend/src/styles.css` con la fórmula de las WCAG:

| Uso | Colores | Contraste | Resultado |
| --- | --- | --- | --- |
| Texto principal | `#24352e` sobre `#f8f8f3` | 12,14:1 | Cumple |
| Botón principal | `#ffffff` sobre `#476949` | 6,20:1 | Cumple |
| Texto secundario (`.muted`) | `#748278` sobre `#ffffff` | 4,03:1 | No cumple |
| Antetítulos (`.eyebrow`) | `#789163` sobre `#ffffff` | 3,48:1 | No cumple |
| Ayudas de formulario (`.hint`) | `#89968c` sobre `#ffffff` | 3,09:1 | No cumple |
| Texto de ejemplo de los campos | `#a6b0a4` sobre `#fbfcf9` | 2,18:1 | No cumple |
| Anillo de foco de los campos | `#dce9d3` alrededor del campo | Muy bajo | No cumple |
| Foco de botones y enlaces | Sin estilo propio | Sin medir | Pendiente de revisar |

Correcciones previstas:

- Oscurecer los cuatro textos que no llegan a 4,5:1.
- Sustituir el anillo de foco por un contorno de al menos 3:1, también en botones y enlaces.
- Subir los textos de 10 a 13 px (hay 13 reglas con esos tamaños) a un mínimo de 14 px, y el texto normal a 16 px.
- Revisar la aplicación con el teclado, con un lector de pantalla (NVDA o VoiceOver) y con [WAVE](https://wave.webaim.org/) antes de la entrega.


## 6. Propiedad intelectual.

### 6.1. Nuestro código y nuestros diseños:

El código, los diseños de Figma y la documentación son obra de los dos miembros del equipo, que compartimos sus derechos. Aún no hemos elegido una licencia para el repositorio. Sin licencia, nadie puede reutilizar el código sin nuestro permiso. Decidiremos antes de la entrega si lo publicamos con una licencia libre, como la MIT.

Los iconos de `docs/assets` son SVG propios del repositorio y no incorporan imágenes ni recursos de terceros.

### 6.2. Recursos de terceros:

| Recurso | Uso | Licencia | Obligación |
| --- | --- | --- | --- |
| React, React DOM, Vite, Express, Mongoose, cookie-parser, cors, jsonwebtoken, Zod | Aplicación | MIT | Mantener el aviso de copyright, que ya va incluido en `node_modules`. |
| bcryptjs | Hash de contraseñas | BSD-3-Clause | Mantener el aviso de copyright. |
| dotenv | Configuración | BSD-2-Clause | Mantener el aviso de copyright. |
| qrcode.react | Dibujo del QR | ISC | Mantener el aviso de copyright. |
| Vitest, Supertest, mongodb-memory-server, Testing Library, jsdom | Pruebas, no se distribuyen | MIT | Ninguna adicional. |
| DM Sans y DM Serif Display | Tipografías | SIL Open Font License 1.1 | Se pueden usar y alojar libremente. No se pueden vender por separado. |

Hemos comprobado las licencias en el `package.json` de cada dependencia directa. Todas son licencias permisivas compatibles con un uso comercial.

### 6.3. Contenido de los usuarios y servicios externos:

- Los vecinos conservan los derechos sobre lo que escriben y las fotos que suben. Al publicarlo, permiten que Moravía lo muestre a los miembros de su comunidad. Los términos de uso deberán indicarlo.
- Para las incidencias, los términos prohibirán subir contenido de terceros sin permiso. Además, el mecanismo de notificación del [Reglamento de Servicios Digitales](#1-normativa-aplicable) permitirá pedir la retirada de contenido ilícito.
- Todavía no usamos APIs externas. Antes de integrar Cloudinary o Resend, revisaremos sus términos de servicio.


## 7. Páginas legales y plan de implementación.

### 7.1. Lo que ya está implementado:

| Elemento | Dónde | Contenido |
| --- | --- | --- |
| Política de privacidad | [`/legal/privacidad`](../frontend/src/Legal.jsx) | Datos que guardamos, cómo se usan, derechos y aviso de demo académica. |
| Política de cookies | [`/legal/cookies`](../frontend/src/Legal.jsx) | Cookies técnicas, qué hace el aviso y cómo borrar el almacenamiento. |
| Términos de uso | [`/legal/terminos`](../frontend/src/Legal.jsx) | Uso de la demo, acceso a la comunidad, uso de la cuenta y alcance de Moravía. |
| Aviso de cookies | `CookieNotice` en `frontend/src/Legal.jsx` | Se muestra en la primera visita y enlaza a la política de cookies. |
| Casilla de aceptación | `PolicyAcceptance` y `acceptPolicies` en la API | Obligatoria en los dos registros, el normal y el de invitación. |
| Exportación de datos | `GET /api/users/me/export` | Descarga `moravia-mis-datos-AAAA-MM-DD.json`. |
| Baja de cuenta | `DELETE /api/users/me` | Sustituye los datos de la cuenta tras confirmar la contraseña. |

### 7.2. Lo que falta:

| Tarea | Norma | Responsable | Prioridad |
| --- | --- | --- | --- |
| Completar la política de privacidad con el responsable, la base jurídica, los plazos de conservación, los proveedores y el contacto. | RGPD, art. 13 | Rocío | Alta |
| Crear `/legal/aviso-legal` con los datos identificativos del titular. | LSSI, art. 10 | Rocío | Alta |
| Servir las fuentes desde nuestro dominio. | RGPD | Rocío | Alta |
| Corregir el contraste, el foco visible y los tamaños de texto. | WCAG 2.1 AA | Rocío | Alta |
| Servir la aplicación por HTTPS con `COOKIE_SECURE=true`. | RGPD, art. 32 | Pablo | Alta |
| Guardar la fecha y la versión de los textos aceptados en el registro. | RGPD, art. 7 | Pablo | Media |
| Añadir `PATCH /api/users/me` para la rectificación. | RGPD, art. 16 | Pablo | Media |
| Elegir regiones europeas en Atlas y Render y revisar los acuerdos de tratamiento de los proveedores. | RGPD, arts. 28 y 44 | Pablo | Media |
| Añadir la edad mínima y la prohibición de datos sensibles en los términos de uso. | LOPDGDD, art. 7 | Rocío | Media |
| Permitir notificar contenido ilícito en las incidencias. | Reglamento de Servicios Digitales, art. 16 | Pablo y Rocío | Con el módulo de incidencias |
| Elegir la licencia del repositorio. | Ley de Propiedad Intelectual | Pablo y Rocío | Baja |


## 8. Fuentes.

- [Reglamento (UE) 2016/679, RGPD](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32016R0679)
- [Ley Orgánica 3/2018, LOPDGDD](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673)
- [Ley 34/2002, LSSI-CE](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758)
- [Reglamento (UE) 2022/2065, de Servicios Digitales](https://eur-lex.europa.eu/eli/reg/2022/2065/oj/spa)
- [Ley 49/1960, de Propiedad Horizontal](https://www.boe.es/buscar/act.php?id=BOE-A-1960-10906)
- [Real Decreto Legislativo 1/1996, Ley de Propiedad Intelectual](https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930)
- [Ley 11/2023, de accesibilidad de determinados productos y servicios](https://www.boe.es/buscar/act.php?id=BOE-A-2023-11022)
- [Real Decreto 1112/2018, de accesibilidad del sector público](https://www.boe.es/buscar/act.php?id=BOE-A-2018-12699)
- [W3C, WCAG 2.1](https://www.w3.org/TR/WCAG21/) y [explicación del criterio 1.4.3](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum)
- [AEPD, guía sobre el uso de las cookies](https://www.aepd.es/guias/guia-cookies.pdf)
- [AEPD, obligaciones de las comunidades de propietarios](https://www.aepd.es/preguntas-frecuentes/9-comunidades-de-propietarios/FAQ-0902-cuales-son-las-principales-obligaciones)
- [AEPD, plazo para responder a los derechos](https://www.aepd.es/preguntas-frecuentes/1-tus-derechos/2-tus-derechos-de-proteccion-de-datos)
- [AEPD, edad para consentir el tratamiento de datos](https://www.aepd.es/preguntas-frecuentes/10-menores-y-educacion/FAQ-1001-cual-es-la-edad-para-que-los-menores-puedan-prestar-consentimiento-para-tratar-sus-datos-personales)
- [Comité Europeo de Protección de Datos, derechos de los interesados](https://www.edpb.europa.eu/sme/be-compliant/respect-individuals-rights_es)