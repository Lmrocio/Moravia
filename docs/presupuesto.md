# Presupuesto del proyecto Moravía.

![Planificación](assets/planificacion.svg) [![Financiación](assets/financiacion.svg)](financiacion.md)

Calculamos cuánto costaría desarrollar Moravía si nuestras horas se pagaran como las de un equipo de desarrollo. Partimos de un coste por hora para cada perfil, lo multiplicamos por las horas previstas y por las que registramos en Toggl Track, y añadimos los servicios, las licencias y el dominio. Consultamos las fuentes el 7 de diciembre de 2026. Los importes no incluyen IVA. Lo que costaría lanzar el servicio con comunidades reales está en [financiación y capital de trabajo](financiacion.md).


## Índice.

- [1. Coste por hora de cada perfil](#1-coste-por-hora-de-cada-perfil)
- [2. Presupuesto previsto por sprint](#2-presupuesto-previsto-por-sprint)
- [3. Horas reales y comparación con la estimación](#3-horas-reales-y-comparación-con-la-estimación)
- [4. Servicios, licencias y otros costes](#4-servicios-licencias-y-otros-costes)
- [5. Presupuesto total](#5-presupuesto-total)
- [6. Cómo contrastamos las horas de Toggl Track](#6-cómo-contrastamos-las-horas-de-toggl-track)
- [7. Fuentes](#7-fuentes)


## 1. Coste por hora de cada perfil.

Para cada perfil partimos de un salario bruto anual de referencia en España. Le sumamos un **32 % de coste empresarial**, el mismo porcentaje que usamos en [financiación](financiacion.md#3-servicio-de-pago-con-dos-perfiles-júnior), y lo repartimos entre **1.800 horas al año**, la jornada máxima anual del convenio estatal de empresas de consultoría y tecnologías de la información. Así obtenemos el coste salarial por hora.

Ese coste no cubre los equipos, las herramientas ni las horas que no se dedican directamente al proyecto, como las reuniones o la formación. Por eso añadimos un **15 % de gastos indirectos**.

| Perfil | Experiencia | Salario bruto anual de referencia | Coste salarial por hora | Con gastos indirectos | Tarifa del presupuesto |
| --- | --- | ---: | ---: | ---: | ---: |
| Junior | 0–2 años | 23.322 € | 17,10 €/h | 19,67 €/h | **20 €/h** |
| Mid | 2–5 años | 32.500 € | 23,83 €/h | 27,41 €/h | **35 €/h** |
| Senior | Más de 5 años | 41.339 € | 30,32 €/h | 34,86 €/h | **60 €/h** |

- **Junior:** el salario es la media de Indeed para programación júnior. El cálculo da 19,67 €/h, que redondeamos a 20 €/h, dentro del intervalo de 15 a 25 €/h que propone la guía del proyecto.
- **Mid:** tomamos el punto medio del intervalo de 27.000 a 38.000 € para perfiles de 2 a 5 años. El cálculo da 27,41 €/h, por debajo del intervalo de 30 a 45 €/h de la guía. Usamos 35 €/h porque un perfil con experiencia se suele contratar por horas a una empresa externa, que añade su margen.
- **Senior:** el salario es la media de Indeed para desarrollo sénior. El cálculo da 34,86 €/h. Usamos 60 €/h, en la parte baja del intervalo de 50 a 80 €/h de la guía, por el mismo motivo: es una tarifa de mercado, no un coste salarial.

**Los dos integrantes somos perfil junior**, así que el presupuesto se calcula a 20 €/h. Las tarifas mid y senior sirven para comparar cuánto costaría el mismo trabajo con un equipo con más experiencia.


## 2. Presupuesto previsto por sprint.

En [recursos y organización](recursos.md#2-estimación-y-calendario) planificamos **12 horas-persona por sprint**, seis por integrante, y **72 en total**, con ocho horas de reserva incluidas.

| Sprint | Fechas | Objetivo | Pablo | Rocío | Total | Coste previsto |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | 9–13 nov | Investigación, diseño y prototipo técnico | 6 h | 6 h | 12 h | 240,00 € |
| 2 | 16–20 nov | Acceso, comunidad, viviendas e invitaciones | 6 h | 6 h | 12 h | 240,00 € |
| 3 | 23–27 nov | Creación y seguimiento de incidencias | 6 h | 6 h | 12 h | 240,00 € |
| 4 | 30 nov–4 dic | Mensajes privados, avisos e imágenes | 6 h | 6 h | 12 h | 240,00 € |
| 5 | 7–11 dic | Consultas y pruebas de voto único | 6 h | 6 h | 12 h | 240,00 € |
| 6 | 14–18 dic | Integración, pruebas y demostración final | 6 h | 6 h | 12 h | 240,00 € |
| **Total** | | | **36 h** | **36 h** | **72 h** | **1.440,00 €** |

Con las tarifas del apartado anterior, las mismas 72 horas costarían **2.520 €** con perfiles mid y **4.320 €** con perfiles senior.

Antes de empezar cada tarea, la estimamos en horas en el campo **Estimación** de GitHub Projects. Las estimaciones de las tareas de un sprint deben sumar como mucho las 12 horas disponibles.


## 3. Horas reales y comparación con la estimación.

Las horas reales salen del informe de Toggl Track del workspace **Grupo7**, proyecto **VecinHub**, agrupado por semanas. El coste real es el resultado de multiplicar esas horas por 20 €/h.

### 3.1. Horas registradas:

| Sprint | Previstas por persona | Pablo | Desviación de Pablo | Rocío | Desviación de Rocío | Coste real |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Semana 0 (2–8 nov) | Fuera del plan | 3,17 h | — | Pendiente | — | 63,40 € + Rocío |
| 1 (9–15 nov) | 6 h | 0,00 h | −6,00 h (−100 %) | Pendiente | Pendiente | 0,00 € + Rocío |
| 2 (16–22 nov) | 6 h | 9,76 h | +3,76 h (+63 %) | Pendiente | Pendiente | 195,20 € + Rocío |
| 3 (23–29 nov) | 6 h | 6,49 h | +0,49 h (+8 %) | Pendiente | Pendiente | 129,80 € + Rocío |
| 4 (30 nov–6 dic) | 6 h | 5,40 h | −0,60 h (−10 %) | Pendiente | Pendiente | 108,00 € + Rocío |
| 5 (7–13 dic) | 6 h | 2,26 h (en curso) | En curso | Pendiente | En curso | 45,20 € + Rocío |
| 6 (14–18 dic) | 6 h | — | — | — | — | — |
| **Total hasta el 7 dic** | **30 h** (sprints 1–5) | **27,08 h** | | **Pendiente** | | **541,60 € + Rocío** |

La desviación es la diferencia entre las horas reales y las previstas, dividida entre las previstas. Usamos las semanas completas de Toggl, de lunes a domingo, porque parte del trabajo se hizo en fin de semana. Las horas de Rocío se añadirán cuando estén en el mismo workspace.

**Sobre la calidad del registro.** Durante las primeras semanas no registramos todas las sesiones. El 7 de diciembre revisamos el informe y lo corregimos así:
- Añadimos las sesiones que faltaban a partir de las fechas y horas de los commits de cada issue.
- Corregimos un temporizador que se quedó encendido entre el 4 y el 5 de diciembre y sumaba 25,4 horas.

Las horas de esas semanas son, por tanto, una reconstrucción aproximada. Desde el sprint 5 registramos cada sesión al momento.

### 3.2. Análisis de las desviaciones:

- **Sprint 1, −100 %.** Ese sprint se dedicó a la investigación, el diseño y el prototipo, y no hubo tareas de backend. El backend empezó en el sprint 2, así que las seis horas previstas para Pablo no se usaron. En la planificación deberíamos haberlas pasado al sprint 2, que fue el que se desvió por arriba.
- **Sprint 2, +63 %.** Fue la mayor desviación. Configurar el proyecto desde cero llevó más de lo previsto: la conexión a Atlas (IP no autorizada y credenciales), una vulnerabilidad de npm al instalar Vitest y la protección CSRF. La revisión de la autenticación además pidió un cambio: limitar la contraseña a 72 bytes por bcrypt, con sus tests.
- **Sprint 3, +8 %.** Dentro de lo previsto. La baja de cuenta y la transferencia de presidencia necesitaron transacciones y tres correcciones de la revisión, pero ya teníamos la base del proyecto montada.
- **Sprint 4, −10 %.** Algo por debajo, aunque incluyó la revisión y fusión de varias PR encadenadas, que se bloquearon por aprobaciones anuladas.

**Qué cambiamos para estimar mejor:**
- Estimamos más alto las tareas de configuración e integración con servicios externos, que son las que más se desvían.
- Reservamos tiempo explícito para revisar PR y corregir lo que pida la revisión, alrededor de un 20 % de cada tarea.
- Arrancamos el temporizador al empezar cada sesión y lo revisamos el viernes antes de cerrar el sprint.


## 4. Servicios, licencias y otros costes.

### 4.1. Servicios en la nube:

Durante el proyecto usamos los planes gratuitos descritos en [recursos y organización](recursos.md#4-servicios-externos-y-costes). Lo que costarían con comunidades reales está en [financiación](financiacion.md#1-coste-de-la-infraestructura).

| Servicio | Uso | Coste durante el proyecto |
| --- | --- | ---: |
| Vercel Hobby | Frontend | 0,00 € |
| Render Free | API | 0,00 € |
| MongoDB Atlas Free | Base de datos | 0,00 € |
| Cloudinary Free | Fotos privadas de incidencias | 0,00 € |
| Resend Free | Correo, posterior al MVP | 0,00 € |
| Dominio `.com` | Dirección propia para la demo | 18,00 € al año |

El dominio es opcional para la entrega, porque Vercel y Render dan una dirección gratuita. Lo incluimos con el mismo precio que en [financiación](financiacion.md#1-coste-de-la-infraestructura) para que el presupuesto refleje una puesta en producción real.

### 4.2. Licencias de software:

| Herramienta | Uso | Coste |
| --- | --- | ---: |
| Node.js, React, Express, Mongoose y el resto de dependencias | Desarrollo | 0,00 € (licencias libres, sobre todo MIT) |
| Visual Studio Code, Git e Insomnia | Edición, control de versiones y pruebas de la API | 0,00 € |
| GitHub y GitHub Projects | Repositorio, PR y tablero | 0,00 € (plan gratuito) |
| Toggl Track | Registro de horas | 0,00 € (plan gratuito, hasta cinco usuarios) |

### 4.3. Equipos:

Trabajamos con nuestros propios ordenadores. Estimamos su amortización suponiendo un portátil de 800 € por persona con una vida útil de cuatro años: 2 × 800 € ÷ 4 años ÷ 52 semanas × 6 semanas = **46,15 €**.

No incluimos marketing, porque el proyecto termina en una demostración y no en un lanzamiento. Los costes de captación están en [financiación](financiacion.md).


## 5. Presupuesto total.

| Partida | Previsto | Real hasta el 7 dic |
| --- | ---: | ---: |
| Desarrollo (horas × 20 €/h) | 1.440,00 € | 541,60 € + horas de Rocío |
| Servicios en la nube | 0,00 € | 0,00 € |
| Dominio (un año) | 18,00 € | 0,00 € (no contratado) |
| Licencias de software | 0,00 € | 0,00 € |
| Amortización de equipos | 46,15 € | 46,15 € |
| **Total** | **1.504,15 €** | **587,75 € + horas de Rocío** |

Si el mismo trabajo lo hiciera un equipo mid, el total previsto sería de 2.584,15 €. Con un equipo senior, de 4.384,15 €. La parte real se actualizará al cierre de cada sprint, hasta el 18 de diciembre.


## 6. Cómo contrastamos las horas de Toggl Track.

1. **Estimar antes de empezar.** En la reunión del viernes repartimos las issues del siguiente sprint y estimamos sus horas entre los dos, comparando nuestras estimaciones al estilo de Planning Poker. Anotamos el resultado en el campo **Estimación** de GitHub Projects.
2. **Registrar cada sesión.** Al empezar a trabajar, arrancamos el temporizador en el workspace **Grupo7**, proyecto **VecinHub**, con la issue en la descripción, por ejemplo `#19 Presupuesto`. Lo paramos al hacer una pausa o terminar, y dejamos un comentario en la issue con el avance, como indica la [guía de buenas prácticas](buenas-practicas.md#1-flujo-de-trabajo-diario).
3. **Revisar el registro.** El viernes, antes de comparar, revisamos en **Reports → Detailed** que no haya temporizadores olvidados ni entradas sin issue. Si falta una sesión, la añadimos con la hora de los commits y lo indicamos en este documento.
4. **Comparar por sprint.** En **Reports → Summary**, con la semana del sprint y el desglose por miembros, anotamos las horas reales en la [tabla 3.1](#31-horas-registradas) y calculamos la desviación y el coste real.
5. **Comparar por tarea.** Filtramos el informe por la descripción de cada issue y comparamos sus horas con la estimación de GitHub Projects. Analizamos las tareas que se desvían más de un 20 % y anotamos la causa en el [apartado 3.2](#32-análisis-de-las-desviaciones).
6. **Ajustar el siguiente sprint.** Usamos esas causas para corregir las estimaciones de tareas parecidas y el reparto de horas del sprint siguiente.
7. **Cerrar el proyecto.** Al terminar, guardamos el informe de horas de todo el proyecto en `docs/informe-horas.pdf`. Si el plan gratuito no permite exportarlo, lo guardaremos como PDF desde el navegador.


## 7. Fuentes.

- [Indeed: salario de programación júnior en España](https://es.indeed.com/salaries/Programador/a-junior-Salaries)
- [Indeed: salario de desarrollo sénior en España](https://es.indeed.com/career/senior-developer/salaries)
- [Universidad Europea: sueldo de un desarrollador web según su experiencia](https://universidadeuropea.com/blog/sueldo-desarrollador-web)
- [XIX Convenio colectivo estatal de empresas de consultoría y tecnologías de la información (BOE)](https://www.boe.es/boe/dias/2025/04/16/pdfs/BOE-A-2025-7766.pdf)
- [Precios de Toggl Track](https://toggl.com/track/pricing/)
- [Guía del proyecto MERN grupal, criterio 2f](https://ies-rafael-alberti.github.io/proyecto-intermodular-daw/docs/proyectos/proyecto-mern-grupal/)