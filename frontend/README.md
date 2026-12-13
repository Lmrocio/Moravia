# Moravía — Frontend

El presidente puede crear una comunidad, generar o revocar un QR y gestionar las solicitudes de vinculación. Al abrir el enlace del QR, el vecino selecciona una vivienda disponible y crea su cuenta. El panel muestra el estado de la solicitud al volver a abrirlo o recargarlo.

La portada permite iniciar sesión o crear una cuenta. Tras registrarse, la bienvenida ofrece crear una comunidad o introducir una invitación para solicitar una vivienda con la cuenta existente. La incorporación queda pendiente hasta que el presidente la apruebe.

Para probar ambos roles, crea una finca y genera una invitación en un navegador. Abre el enlace en una ventana privada para registrar al vecino sin cambiar la sesión del presidente. Actualiza las solicitudes desde el panel de presidencia y aprueba o deniega el alta. Recarga el panel del vecino para comprobar el resultado.

## Demo académica con backend

Configura el backend con una base de datos de pruebas separada, por ejemplo `moravia-demo`. Crea la cuenta `presidencia@example.com` con una contraseña de prueba y registra una finca ficticia, como Comunidad Los Olivos en Calle del Ejemplo 1. Genera una invitación y abre el QR en una ventana privada. Registra allí a `vecina@example.com` y elige una vivienda. Desde la sesión de presidencia, actualiza las solicitudes y aprueba o deniega el alta. Recarga el panel de la vecina para comprobar el resultado.

Si alojas la demo para la entrega, configura el acceso al frontend y a la API para el equipo y el tutor. El aviso de datos ficticios es informativo. Usa credenciales exclusivas del entorno y evita compartir los QR fuera de la prueba.

## Tablón de avisos de la comunidad

El panel de un miembro validado incluye el tablón oficial de su comunidad. Cada tarjeta muestra el distintivo **Presidencia**, título, comunicado y fecha en formato español. Los urgentes aparecen destacados y antes que los demás; dentro de cada grupo se ordenan del más reciente al más antiguo. No hay comentarios públicos.

Se cargan veinte avisos por página. **Cargar más avisos** incorpora las páginas siguientes sin duplicar tarjetas, y **Actualizar avisos** vuelve a consultar la primera página. Un error de carga adicional conserva los avisos que ya estaban disponibles y permite reintentar.

Solo la presidencia ve el formulario de publicación. El título admite hasta 120 caracteres y el comunicado, hasta 3.000. La publicación usa cookies y CSRF, muestra el aviso confirmado sin recargar y conserva el borrador si falla. Si el servidor revoca el permiso de publicar, la interfaz retira el formulario; si revoca la lectura, retira el tablón.

El estado vacío se distingue de los estados de carga y error. La disposición utiliza una columna en móvil y dos en tableta y escritorio. Los pasos de comprobación y los resultados están en [pruebas del tablón](../docs/pruebas/tablon-avisos.md).

## Configuración

En desarrollo, ejecuta el backend en el puerto 4000 y después:

```bash
cd frontend
npm install
npm run dev
```

Vite redirige `/api` al backend local. En producción, configura `VITE_API_URL` con el origen HTTPS público de la API antes de compilar; es una URL pública, no un secreto. Configura también `CLIENT_ORIGIN` del backend con el origen público exacto del frontend. Al servir la aplicación, `/unirse` debe redirigirse a `index.html` para permitir abrir el QR directamente.

El token de invitación solo se muestra una vez: tras recargar hay que generar otro para compartirlo, lo que invalida el anterior. Se puede revocar desde el panel incluso después de recargar.

El pie de página enlaza a privacidad, cookies y términos de uso. El alojamiento debe servir `index.html` cuando alguien abra directamente cualquiera de esas rutas.

## Demostración sin backend

Con `npm run dev`, abre `http://localhost:5173/?demo=1`. El modo de demostración permite probar la creación de una comunidad y la interfaz del QR con datos ficticios, sin servidor ni base de datos. El enlace de prueba solo se valida en la misma pestaña; no crea una invitación real y no sirve para incorporar vecinos. El modo está deshabilitado en compilaciones de producción.
