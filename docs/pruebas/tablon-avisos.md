# Comprobación del tablón comunal — issue 24

Revisión realizada el 13 de diciembre de 2026 con datos ficticios. El tablón está conectado a la API de la issue 23 e integrado en el panel existente de vecino y presidencia.

## Criterios de aceptación

| Criterio | Implementación y comprobación |
| --- | --- |
| Tarjetas oficiales legibles | Título, cuerpo con saltos de línea, fecha española y distintivo de Presidencia. Sin comentarios públicos. |
| Avisos urgentes destacados | Etiqueta Urgente, borde y fondo de advertencia. Primero los urgentes; dentro de cada grupo, fecha descendente y desempate estable por identificador. |
| Formulario exclusivo de presidencia | Oculto a vecinos. Campos etiquetados, foco en el primer error, límites visibles de 120 y 3.000 caracteres, confirmación sin recargar y borrador conservado ante un fallo. La API decide el permiso real. |
| Estado vacío amigable | Se muestra solo después de una respuesta correcta sin avisos; carga, error y acceso revocado tienen estados propios. |
| Diseño responsive | Una columna en móvil y dos a partir de 768 px. Comprobados feed y formulario a 390, 820 y 1.440 px, incluidos textos largos y avisos urgentes. |

## Integración y cambios de backend

- El cliente consume `{ notices, pagination }`, carga veinte avisos por página y permite consultar todas las páginas sin duplicar identificadores. Actualizar reinicia el listado; un error al cargar más conserva las tarjetas ya disponibles.
- Las respuestas tardías de peticiones anteriores no sustituyen el contenido de otra comunidad o una carga más reciente. Al perder el permiso de lectura se retira el historial.
- `POST /api/notices` usa las cookies y el token CSRF de la aplicación. La confirmación del POST se conserva aunque falle la recarga posterior del feed.
- El backend revalida la presidencia y la comunidad activa al guardar mediante una transacción coordinada con traspasos y bajas. Se prueba el cambio de permiso entre el middleware y el guardado.
- La exportación de datos incluye los avisos propios y excluye los de otras personas. El lockfile del backend se ha reparado para que `npm ci` funcione.

## Validación

- 58 pruebas del frontend y 143 del backend superadas.
- ESLint y compilación de producción correctos. Los archivos de código modificados pasan Prettier; el chequeo global mantiene problemas de formato previos de `develop`.
- Microsoft Edge sin interfaz con el frontend compilado, Express y MongoDB con replica set local temporal: paginación real de 23 avisos, prioridad de urgentes, publicación y confirmación con cookies y CSRF, borrador tras fallo de red, aislamiento entre comunidades, rechazo de publicación al vecino, exportación propia y rechazo tras un traspaso real de presidencia.
- Ambos roles y el formulario se comprobaron a 390, 820 y 1.440 px sin desbordamiento horizontal. También se verificó el estado vacío. Sin errores JavaScript en las sesiones.

Las capturas y el resultado de navegador quedan como evidencias locales en `oculto/issue24-evidence/`, fuera del repositorio. Vite mantiene el aviso del paquete principal superior a 500 kB.

## Cómo reproducir el recorrido

1. Instalar con `npm ci` en la raíz, `backend` y `frontend`. Configurar una base de pruebas y arrancar la API y Vite según sus README.
2. Crear una comunidad desde presidencia e incorporar un vecino mediante la invitación. Validarlo y mantener ambas sesiones en navegadores o contextos separados.
3. Como presidencia, publicar un aviso normal y otro urgente. Deben aparecer inmediatamente tras su confirmación. Al actualizar desde el vecino deben mostrarse las mismas tarjetas, con autoría oficial y fecha, sin formulario ni comentarios públicos.
4. Publicar más de veinte avisos y pulsar **Cargar más avisos** hasta consultar todos. Los urgentes deben seguir delante y no deben repetirse tarjetas. Actualizar vuelve a la primera página.
5. Interrumpir la conexión antes de publicar: el borrador debe mantenerse y permitir reintentar. Interrumpir la carga de la siguiente página debe conservar los avisos anteriores.
6. Comprobar ambos roles en móvil, tableta y escritorio, usando textos largos. Probar también el estado de una comunidad sin avisos.
7. El servidor debe devolver `403` si un vecino intenta publicar. Tras ceder la presidencia, la sesión antigua debe perder la capacidad de publicar aunque hubiera dejado el formulario abierto.
8. Consultar la exportación de la cuenta que publicó: solo debe contener sus avisos. Un miembro de otra comunidad no puede acceder a los comunicados de esta finca.

## Integración con develop

El pull inicial encontró conflictos en `frontend/src/App.jsx` y `frontend/src/App.test.jsx`. Se conservaron tanto el tablón como las vistas de incidencias y las pruebas de ambas funcionalidades. La comprobación final volvió a descargar `develop` y confirmó que su commit `3c9d893` ya está integrado. La simulación final de fusión se comprueba antes del push; cualquier avance posterior de `develop` requerirá volver a contrastar las ramas.
