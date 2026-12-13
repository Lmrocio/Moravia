# Comprobación del chat privado de incidencias — issue 22

Revisión realizada el 13 de diciembre de 2026 con datos ficticios. El componente se integra en el detalle del vecino, en la confirmación de una incidencia nueva y en el detalle del panel de presidencia.

## Criterios de aceptación

| Criterio de la issue | Implementación y comprobación |
| --- | --- |
| Conversación responsive y colores por rol | Burbujas de vecino y presidencia con colores estables desde ambas sesiones; alineación a la derecha para mensajes propios. Comprobados anchos de 390, 820 y 1.440 px sin desbordamiento horizontal. |
| Fecha y hora legibles | Etiqueta `time` con fecha ISO y presentación española en la zona horaria del navegador. |
| Envío reactivo sin recargar | `POST` autenticado con CSRF; se añade únicamente el mensaje confirmado por el servidor, sin duplicarlo al refrescar. |
| Scroll al recibir o enviar | El historial avanza al incorporar mensajes. Una consulta sin cambios conserva la posición de lectura. |

## Validación automatizada

- Frontend: 55 pruebas superadas. Incluyen ambos detalles, envío, recepción periódica, reintento, límite de caracteres, conservación del borrador, ausencia de duplicados, scroll, pérdida de acceso y respuestas tardías de otra incidencia.
- Backend: 142 pruebas superadas. El chat comprueba la pertenencia validada a una comunidad activa y confirma la presidencia con `Community.presidentId`. Se cubren otros vecinos, otras comunidades, un rol de presidente que no coincide con la comunidad, autores pendientes de validación y comunidades archivadas.
- ESLint sin errores y compilación de producción correcta. Vite mantiene el aviso de tamaño del paquete principal superior a 500 kB.
- Los archivos de código modificados pasan Prettier. El comando global `npm run format:check` falla también por formato previo de `develop`; se verificó contra el contenido original de Git y se evitó reformatear archivos ajenos a esta issue.
- Prueba con Microsoft Edge sin interfaz, frontend compilado, Express y MongoDB con replica set local temporal: login de ambos roles, intercambio de mensajes con cookies y CSRF reales, recepción automática, scroll y rechazo `403` de otro vecino al leer y escribir. Sin errores JavaScript en las tres sesiones.

Las pruebas de navegador cubren los dos roles a 390, 820 y 1.440 px. Las capturas y el resultado de esta ejecución quedan como evidencias locales en `oculto/issue22-evidence/`, fuera del repositorio.

## Cómo reproducir el recorrido

1. Instalar las dependencias con `npm ci` en la raíz, `backend` y `frontend`. Configurar el backend con una base de pruebas y arrancar la API y Vite como indican sus README.
2. Crear una comunidad desde la cuenta de presidencia. En otra sesión del navegador, incorporar a un vecino mediante la invitación y validarlo desde presidencia.
3. Como vecino, comunicar una incidencia. En el detalle, escribir un mensaje y comprobar que aparece una sola vez, con la fecha y hora, y que se limpia el campo de texto.
4. Desde presidencia, abrir esa incidencia y responder. Volver a la pestaña del vecino: debe aparecer la respuesta al actualizar la pestaña o en la siguiente consulta periódica, sin recargar la página.
5. Leer mensajes antiguos y pulsar **Actualizar mensajes** sin haber enviado nada nuevo: la posición del historial debe conservarse. Al recibir o enviar un mensaje nuevo debe avanzar hasta el final.
6. Comprobar ambos paneles en móvil, tableta y escritorio, usando también mensajes largos. Los colores deben representar el mismo rol en las dos sesiones.
7. Interrumpir la conexión antes de enviar: debe conservarse el borrador y permitirse el reintento. El campo admite 1.000 caracteres; un hilo lleno muestra el error específico del servidor.
8. Con un tercer vecino, comprobar que el servidor rechaza el acceso al hilo ajeno con `403`. El chat no se puede utilizar sin sesión o tras perder la validación.

## Límites

La recepción consulta la API cada diez segundos cuando la pestaña está visible, además de la actualización manual y al recuperar la visibilidad. No ofrece entrega instantánea mediante WebSocket ni notificaciones fuera del detalle. El servidor mantiene el máximo de 500 mensajes por incidencia. Estos límites se corresponden con la API incorporada en la issue 21.
