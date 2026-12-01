# Contexto del proyecto · Sistema de gestión de cobertura de eventos

Departamento de Prensa y Difusión · Documento interno del equipo
Última actualización: 1 de diciembre de 2026

---

## 0. Cómo usar este documento

Reúne en un solo lugar el contexto de los cuatro módulos y lo deja actualizado con los cambios hechos en esta etapa (sobre todo: **Solicitudes y Reportes ahora trabajan sobre las tablas del Módulo 2**).

| Documento anterior | Qué pasó con él |
|---|---|
| `CONTEXTO_MODULO_REPORTES.md` | Fusionado en la sección 7. Las propuestas se actualizaron a lo implementado. |
| `Contexto_Modulo2.md` | Fusionado en la sección 6 y en las convenciones (secciones 2, 4 y 11). |
| `modulo_1.md` | Fusionado y **reescrito** en la sección 5: ya no usa `eventos`, `eventos_dirigido_a` ni `programa_evento`. |
| `integracion-reportes.md` | Fusionado en la sección 8. Partes de él quedaron obsoletas (ver 2.5). |
| `reportes-eventos.md` | Fusionado y reescrito en la sección 7. |
| `README.md` (login) | Resumido en la sección 3. **Se conserva como referencia detallada** (rotación de pimienta, rate limiting). |
| `Documentacion_Modulo2.md` | Resumido en la sección 6. **Se conserva como referencia detallada** (API completa y pruebas). |

**Si se usa un asistente de IA**, entrégale este archivo junto con el `schema.sql` vigente. Cuando este documento y el `schema.sql` no coincidan, manda el `schema.sql`.

**Marcas:** *Confirmado* = salió del código o de la documentación del equipo. *Supuesto* = se asumió y hay que verificar.

---

## 1. Visión general

Aplicación web para gestionar solicitudes de cobertura y difusión de eventos universitarios.

| Módulo | Rol | Ruta front | Base de la API |
|---|---|---|---|
| Inicio de sesión | Todos | `/login`, `/registro` | `/auth` |
| 1 · Solicitudes | `usuario` | `/solicitudes` | `/solicitudes` |
| 2 · Cobertura | `administrador` | `/cobertura` | `/cobertura` |
| 3 · Reportes | `administrador` | `/reportes` | `/reportes` |

Todas las APIs van **sin prefijo `/api`**, para ser consistentes con `/auth`.

**Stack**
- Front: React + Vite + JavaScript + `react-router-dom`. Estilos propios del manual de diseño; Bootstrap no se usa.
- Back: Node + Express (ES modules; Express 5), `mysql2/promise`, `express-session`, `cors`, `bcryptjs`, `dotenv`.
- Base de datos: MySQL en XAMPP, base `gestion_eventos`, `utf8mb4` / `utf8mb4_unicode_ci`, InnoDB.

**Equipo y repositorio.** Se trabaja en GitHub con pull requests. Si se modifica una tabla, se edita `back-end/database/schema.sql` **y** `migracion_modulo2.sql` (para bases ya existentes) y se avisa en el PR. Antes de escribir consultas, revisar el esquema vigente y coordinar con quien trabaja los otros módulos.

---

## 2. Base de datos

### 2.1 Fuente única

Desde esta etapa **todas las pantallas leen y escriben en las tablas del Módulo 2**: `solicitudes`, `solicitud_programa`, `cobertura_asignaciones` y `coberturas` (más `usuarios` del login). Una sola tabla `solicitudes` guarda los formatos R01 (cobertura) y R02 (difusión), distinguidos por `TIPO`.

Para crear la base (phpMyAdmin → SQL):
- **Base nueva:** `schema.sql` y luego `seed.sql`.
- **Base existente:** `migracion_modulo2.sql` y luego `seed.sql`. No volver a ejecutar `schema.sql`: `CREATE INDEX IDX_USUARIOS_ROL` falla si el índice ya existe.

### 2.2 Tablas

**`usuarios`** (del login): `ID`, `NOMBRE`, `APELLIDOS`, `CORREO` (único), `CONTRASENA_HASH`, `VERSION_PEPPER`, `ROL` (`usuario` o `administrador`), `TELEFONO`, `ACTIVO`, `ULTIMO_ACCESO`, `CREADO_EN`, `ACTUALIZADO_EN`.

**`solicitudes`**

| Columna | Tipo | Notas |
|---|---|---|
| `ID` | BIGINT AUTO_INCREMENT | PK |
| `USUARIO_ID` | BIGINT NOT NULL | FK a `usuarios`; quien la capturó |
| `TIPO` | ENUM('cobertura','difusion') | Formato R01 o R02 |
| `TITULO` | VARCHAR(200) NOT NULL | |
| `SOLICITA` | VARCHAR(200) NOT NULL | **Texto** (nombre y apellidos), no un id |
| `DIRIGIDO_A` | SET('alumnos','docentes','administrativos','publico_general') NOT NULL | |
| `FECHA_INICIO` | DATE NOT NULL | |
| `FECHA_TERMINO` | DATE NULL | |
| `HORA_INICIO` | TIME NOT NULL | |
| `HORA_TERMINO` | TIME NULL | |
| `OBJETIVO` | TEXT NOT NULL | |
| `TEXTO_PUBLICACION` | TEXT NULL | |
| `MATERIAL` | VARCHAR(255) NULL | Solo R01 |
| `PARTICIPANTES_HOMBRES`, `PARTICIPANTES_MUJERES` | INT UNSIGNED NULL | Solo R01 |
| `MEDIOS` | SET('facebook','twitter','instagram','radio','prensa','portal_web') NULL | Solo R02 |
| `PERIODICIDAD` | VARCHAR(100) NULL | Solo R02 |
| `ENLACE_IMAGENES` | VARCHAR(500) NULL | Solo R02 |
| `ESTADO` | ENUM('enviada','en_revision','aprobada','rechazada','asignada','cubierta') | Por defecto `enviada` |
| `RECIBIDO_POR`, `RECIBIDO_EN` | BIGINT / TIMESTAMP NULL | Firma "Recibe" |
| `REVISADO_POR`, `REVISADO_EN` | BIGINT / TIMESTAMP NULL | Quien aprobó o rechazó |
| `MOTIVO_RECHAZO` | VARCHAR(500) NULL | Obligatorio al rechazar |
| `CREADO_EN`, `ACTUALIZADO_EN` | TIMESTAMP | Automáticos |

Índices: `ESTADO`, `TIPO`, `FECHA_INICIO`.

**`solicitud_programa`**: `ID`, `SOLICITUD_ID` (FK, cascada), `INVITADO` (200, opcional), `ACTIVIDAD` (255, obligatorio), `HORA` (opcional).

**`cobertura_asignaciones`**: `ID`, `SOLICITUD_ID` (FK, cascada), `RESPONSABLE_ID` (FK a `usuarios`), `FUNCION` (`fotografia`, `video`, `redaccion`, `redes_sociales`), `ASIGNADO_POR`, `ASIGNADO_EN`. Restricción única `(SOLICITUD_ID, RESPONSABLE_ID, FUNCION)`.

**`coberturas`** (una por solicitud): `ID`, `SOLICITUD_ID` (único, FK, cascada), `NOTAS`, `ENLACE_EVIDENCIA` (obligatorio), `REGISTRADO_POR`, `REGISTRADO_EN`.

**`cobertura_publicaciones`** (cero, una o varias por cobertura): `ID`, `COBERTURA_ID` (FK a `coberturas`, cascada), `RED_SOCIAL` (`facebook` o `instagram`), `ENLACE_PUBLICACION`, `FECHA_PUBLICACION` (opcional). Cada fila representa una publicación individual. Actualmente el formulario permite registrar como máximo una publicación de Instagram y una de Facebook por cobertura; ambas son opcionales.

### 2.3 Flujo de estados

```
enviada ──Recibir──> en_revision ──Aprobar──> aprobada ──Asignar──> asignada ──Registrar──> cubierta
   │                      │                      ^                      │
   └──────Rechazar────────┴──> rechazada         └──Quitar al último────┘
```

| Estado | Significado | Quién lo produce |
|---|---|---|
| `enviada` | El usuario la mandó | Módulo 1 (siempre; es el valor por defecto) |
| `en_revision` | Prensa la recibió | Módulo 2 |
| `aprobada` | Aprobada, espera personal | Módulo 2 |
| `asignada` | Tiene al menos un responsable | Módulo 2 |
| `cubierta` | Se registró la evidencia (final) | Módulo 2 |
| `rechazada` | No procede, con motivo (final) | Módulo 2 |

Reglas: solo se rechaza desde `enviada` o `en_revision`; al quitar al último asignado regresa a `aprobada`; la cobertura solo se registra si está `asignada`; `cubierta` y `rechazada` son finales.

### 2.4 Columnas que **no** existen

`solicitudes` **no tiene** área solicitante, tipo de evento ni lugar o sede. Esto afecta a Solicitudes (ya no los captura) y a Reportes (ya no filtra por área).

### 2.5 Tablas y archivos obsoletos

Reportes y Solicitudes se escribieron primero contra otro modelo (`eventos`, `eventos_dirigido_a`, `programa_evento`, `difusiones`, `difusiones_dirigido_a`, `schema_migrations`). **Ya nada las lee.** También quedó obsoleta la migración que agregaba `usuario_id` a `eventos`.

Si siguen en el repositorio: `database/migrate.js`, `migrations/001_reportes_eventos.sql`, `seed-reportes.sql` y la llamada `await ejecutarMigraciones(pool)` de `server.js` crearán tablas vacías que nadie usa. **Decisión pendiente del equipo:** retirarlos (recomendado) o conservarlos.

---

## 3. Inicio de sesión y sesión (resumen)

Detalle completo, incluida la rotación de pimienta, en `README.md`.

**Endpoints** (`/auth`): `POST /login`, `POST /registro` (siempre crea rol `usuario`), `POST /logout`, `GET /sesion`.

**Destino por rol:** `usuario` → `/solicitudes`; `administrador` → `/cobertura`. Un administrador se crea con `UPDATE usuarios SET ROL = 'administrador' WHERE CORREO = '...'`.

**Sesión.** Cookie `sid` (`httpOnly`, `sameSite: lax`, 8 h). En el servidor, `req.session.usuario` trae `id`, `nombre`, `apellidos`, `correo` y `rol`. El front envía siempre `credentials: 'include'`.

**Contraseñas.** HMAC-SHA256 con `PEPPER_n` y luego bcrypt; se guarda `CONTRASENA_HASH` y `VERSION_PEPPER`. Siempre usar `utils/contrasena.js`; nunca llamar a bcrypt directamente.

**Variables de entorno** (`back-end/.env`, no se sube a Git): `PORT`, `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `SESSION_SECRET`, `PEPPER_1`, `PEPPER_ACTUAL`, `FRONT_URL`. Puerto de MySQL no estándar (opcional): `port: Number(process.env.DB_PORT || 3306)` en `config/db.js`.

**Usuarios de prueba:** `admin@eventos.test` / `Admin1234` (administrador), `usuario@eventos.test` / `Usuario1234` (usuario), `laura@prensa.test` y `diego@prensa.test` / `Prensa1234` (administradores). Los hashes dependen de la `PEPPER_1` de `.env.example`; con otra pimienta no podrán entrar (regenerar con `node scripts/generar-hash.js <clave>`).

**Limitaciones conocidas:** sesiones y contadores de rate limiting en memoria; `cookie.secure` en `false`; sin recuperación de contraseña.

---

## 4. Convenciones transversales

### 4.1 Back-end

- Toda ruta de un módulo pasa por `router.use(requiereSesion, requiereRol('...'))` (de `middlewares/auth.js`). Proteger solo la ruta de React **no** protege los datos.
- Roles: Solicitudes = `usuario`; Cobertura y Reportes = `administrador`.
- El "quién" (solicita, recibe, aprueba, asigna, registra, genera) sale **siempre** de `req.session.usuario`, nunca del cuerpo.
- SQL siempre con parámetros `?`. Valores de filtros contra listas blancas.
- Express 5: `req.body` es `undefined` si no hay cuerpo; usar `req.body ?? {}` o `req.body?.campo`.
- Pool: `import { pool } from '../config/db.js'` (export con nombre).
- Fechas y horas viajan como **texto** (`DATE_FORMAT`, `TIME_FORMAT` en el SQL) para evitar desfases de zona horaria.
- Columnas en MAYÚSCULAS en la base. Los módulos 1 y 2 responden en **camelCase** (`fechaInicio`). **Reportes responde en `snake_case`** (`fecha_inicio`): se conservó su formato original. Es una inconsistencia conocida.
- Los errores responden `{ mensaje }`. El detalle técnico va a `console.error`, no al cliente.
- Montar las rutas **antes** del manejador 404 en `server.js`.

### 4.2 Front-end

- Llamadas al servidor con `fetch` y `credentials: 'include'`. Solicitudes y Reportes usan `const API = 'http://localhost:3000'` fijo (pendiente moverlo a `VITE_API_URL`).
- Un `401` o `403` ejecuta `cerrarSesion()` y redirige a `/login`.
- `Layout` y `RutaProtegida` envuelven cada pantalla.
- **Estados duplicados:** las etiquetas de estado viven en tres sitios (`coberturaCatalogos.js`, `Solicitudes.jsx`, `Reportes.jsx`). Si cambia el ENUM, hay que actualizar los tres.

### 4.3 Manual de diseño

- Paleta: café oscuro `#2B1D16` (navegación), naranja `#C2410C` (acción principal), fondo `#F5F7FA`, pendiente `#FEF3C7`, asignado `#DBEAFE`, cubierto `#D1FAE5`. Rechazado (añadido): `#fee2e2` / `#991b1b`.
- Tipografía Inter. Barra lateral de 240 px, tarjetas de 12 px de radio, controles de 44 px.
- **Un solo botón primario (`.btn`) por vista**; los demás `.btn--secondary`.
- El estado se indica **con texto además de color**.
- Clases base en `App.css`: `.card`, `.field`, `.field__label`, `.field__input`, `.field__input--area`, `.btn`, `.btn--secondary`, `.badge` (`--pending`, `--assigned`, `--done`, `--rejected`), `.notice` (`--error`, `--ok`), `.app__columns`, `.card--grow`, `.card--side`, `.request-list`.
- Clases que **no existen** y no deben usarse: `badge--warning`, `badge--success`, `badge--danger`, `notice--success`.

### 4.4 Estados y colores

| Estado | Texto | Clase de badge |
|---|---|---|
| `enviada`, `en_revision` | Enviada, En revisión | `badge--pending` |
| `aprobada`, `asignada` | Aprobada, Asignada | `badge--assigned` |
| `cubierta` | Cubierta | `badge--done` |
| `rechazada` | Rechazada | `badge--rejected` |

### 4.5 Barra lateral fija

`.app` lleva `align-items: flex-start`; `.sidebar` lleva `position: sticky; top: 0; height: 100vh; height: 100dvh; overflow-y: auto`. Si no se queda fija, revisar que ningún ancestro (`html`, `body`, `#root`) tenga `overflow` distinto de `visible`. En ≤ 900 px la barra pasa a horizontal con `position: static`. En impresión se oculta (`@media print { .sidebar { display: none; } }`).

---

## 5. Módulo 1 · Solicitudes de cobertura (R01)

### 5.1 Alcance

El usuario autenticado registra, lista y consulta **sus** solicitudes de cobertura. Solo trata el formato R01: rechaza campos de difusión. **Falta un controlador equivalente para R02** (difusión).

### 5.2 Archivos

```
back-end/controllers/solicitudes.controller.js
back-end/routes/solicitudes.routes.js            requiereSesion + requiereRol('usuario')
front-end/src/screens/users/Solicitudes.jsx      pantalla (ya incluye RutaProtegida y Layout)
front-end/src/screens/users/Solicitudes.css      estilos propios (prefijo sol-)
```

La ruta de React no se vuelve a envolver con `RutaProtegida` en `App.jsx`: el componente ya lo hace.

### 5.3 API

| Método | Ruta | Respuesta |
|---|---|---|
| POST | `/solicitudes` | `201 { solicitud: { id, estado: 'enviada' } }` |
| GET | `/solicitudes` | `200 { solicitudes: [{ id, titulo, fechaInicio, estado }] }` |
| GET | `/solicitudes/:id` | `200 { solicitud: {...} }` |

El listado y el detalle filtran por `USUARIO_ID` de la sesión **y** `TIPO = 'cobertura'`. Un `id` ajeno responde `404 Solicitud no encontrada` (no revela que existe).

**Cuerpo del POST**

```json
{
  "titulo": "Inauguración del laboratorio",
  "objetivo": "Presentar el nuevo laboratorio",
  "material": "Cámara, trípode",
  "textoPublicacion": "La universidad inauguró su nuevo laboratorio...",
  "fechaInicio": "2026-12-12",
  "fechaTermino": "2026-12-12",
  "horaInicio": "10:00",
  "horaFin": "12:00",
  "dirigidoA": ["alumnos", "docentes"],
  "participantesHombres": 40,
  "participantesMujeres": 35,
  "programa": [{ "invitado": "Rector", "actividad": "Corte de listón", "hora": "10:30" }]
}
```

**Validación (`validarSolicitud`)**

| Campo | Regla |
|---|---|
| Cuerpo | Objeto (no array). Rechaza `medios`, `periodicidad` y `enlaceImagenes`, aunque vengan vacíos. |
| `titulo` | Obligatorio, máx. 200. |
| `objetivo` | **Obligatorio** (la columna es `NOT NULL`), máx. 5000. |
| `material` | Opcional, máx. 255. |
| `textoPublicacion` | Opcional (columna `TEXTO_PUBLICACION`); máx. 10 000 caracteres. Se conservan los saltos de línea. Vacío o solo espacios se guarda como `NULL`. |
| `fechaInicio` | Obligatoria, `YYYY-MM-DD` válida. |
| `fechaTermino` | Opcional; si falta se usa `fechaInicio`. No puede ser anterior al inicio. |
| `horaInicio` | **Obligatoria** (la columna es `NOT NULL`), `HH:MM[:SS]`. |
| `horaFin` | Opcional. **Si el evento dura un solo día, no puede ser anterior a `horaInicio`.** Se compara en segundos. |
| `dirigidoA` | Arreglo con al menos un valor de la lista fija (`alumnos`, `docentes`, `administrativos`, `publico_general`). |
| `participantesHombres/Mujeres` | Opcionales; entero entre 0 y 1 000 000. |
| `programa` | 1 a 50 filas. Cada una: `actividad` obligatoria (máx. 255), `invitado` (máx. 200), `hora` opcional. |

`areaSolicitante` y `tipoEvento` **ya no se piden ni se guardan**; si el front los manda, se ignoran. `SOLICITA` se arma con `nombre + apellidos` de la sesión (máx. 200). El `ESTADO` no se envía: la base pone `enviada`.

El INSERT de `solicitudes` y el de `solicitud_programa` van en una transacción; cualquier fallo hace rollback y responde 500.

**Detalle (`GET /solicitudes/:id`)**: `id`, `titulo`, `solicita`, `objetivo`, `material`, `textoPublicacion`, `dirigidoA[]`, `fechaSolicitud` (`YYYY-MM-DD`, de `CREADO_EN`), `fechaInicio`, `fechaTermino`, `horaInicio`, `horaFin`, `participantesHombres`, `participantesMujeres`, `estado`, `motivo` (de `MOTIVO_RECHAZO`) y `programa[]`.

### 5.4 Front-end

- **Diseño:** dos columnas. A la izquierda el formulario por secciones (Datos del evento, Fecha y horario, Público y asistencia, Programa); a la derecha "Mis solicitudes" y el detalle. En ≤ 900 px se apilan.
- "Dirigido a" son etiquetas seleccionables con ✓ además del color. El formulario avisa si no se elige ningún público.
- Único botón primario: "Enviar solicitud".
- **Regla de la hora de término:** cuando el evento dura un solo día (sin fecha de término o igual a la de inicio) y hay hora de inicio, el campo "Hora de término" recibe `min = horaInicio`; si queda una hora anterior se muestra un mensaje y se bloquea el envío. Con varios días no hay restricción. El backend aplica la misma regla.
- Si la solicitud fue rechazada, el detalle muestra el motivo.
- Las fechas se muestran con formato legible sin desfase de zona horaria.

---

## 6. Módulo 2 · Cobertura

Detalle completo, incluidas las pruebas, en `Documentacion_Modulo2.md`.

### 6.1 Alcance

El personal de prensa (rol `administrador`) atiende las solicitudes: ve un tablero por estado, recibe, aprueba o rechaza (con motivo), asigna personal con su función y registra la cobertura realizada. Fuera de alcance: captura de solicitudes, reportes, notificaciones y subida de archivos.

### 6.2 API (`/cobertura`)

| Método | Ruta | Efecto |
|---|---|---|
| GET | `/solicitudes?tipo=cobertura\|difusion` | Resumen para el tablero |
| GET | `/solicitudes/:id` | Detalle completo |
| GET | `/responsables` | Administradores activos |
| PATCH | `/solicitudes/:id/recibir` | `enviada` → `en_revision` |
| PATCH | `/solicitudes/:id/aprobar` | `en_revision` → `aprobada` |
| PATCH | `/solicitudes/:id/rechazar` | Con `motivo` de 5 a 500 caracteres |
| POST | `/solicitudes/:id/asignaciones` | `{ responsableId, funcion }`; `aprobada` → `asignada` |
| DELETE | `/solicitudes/:id/asignaciones/:asignacionId` | Si no queda nadie, regresa a `aprobada` |
| POST | `/solicitudes/:id/cobertura` | `{ enlaceEvidencia, publicaciones?: [{ redSocial, enlacePublicacion, fechaPublicacion? }], notas? }`; `asignada` → `cubierta` |

Códigos: 401 sin sesión, 403 rol incorrecto, 400 datos inválidos, 404 no existe, 409 estado incorrecto.

### 6.3 Patrones de cambio de estado

- Una sola tabla (recibir, aprobar, rechazar): `UPDATE ... WHERE ID = ? AND ESTADO = 'x'`. Si `affectedRows === 0`, `respuestaSinCambio` responde 404 o 409.
- Varias tablas (asignar, quitar, registrar): `conSolicitudBloqueada(id, fn)`, que abre una transacción con `SELECT ... FOR UPDATE`. Si `fn` devuelve `{ error, mensaje }` hace rollback; si no, commit.
- Las acciones responden `{ solicitud }` con el detalle completo (`obtenerDetalle`).

### 6.4 Archivos

```
back-end/controllers/cobertura.controller.js
back-end/routes/cobertura.routes.js
front-end/src/screens/admins/Cobertura.jsx          tablero
front-end/src/components/coberturaApi.js            cliente HTTP, lanza ErrorApi(mensaje, status)
front-end/src/components/coberturaCatalogos.js      etiquetas de estados, funciones, medios
front-end/src/components/EstadoBadge.jsx
front-end/src/components/DetalleSolicitud.jsx       panel lateral (drawer)
front-end/src/components/AccionesSolicitud.jsx      acciones según el estado
```

El detalle se abre en un panel lateral, no en otra ruta. Las etiquetas visibles viven en `coberturaCatalogos.js`; no se escriben a mano en los componentes.

### 6.5 Decisiones tomadas

- Las firmas "Recibe" y "Aprueba" del papel se volvieron estados.
- Los responsables son usuarios con `ROL = 'administrador'` y `ACTIVO = TRUE`.
- No se puede registrar la cobertura sin personal asignado.
- Rechazar desde `enviada` también llena `RECIBIDO_POR`.
- La evidencia es un **enlace** (por ejemplo, a Drive); no se suben archivos.
- Los solicitantes únicamente envían su boletín y solicitan la cobertura. No eligen ni indican en qué redes sociales se publica el contenido.
- Las redes sociales se registran internamente al cerrar la cobertura. El administrador puede agregar por separado el enlace de Instagram y el de Facebook; cada enlace y su fecha son opcionales.
- El front envía las publicaciones en el arreglo `publicaciones`, identificando cada registro con `redSocial: 'instagram'` o `redSocial: 'facebook'`. Si un enlace está vacío, no se incluye en el arreglo.
- La consulta de detalle de Cobertura devuelve `publicaciones[]` con `redSocial`, `enlacePublicacion` y `fechaPublicacion`. El detalle muestra cada red social de manera independiente.

---

## 7. Módulo 3 · Reportes

### 7.1 Propósito

El equipo de prensa consulta la actividad del periodo, la visualiza y la exporta (imprimir o "Guardar como PDF" desde el navegador). Solo rol `administrador`, validado en la ruta de React y en cada endpoint.

### 7.2 Archivos

```
back-end/controllers/reportes.controller.js
back-end/routes/reportes.routes.js                 requiereSesion + requiereRol('administrador')
front-end/src/screens/admins/Reportes.jsx
front-end/src/screens/admins/Reportes.css
```

### 7.3 Reglas del reporte

| Tema | Regla aplicada |
|---|---|
| Qué fecha define el periodo | `FECHA_INICIO` de la solicitud, intervalo inclusivo. Una solicitud que empieza antes del periodo queda fuera aunque termine dentro. |
| Periodos | Semana de lunes a domingo; quincena 1–15 o 16–fin de mes; mes calendario; personalizado con las fechas elegidas (la inicial no puede ser posterior a la final). |
| Qué se reporta | **Todas** las solicitudes del periodo, de ambos tipos; el filtro de estado permite acotar. |
| Estado mostrado | El **estado actual**. No hay historial de cambios, así que no se puede reconstruir el estado en una fecha pasada. |
| Porcentaje de cobertura | `cubierta / (aprobada + asignada + cubierta) × 100`. Excluye `enviada`, `en_revision` y `rechazada`. Sin aprobadas, no está disponible (`null`). |
| Comparación | Contra el intervalo anterior de igual duración y los mismos filtros. Sin base previa, la variación es `null`. |
| Próximos | Estados `aprobada` o `asignada`, dentro del periodo y con `FECHA_INICIO` posterior a hoy. |
| Rechazadas | Solicitudes `rechazada` del periodo con su `MOTIVO_RECHAZO`. |
| Participantes | Los **declarados en la solicitud** (`PARTICIPANTES_*`, solo R01), no una asistencia real. |
| Difusión por medio | `MEDIOS` es un `SET`: se cuenta en JavaScript, un conteo por cada medio marcado. |
| Observaciones | Texto del reporte actual; no se guarda. |
| Quién lo generó | `generado_por` sale de la sesión y `generado_en` del servidor. No se guarda historial de reportes. |

### 7.4 API (`/reportes`)

**`GET /reportes/catalogos`** → `{ tipos, medios, publicos, funciones, responsables: [{ id, nombre }] }`. Los cuatro primeros son listas fijas; `responsables` son los administradores activos.

**`POST /reportes/generar`**

```json
{
  "tipo_periodo": "mensual",
  "fecha_inicio": "2026-12-01",
  "fecha_fin": "2026-12-31",
  "filtros": {
    "tipo": "", "estado": "", "funcion": "", "responsable": "",
    "dirigido_a": "", "medio": "", "con_evidencia": "", "busqueda": ""
  },
  "observaciones": ""
}
```

| Filtro | Efecto |
|---|---|
| `tipo` | `cobertura` o `difusion` |
| `estado` | Uno de los 6 estados |
| `funcion` y `responsable` | Se evalúan sobre la **misma** asignación (por ejemplo, "Diego como fotógrafo") |
| `dirigido_a`, `medio` | `FIND_IN_SET` sobre las columnas `SET` |
| `con_evidencia` | `si` / `no`: existe o no una fila en `coberturas` |
| `busqueda` | Texto en `TITULO` o `SOLICITA` (se escapan `%` y `_`) |

Todos los filtros se aplican igual al periodo actual, al anterior, a las gráficas y a las listas.

**Respuesta:** `encabezado`, `filtros_aplicados`, `resumen` (`total_eventos`, `por_estado`, `aprobados`, `porcentaje_cobertura`, `participantes`, `comparativo`), `graficas` (`eventos_por_estado`, `eventos_por_dia`, `eventos_por_tipo`, `difusion_por_medio`, `carga_por_persona`), `eventos[]`, `proximos_programados[]`, `rechazadas[]` y `observaciones`. Cada evento trae `id`, `titulo`, `solicita`, `tipo`, `estado`, fechas y horas, `participantes_h/m/total`, `medios[]`, `asignados` (nombres separados por coma) y `tiene_evidencia`.

**`GET /reportes/eventos/:id`** → `{ evento }` con los datos de la solicitud, quién la recibió y la revisó, `programa[]`, `asignaciones[]` y `cobertura` (o `null`). Cuando existe cobertura, incluye `cobertura.publicaciones[]` con `red_social`, `enlace_publicacion` y `fecha_publicacion`, consultadas desde `cobertura_publicaciones`.

### 7.5 Front-end

Filtros de periodo y de contenido, resumen con comparativo, gráficas (estado, día, tipo, medio, carga por persona), tabla de solicitudes con detalle en ventana modal, listas de próximos y rechazadas, observaciones y exportación por `window.print()`. El detalle modal muestra las publicaciones registradas por red social (Instagram y Facebook), con su enlace y fecha cuando existe. Las listas de tipos, funciones, medios y públicos están fijas en el componente; solo los responsables vienen del catálogo.

### 7.6 Información candidata original frente a lo disponible

| Categoría propuesta | Disponible hoy |
|---|---|
| Nombre del evento | `TITULO` |
| Fecha del evento | `FECHA_INICIO` / `FECHA_TERMINO` |
| Lugar o sede | **No existe** en el esquema |
| Unidad, facultad u organizador | **No existe** (solo `SOLICITA`, el nombre de la persona) |
| Tipo de evento | **No existe** (`TIPO` es cobertura o difusión) |
| Descripción breve | `OBJETIVO` |
| Cobertura solicitada | `MATERIAL` y programa (R01) |
| Actividades de cobertura realizadas | `coberturas.NOTAS` |
| Asistencia o público alcanzado | Solo la declarada en la solicitud |
| Medios de prensa | `MEDIOS` (R02) |
| Publicaciones y enlaces | `cobertura_publicaciones`: una fila por publicación, con red social, enlace y fecha |
| Evidencias | `ENLACE_EVIDENCIA` (una por solicitud) |

---

## 8. Integración y navegación

**`back-end/server.js`**: montar las rutas **antes** del manejador 404.

```js
app.use('/auth', authRoutes);
app.use('/cobertura', coberturaRoutes);
app.use('/solicitudes', solicitudesRoutes);
app.use('/reportes', reportesRoutes);
// el manejador 404 va siempre al final
```

**`front-end/src/App.jsx`**: `/solicitudes` (`usuario`), `/cobertura` y `/reportes` (`administrador`), cada una con `RutaProtegida` salvo Solicitudes, que ya la incluye por dentro.

**`Layout.jsx`**: los enlaces de cada rol van en **un solo arreglo**. No repetir la clave `administrador` en el objeto: JavaScript se queda con la última y desaparece el otro enlace.

```js
const ENLACES = {
  usuario: [{ a: '/solicitudes', texto: 'Solicitudes' }],
  administrador: [
    { a: '/cobertura', texto: 'Cobertura' },
    { a: '/reportes', texto: 'Reportes' },
  ],
};
```

---

## 9. Registro de cambios de esta etapa

| Área | Cambio | Motivo |
|---|---|---|
| Reportes (back) | Reescrito sobre `solicitudes` y tablas del Módulo 2 | Una sola fuente de datos |
| Reportes (back) | Filtros nuevos: tipo, función, responsable, público, medio, evidencia, búsqueda | Más opciones de filtrado |
| Reportes (back) | Se quitó el filtro de área y el de estado de difusión | La columna de área no existe; ya no hay tabla de difusiones |
| Reportes (back) | Gráfica nueva `carga_por_persona` | Aprovechar `cobertura_asignaciones` |
| Reportes (front) | Reescrito para los 6 estados y los filtros nuevos; botón "Limpiar filtros" | Alinearlo con el back |
| Solicitudes (back) | Reescrito sobre `solicitudes` y `solicitud_programa` | Una sola fuente de datos |
| Solicitudes (back) | Objetivo y hora de inicio obligatorios; públicos validados contra el `SET`; participantes opcionales | Coincidir con el esquema |
| Solicitudes (back) | Validación de la hora de término comparando en segundos | Cerrar un caso que se colaba |
| Solicitudes (front) | Rediseño con el manual; estados del Módulo 2; regla de hora de término | Estética y coherencia |
| Solicitudes (front) | Se quitaron "Área solicitante" y "Tipo de evento" | No se pueden guardar |
| Solicitudes (back y front) | Campo opcional "Texto de publicación" (`TEXTO_PUBLICACION`), con contador y visible en el detalle | Que el solicitante proponga el texto a publicar |
| Layout | Enlaces en un solo arreglo | Corregir la clave duplicada |
| CSS | Barra lateral fija; `Solicitudes.css` nuevo | Barra siempre visible; estilos del módulo |
| Cobertura (front) | Registro separado de enlaces de Instagram y Facebook | El equipo de prensa registra dónde publicó el contenido después de realizar la cobertura; no se solicita esta información al usuario |
| Cobertura (front) | Fecha opcional e independiente para cada publicación | Cada red social puede tener su propia fecha de publicación |
| Cobertura (API) | Envío de publicaciones mediante `publicaciones[]` con `redSocial`, `enlacePublicacion` y `fechaPublicacion` | Permitir cero, una o dos publicaciones asociadas a una cobertura |
| Base de datos | Uso de `cobertura_publicaciones` para almacenar cada enlace por red social | Evitar guardar varios enlaces en una sola columna de `coberturas` |
| Reportes (back y front) | Lectura y visualización de `cobertura.publicaciones[]` en el detalle del evento | Consultar y mostrar por separado los enlaces de Instagram y Facebook |

---

## 10. Consideraciones y limitaciones conocidas

### 10.1 Consideraciones del esquema y compatibilidad

- `solicitudes` no almacena área solicitante, tipo de evento ni lugar o sede.
- Las publicaciones de redes sociales se almacenan en `cobertura_publicaciones`, no en `solicitudes`. La solicitud conserva el boletín (`TEXTO_PUBLICACION`) que envía el usuario; los enlaces de Instagram y Facebook se agregan internamente al registrar la cobertura.
- `coberturas` conserva la evidencia general y las notas. Los enlaces de redes sociales y sus fechas pertenecen a filas independientes de `cobertura_publicaciones`.
- Los estados nuevos deben tener sus clases correspondientes en el CSS de Cobertura y Reportes.
- MySQL antiguo: algunos servidores locales limitan el tamaño del índice y no permiten `usuarios.CORREO VARCHAR(255) UNIQUE` con `utf8mb4`. Un ajuste a `VARCHAR(191)` afecta al login y debe coordinarse antes de aplicarse.
- `usuarios.NOMBRE` y `usuarios.APELLIDOS` están confirmados por el README del login.

### 10.2 Limitaciones conocidas

Sin paginación en el tablero; sin edición ni cancelación de coberturas ya registradas; sin notificaciones por correo; el historial guarda solo a la última persona que recibió y a la última que revisó, no una bitácora completa; la evidencia es solo un enlace.

---

## 11. Cómo hacer los cambios más probables

### Agregar una función de asignación (por ejemplo, `diseno`)
1. `schema.sql` (y migración): agregar el valor al `ENUM` de `cobertura_asignaciones.FUNCION`; en una base existente, `ALTER TABLE ... MODIFY FUNCION ENUM(...)`.
2. `cobertura.controller.js` y `reportes.controller.js`: agregarlo a `FUNCIONES`.
3. `coberturaCatalogos.js` y `Reportes.jsx`: agregarlo con su etiqueta.

### Agregar un estado nuevo
1. `schema.sql` (y migración): agregarlo al `ENUM` de `solicitudes.ESTADO`.
2. `cobertura.controller.js`: agregarlo a `ESTADOS` y crear el endpoint de transición.
3. `reportes.controller.js`: agregarlo a `ESTADOS` y decidir si cuenta como "aprobada" para el porcentaje.
4. Front: `coberturaCatalogos.js` (texto, badge y columna), `AccionesSolicitud.jsx`, `Solicitudes.jsx`, `Reportes.jsx` (más su clase `.report-status--...`).
5. Actualizar este documento.

### Agregar un campo a la solicitud
1. Agregar la columna en `schema.sql` y `migracion_modulo2.sql`, y avisar por PR.
2. Solicitudes: validarla y guardarla en `crearSolicitud`; leerla en `obtenerSolicitud`; añadir el campo al formulario.
3. Cobertura: agregarla al `SELECT` de `obtenerDetalle()` y mostrarla con `<Dato>` en `DetalleSolicitud.jsx`.
4. Reportes: agregarla al detalle y, si se necesita, como filtro (`construirWhere` y `normalizarFiltros`).

### Modificar los datos de publicaciones de una cobertura
Los enlaces por red social se administran en `cobertura_publicaciones`. Si se cambia su estructura, actualizar `schema.sql` y `migracion_modulo2.sql`, el controlador de Cobertura, el controlador de Reportes y los componentes que muestran el detalle (`DetalleSolicitud.jsx` y `Reportes.jsx`).

### Permitir editar la cobertura ya registrada
No existe. Habría que agregar `PUT /solicitudes/:id/cobertura`, con una transacción que actualice `coberturas` y sus filas relacionadas en `cobertura_publicaciones` dentro de `conSolicitudBloqueada`, en estado `cubierta`, y un modo de edición en el front.

---

## 12. Pruebas

| Qué | Estado |
|---|---|
| Módulo 2 completo (base de datos, API y interfaz) | Probado por su autor; ver `Documentacion_Modulo2.md` |
| Validación `validarSolicitud` de Solicitudes, incluida la regla de la hora de término (7 casos) | Probada de forma aislada, sin base de datos |
| Controlador de Reportes, controlador de Solicitudes (INSERT y consultas) y pantallas de Solicitudes y Reportes | **No ejecutados.** Probar contra la base real antes de integrar |

---

## 13. Solución de problemas comunes

| Síntoma | Causa probable |
|---|---|
| "Ruta no encontrada" | La respuesta viene del manejador 404 de `server.js`. Revisar: ruta sin montar, archivo de rutas faltante, montaje **después** del 404, prefijo distinto entre front y back (por ejemplo `/api`), o servidor sin reiniciar. Confirmar la URL y el método en la pestaña Network del navegador. |
| Aparece solo un enlace de administrador en la barra | Clave `administrador` duplicada en `ENLACES` (ver sección 8). |
| La barra lateral se pierde al hacer scroll | Falta `position: sticky` y `align-items: flex-start`, o un ancestro tiene `overflow` (ver 4.5). |
| El reporte sale vacío al elegir filtros | Los filtros actúan dentro del periodo; probar con un periodo más amplio. |
| El INSERT de Solicitudes falla | Faltan `objetivo` u `horaInicio` (son `NOT NULL`), o un valor de `dirigidoA` no está en el `SET`. |
| Los usuarios del seed no pueden entrar | La `PEPPER_1` del `.env` no es la de `.env.example`; regenerar los hashes. |
| Insignias sin color | Falta una clase `badge--...` o `.report-status--...` (ver 10.2). |