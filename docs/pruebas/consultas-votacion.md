# Pruebas de consultas y votación — issue #27

Validación realizada el 13 de diciembre de 2026 sobre la rama de la issue #27, integrada con `develop` (`3c9d893`).

## Criterios de aceptación

| Requisito                                                                                  | Implementación                                                                                                                                     | Comprobación                                                                               |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Explicar participación por vivienda y separación del voto, sin prometer anonimato absoluto | Aviso en el listado y el detalle; participación sin opción y papeleta sin usuario ni vivienda                                                      | Pruebas de componentes, API y navegador                                                    |
| Seleccionar una opción y bloquear duplicados por vivienda                                  | Confirmación del servidor, controles deshabilitados si `hasParticipated` es `true` o no hay vivienda válida; índice único y transacción en backend | Duplicados secuenciales y concurrentes, actualización tras `409`, vivienda ajena rechazada |
| Mostrar números y porcentajes solo al cerrar                                               | `results` y `totalVotes` nulos mientras está abierta; total y barras con porcentajes redondeados al cerrar; estado sin respuestas                  | API y componentes; tres votos reales, cierre, recuento 2/1/0 y porcentajes 67/33/0         |

La integración adapta `question` del contrato del backend al título de la vista. Incluye creación por presidencia, entre 2 y 10 opciones, fecha opcional, confirmación de cierre, actualización manual, estados vacío/cargando/error, reintento y tratamiento de pérdida de permisos. La presidencia sin vivienda puede crear y cerrar, pero no votar.

## Corrección del backend de la PR #67

La lectura de una consulta dentro de una transacción no impedía que un cierre concurrente se confirmase antes del voto. La prueba de regresión reproduce ese orden: detiene el voto después de la lectura, confirma el cierre y después lo libera. Antes de la corrección recibía `201` con el cierre ya confirmado; ahora recibe `409` y no queda ningún registro.

El voto escribe la versión de la consulta en la misma transacción que la participación y la papeleta. El cierre manual y el cierre por fecha escriben ese documento antes de publicar resultados. Se prueban ambos órdenes: cierre primero (voto rechazado) y voto primero (el cierre espera y cuenta el voto), también con vencimiento por fecha. Las versiones no añaden fechas de voto al perfil ni a la consulta. También se revalida la presidencia dentro de las operaciones de creación y cierre y se comprueba la vivienda real al leer y votar.

## Comprobaciones automáticas

- `npm --prefix frontend test -- --reporter=dot`: **54 pruebas**, 9 archivos.
- `npm --prefix backend test -- --reporter=dot`: **146 pruebas**, 10 archivos; 20 pruebas de consultas.
- `npm run lint`: correcto.
- `npm --prefix frontend run build`: correcto; aviso existente de paquete principal superior a 500 kB.
- Prettier sobre los archivos de código cambiados: correcto. El chequeo global arrastra archivos sin formatear en `develop`; no se reformatean partes ajenas a esta issue.
- `npm ci` en raíz, frontend y backend: correcto. Se completa el lockfile del backend que omitía dependencias opcionales/peer necesarias para la instalación reproducible.

Las pruebas nuevas cubren contrato real, voto confirmado, conflictos, resultados al actualizar, creación/cierre, formulario y borradores, comunidad ajena, respuestas tardías de sesiones anteriores y retirada de acceso. El backend conserva las pruebas de rollback de ambas escrituras, CSRF, permisos y duplicados y añade las regresiones de concurrencia y presidencia.

## Comprobación en navegador con API real

Microsoft Edge sin interfaz, build de producción y Express con MongoDB temporal en réplica. Sesiones independientes, cookies y CSRF reales, datos ficticios. El script local está en `oculto/issue27-e2e.mjs` y las capturas e informe en `oculto/issue27-evidence/` (artefactos locales ignorados por Git).

1. Presidencia crea una consulta de tres opciones. No tiene vivienda: puede gestionarla, pero las respuestas están deshabilitadas y se explica el motivo.
2. Ana selecciona una opción. Se simula un fallo de red antes de enviar: se conserva la selección y el reintento funciona. Actualizar conserva el bloqueo de la vivienda y un segundo POST recibe `409`.
3. Luis envía dos votos simultáneos con el mismo token CSRF: uno recibe `201` y otro `409`. Marta vota desde otra vivienda. Solo hay tres participaciones y tres papeletas.
4. Antes del cierre, los miembros no reciben ni ven resultados. Otra comunidad no puede consultar ni votar y un vecino no puede cerrar (`403`).
5. Presidencia confirma el cierre. Ambos roles ven tres respuestas y los porcentajes; desaparece la selección de opciones. El recuento permanece estable.
6. Otra consulta se crea con fecha local. Se adelanta su vencimiento en la base de pruebas; al actualizar se persiste el cierre, aparece el estado sin respuestas y se rechazan votos tardíos.
7. Se traspasa la presidencia mientras el formulario anterior sigue abierto. Publicar es rechazado y la sesión antigua pierde las acciones de gestión, sin crear la consulta.
8. Formulario, listado, consulta abierta y resultados se comprueban a **390, 820 y 1440 px**, sin desbordamientos. No hay errores JavaScript.

Para repetir manualmente, usar una comunidad con presidencia y dos vecinos aprobados en viviendas distintas. Crear una consulta, votar y actualizar desde ambos navegadores, comprobar la ausencia de recuentos, cerrarla desde presidencia y actualizar para ver los agregados. Repetir con fecha y sin votos. Los porcentajes se redondean por opción y pueden no sumar exactamente 100 %.

## Integración

El primer `pull` de `develop` produjo un conflicto en `frontend/src/App.jsx`: ambas ramas añadían módulos al panel. Se resolvió conservando incidencias y consultas bajo el requisito de sesión y comunidad validadas. No se mezclan las ramas todavía pendientes de las issues #22 y #24.
