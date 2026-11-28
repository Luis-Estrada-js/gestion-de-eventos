# Módulo de inicio de sesión

Sistema de gestión de cobertura de eventos · Departamento de prensa y difusión

Este documento describe el módulo de autenticación: inicio de sesión, cierre de sesión y registro. No incluye recuperación de contraseña (se decidirá en una segunda entrega).

---

## 1. Qué hace el módulo

| Función | Descripción |
|---|---|
| Iniciar sesión | Valida correo y contraseña, crea la sesión y redirige según el rol. |
| Cerrar sesión | Destruye la sesión en el servidor y vuelve al login. |
| Registro | Crea una cuenta nueva. **Siempre con rol `usuario`.** |
| Protección por rol | Cada módulo solo es accesible para su tipo de usuario, en el front y en el back. |

**Destino por rol**

| Rol | Ruta | Módulo |
|---|---|---|
| `usuario` | `/solicitudes` | Módulo 1 · Solicitudes |
| `administrador` | `/cobertura` | Módulo 2 · Cobertura |

Las pantallas de Solicitudes y Cobertura son **temporales** (solo muestran "Bienvenido, nombre" y el botón de cerrar sesión). Se reemplazan al construir los módulos reales.

---

## 2. Tecnologías

- **Front-end:** React, Vite, JavaScript, `react-router-dom`. Estilos propios del manual de diseño (no se usa Bootstrap en el login).
- **Back-end:** Node, Express, MySQL (`mysql2`), `express-session`, `cors`, `bcryptjs`, `dotenv`, `ejs` (instalado por el stack, no se usa en este módulo). Además se usa el módulo nativo `node:crypto` para la pimienta (no requiere instalación).

---

## 3. Estructura de archivos

Solo se listan los archivos de este módulo.

```
gestion-de-eventos/
├── back-end/
│   ├── .env.example                  Plantilla de variables de entorno
│   ├── server.js                     Arranque, CORS, sesión y rutas
│   ├── config/
│   │   └── db.js                     Conexión a MySQL (pool)
│   ├── controllers/
│   │   └── auth.controller.js        Lógica de login, registro, logout y sesión
│   ├── routes/
│   │   └── auth.routes.js            Define los endpoints /auth/*
│   ├── middlewares/
│   │   ├── auth.js                   requiereSesion y requiereRol
│   │   └── limiteIntentos.js         Rate limiting de login y registro
│   ├── utils/
│   │   └── contrasena.js             Hash y verificación de contraseñas (pimienta versionada + bcrypt)
│   ├── scripts/
│   │   └── generar-hash.js           Genera hashes para el seed.sql
│   └── database/
│       ├── schema.sql                Crea la base y la tabla usuarios
│       ├── migracion_version_pepper.sql  Añade VERSION_PEPPER a una base ya existente
│       └── seed.sql                  Usuarios de prueba
└── front-end/src/
    ├── main.jsx                      BrowserRouter + AuthProvider
    ├── App.jsx                       Definición de rutas
    ├── index.css                     Tokens y reset del manual de diseño
    ├── App.css                       Componentes del manual + avisos
    ├── components/
    │   ├── AuthContext.jsx           Estado de sesión y llamadas al servidor
    │   ├── RutaProtegida.jsx         Restringe una ruta por rol
    │   ├── RutaPublica.jsx           Redirige si ya hay sesión (login/registro)
    │   ├── AuthLayout.jsx            Estructura común de login y registro
    │   └── Layout.jsx                Barra lateral + contenido de los módulos
    └── screens/
        ├── Login.jsx
        ├── Registro.jsx
        ├── users/Solicitudes.jsx     TEMPORAL (Módulo 1)
        └── admins/Cobertura.jsx      TEMPORAL (Módulo 2)
```

---

## 4. Base de datos

- **Motor:** MySQL (XAMPP).
- **Nombre de la base:** `gestion_eventos` (todos los desarrolladores deben usar el mismo).
- **Codificación:** `utf8mb4` / `utf8mb4_unicode_ci`.

### Tabla `usuarios`

| Columna | Tipo | Notas |
|---|---|---|
| `ID` | BIGINT AUTO_INCREMENT | Clave primaria |
| `NOMBRE` | VARCHAR(100) | Obligatorio |
| `APELLIDOS` | VARCHAR(100) | Obligatorio |
| `CORREO` | VARCHAR(255) | Obligatorio, único |
| `CONTRASENA_HASH` | VARCHAR(255) | Hash bcrypt (incluye la sal), nunca la contraseña en texto |
| `VERSION_PEPPER` | TINYINT UNSIGNED | Versión de pimienta con la que se calculó el hash. Por defecto 1 |
| `ROL` | ENUM('usuario','administrador') | Por defecto `usuario` |
| `TELEFONO` | VARCHAR(20) | Opcional |
| `ACTIVO` | BOOLEAN | Por defecto verdadero; si es falso no puede entrar |
| `ULTIMO_ACCESO` | TIMESTAMP NULL | Se actualiza en cada login |
| `CREADO_EN` | TIMESTAMP | Automático |
| `ACTUALIZADO_EN` | TIMESTAMP | Automático (ON UPDATE) |

Índice: `IDX_USUARIOS_ROL` sobre `ROL`.

> **Sobre la sal:** no existe una columna `SAL`. bcrypt genera una sal aleatoria distinta para cada contraseña y la guarda dentro del propio valor de `CONTRASENA_HASH`, de modo que `bcrypt.compare()` la extrae por sí solo. No se debe añadir una columna aparte.
>
> **Sobre la pimienta:** el valor secreto no se guarda en la base; vive únicamente en el `.env` del servidor (ver sección 7). En la base solo se guarda `VERSION_PEPPER`, el número que indica cuál de las pimientas se usó para cada usuario (necesario para poder rotarla).

> **Si ya tienes la base creada**, ejecuta `back-end/database/migracion_version_pepper.sql` y, en el `.env`, renombra `PEPPER` a `PEPPER_1` (mismo valor) y agrega `PEPPER_ACTUAL=1`. En `schema.sql` debe incluirse la columna `VERSION_PEPPER TINYINT UNSIGNED NOT NULL DEFAULT 1` justo después de `CONTRASENA_HASH`.

### Cómo crearla

En phpMyAdmin, pestaña **SQL**, ejecutar en este orden:

1. `back-end/database/schema.sql`
2. `back-end/database/seed.sql`

> Si alguien modifica una tabla, debe editar `schema.sql` y avisarlo en el PR, para que todos mantengan el mismo esquema.

### Usuarios de prueba (`seed.sql`)

| Correo | Contraseña | Rol |
|---|---|---|
| `admin@eventos.test` | `Admin1234` | administrador |
| `usuario@eventos.test` | `Usuario1234` | usuario |

Solo para desarrollo. No usar estas credenciales en producción.

**Importante:** los hashes del `seed.sql` dependen de la pimienta. Se calcularon con la `PEPPER_1` de desarrollo que viene en `.env.example`; si alguien usa otra, no podrá entrar con estos usuarios. Para regenerarlos:

```bash
cd back-end
node scripts/generar-hash.js Admin1234
node scripts/generar-hash.js Usuario1234
```

El script imprime la versión y el hash. Pegar el hash en la columna `CONTRASENA_HASH` del `seed.sql`; los usuarios del seed quedan con `VERSION_PEPPER = 1` (el valor por defecto), así que conviene mantener `PEPPER_1` sin cambios.

**Crear un administrador:** el registro público nunca crea administradores. Se crea un usuario normal y luego se cambia el rol en la base:

```sql
UPDATE usuarios SET ROL = 'administrador' WHERE CORREO = 'correo@ejemplo.com';
```

---

## 5. Configuración y puesta en marcha

### Variables de entorno (`back-end/.env`)

Copiar `.env.example` a `.env` y ajustar. **El `.env` no se sube a Git** (debe estar en `.gitignore`).

```
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=gestion_eventos
SESSION_SECRET=un-texto-largo-y-aleatorio
PEPPER_1=un-secreto-distinto-de-minimo-32-caracteres
PEPPER_ACTUAL=1
FRONT_URL=http://localhost:5173
```

- Las pimientas se llaman `PEPPER_1`, `PEPPER_2`, etc. `PEPPER_ACTUAL` indica cuál se usa para los hashes nuevos; las demás se conservan para verificar a los usuarios que aún no migran (ver "Rotar la pimienta" en la sección 7).
- `SESSION_SECRET` y todas las `PEPPER_n` deben ser **valores distintos** entre sí.
- Cada pimienta debe tener al menos 32 caracteres. Para generar una:

```bash
node --input-type=module -e "import c from 'node:crypto'; console.log(c.randomBytes(32).toString('hex'))"
```

- En `.env.example` se deja una `PEPPER_1` **solo de desarrollo**, compartida por todo el equipo (necesaria para que funcionen los usuarios del seed). En producción debe usarse otra, generada aparte y nunca subida a Git.
- `server.js` debe comenzar con `import 'dotenv/config';` y, justo después de cargar las variables, llamar a `validarPimientas()` (de `utils/contrasena.js`) para que el servidor no arranque con una configuración incorrecta.

### Back-end

```bash
cd back-end
npm install express mysql2 cors express-session ejs bcryptjs dotenv express-rate-limit
npm pkg set type=module scripts.dev="node --watch server.js"
npm run dev
```

El servidor queda en `http://localhost:3000`.

### Front-end

```bash
cd front-end
npm install react-router-dom
npm run dev
```

La app queda en `http://localhost:5173`.

### Flujo de Git

```bash
git checkout -b modulo-login
git add .
git commit -m "Módulo de inicio de sesión"
git push -u origin modulo-login
gh pr create --title "Módulo de inicio de sesión" --body "Descripción de los cambios"
```

---

## 6. API del back-end

Base: `http://localhost:3000/auth`. Todas las peticiones desde el front usan `credentials: 'include'` para enviar la cookie de sesión.

### `POST /auth/login`

Cuerpo: `{ "correo": "...", "contrasena": "..." }`

| Código | Significado |
|---|---|
| 200 | `{ usuario: { id, nombre, apellidos, correo, rol } }` y se crea la sesión |
| 400 | Faltan datos |
| 401 | Correo o contraseña incorrectos (mismo mensaje en ambos casos) |
| 403 | Cuenta desactivada |
| 429 | Demasiados intentos fallidos (ver sección 7) |

### `POST /auth/registro`

Cuerpo: `{ nombre, apellidos, correo, telefono?, contrasena }`

| Código | Significado |
|---|---|
| 201 | Cuenta creada |
| 400 | Datos inválidos (correo mal formado, contraseña de menos de 8 o más de 72 caracteres, etc.) |
| 409 | El correo ya existe |
| 429 | Demasiados registros desde la misma IP |

El rol **no se acepta del formulario**: siempre se guarda `usuario`.

### `POST /auth/logout`

Destruye la sesión y borra la cookie `sid`. Responde 200.

### `GET /auth/sesion`

Devuelve el usuario de la sesión activa (200) o 401 si no hay sesión. El front lo consulta al abrir la app.

---

## 7. Sesión y seguridad

### Contraseñas: sal y pimienta

El flujo completo para guardar una contraseña es:

```
contraseña → HMAC-SHA256 con PEPPER_n → bcrypt (sal aleatoria, 10 rondas) → CONTRASENA_HASH
                                                                         + VERSION_PEPPER = n
```

| Elemento | Dónde vive | Qué protege |
|---|---|---|
| **Sal** | Dentro del hash bcrypt, en `CONTRASENA_HASH` | Evita que dos usuarios con la misma contraseña tengan el mismo hash y hace inútiles las tablas precalculadas (rainbow tables). Es única por contraseña y generada automáticamente. |
| **Pimienta** | Variables `PEPPER_n` del `.env` (nunca en la base) | Si alguien obtiene solo la base de datos (inyección SQL, respaldo filtrado), no puede atacar los hashes sin este secreto. |
| **Versión de pimienta** | Columna `VERSION_PEPPER` | Indica con qué pimienta se calculó cada hash, para poder tener varias a la vez y rotarlas sin forzar restablecimientos. |

Toda la lógica está en `utils/contrasena.js`, que exporta:

| Función | Uso |
|---|---|
| `hashearContrasena(contrasena, version?)` | Devuelve `{ hash, version }`. Ambos valores se guardan (`CONTRASENA_HASH` y `VERSION_PEPPER`). Sin `version` usa la actual. |
| `verificarContrasena(contrasena, hash, version)` | Verifica con la pimienta de esa versión. |
| `necesitaActualizarse(version)` | `true` si el hash usa una pimienta que ya no es la actual. |
| `versionActual()` | Valor de `PEPPER_ACTUAL`. |
| `validarPimientas()` | Se llama al arrancar el servidor; falla si falta la pimienta actual o es corta. |

Uso en `auth.controller.js`:

```js
import {
  hashearContrasena,
  verificarContrasena,
  necesitaActualizarse,
  versionActual,
} from '../utils/contrasena.js';

// Registro
const { hash, version } = await hashearContrasena(contrasena);
await db.query(
  'INSERT INTO usuarios (NOMBRE, APELLIDOS, CORREO, CONTRASENA_HASH, VERSION_PEPPER, TELEFONO) VALUES (?, ?, ?, ?, ?, ?)',
  [nombre, apellidos, correo, hash, version, telefono || null]
);

// Login: el SELECT debe incluir CONTRASENA_HASH y VERSION_PEPPER
const usuario = filas[0];
const coincide = await verificarContrasena(
  contrasena,
  usuario ? usuario.CONTRASENA_HASH : HASH_RELLENO,
  usuario ? usuario.VERSION_PEPPER : versionActual()
);
// ... si no coincide, usuario inexistente o cuenta desactivada: responder como ya se hace ...

// Contraseña correcta: migrar el hash a la pimienta actual si hace falta
if (necesitaActualizarse(usuario.VERSION_PEPPER)) {
  try {
    const nuevo = await hashearContrasena(contrasena);
    await db.query(
      'UPDATE usuarios SET CONTRASENA_HASH = ?, VERSION_PEPPER = ? WHERE ID = ?',
      [nuevo.hash, nuevo.version, usuario.ID]
    );
  } catch (err) {
    console.error('No se pudo actualizar el hash de la contraseña:', err);
  }
}
```

Reglas:

- **Nunca** llamar a `bcrypt.hash` / `bcrypt.compare` directamente desde otros módulos; usar siempre `utils/contrasena.js`.
- Las pimientas se leen dentro de las funciones (no al cargar el archivo) para evitar problemas de orden con `dotenv`.
- Aplicar el HMAC antes de bcrypt también elimina el límite técnico de 72 caracteres de bcrypt; la validación de 8 a 72 caracteres se mantiene por consistencia.
- **Si se pierde una pimienta, los usuarios que dependen de ella no podrán iniciar sesión.** Guardar un respaldo de todas las pimientas en un gestor de secretos, separado del respaldo de la base de datos.
- Si un usuario tiene una `VERSION_PEPPER` cuya `PEPPER_n` no existe en el `.env`, el servidor responde con error 500 en su login (es un error de configuración, no de credenciales).

### Rotar la pimienta

La rotación es gradual: cada usuario se migra solo, la próxima vez que inicia sesión con su contraseña correcta (único momento en que el servidor la conoce).

1. Generar una pimienta nueva (comando de la sección 5).
2. En el `.env`, **conservar** las anteriores y agregar la nueva, cambiando la actual:

   ```
   PEPPER_1=valor-antiguo
   PEPPER_2=valor-nuevo
   PEPPER_ACTUAL=2
   ```

3. Reiniciar el servidor. Desde ese momento los registros y cambios de contraseña usan la versión 2, y los usuarios con versión 1 siguen entrando y se actualizan automáticamente al iniciar sesión.
4. Seguir el avance con:

   ```sql
   SELECT VERSION_PEPPER, COUNT(*) AS TOTAL FROM usuarios GROUP BY VERSION_PEPPER;
   ```

5. Cuando ya no quede nadie en la versión antigua, se puede retirar esa `PEPPER_n` del `.env`. Si quedan cuentas inactivas que nunca iniciarán sesión, o la pimienta antigua se filtró y no se puede esperar, hay que forzar un restablecimiento de contraseña a esos usuarios (cuando exista la recuperación de contraseña) y retirar la pimienta de todos modos.

Si la causa de la rotación es una **filtración**, el paso 5 es urgente: mientras la pimienta vieja siga en uso, los hashes de los usuarios que no han migrado conservan la debilidad.

### Sesión y otras medidas

- **Sesión por cookie** (`express-session`), nombre `sid`, `httpOnly`, `sameSite: lax`, duración de 8 horas.
- **Contraseñas** con `bcryptjs` (10 rondas), compatible con hashes `bcrypt`, precedido de HMAC con pimienta.
- La sesión se **regenera** al iniciar sesión (evita fijación de sesión).
- El error de login es **genérico** y se compara contra un hash de relleno (a través de `verificarContrasena`) aunque el correo no exista, para no revelar qué correos están registrados.
- Todas las consultas SQL usan **parámetros** (`?`), sin concatenar texto.
- **Rate limiting** (`middlewares/limiteIntentos.js`, paquete `express-rate-limit`):

  | Ruta | Límite | Ventana | Qué cuenta |
  |---|---|---|---|
  | `POST /auth/login` | 5 por IP + correo | 15 min | Solo intentos fallidos |
  | `POST /auth/login` | 30 por IP | 15 min | Solo intentos fallidos |
  | `POST /auth/registro` | 10 por IP | 1 hora | Todas las peticiones |

  Al superar el límite el servidor responde `429` con `{ mensaje: "..." }` y el encabezado `Retry-After`. El límite por cuenta se combina con la IP para que nadie pueda bloquear la cuenta de otra persona. Un login exitoso no consume intentos.
- **CORS** acepta únicamente el origen de `FRONT_URL`, con credenciales.

### Limitaciones actuales (a mejorar)

- Las sesiones viven en **memoria**: se pierden al reiniciar el servidor. Para producción usar un almacén persistente.
- `cookie.secure` está en `false`; debe ser `true` al usar HTTPS.
- Los contadores del rate limiting viven en **memoria**: se reinician con el servidor. Para producción usar un almacén compartido (por ejemplo Redis).
- Detrás de un proxy o balanceador (producción) hay que configurar `app.set('trust proxy', ...)`; si no, todos los usuarios compartirán la misma IP y se bloquearán entre sí.
- No hay recuperación de contraseña.
- La rotación de pimienta depende de que los usuarios inicien sesión: las cuentas inactivas conservan su pimienta antigua hasta que lo hagan.

---

## 8. Front-end

### Rutas (`App.jsx`)

| Ruta | Acceso | Pantalla |
|---|---|---|
| `/` | Todos | Redirige según el rol (o a `/login` sin sesión) |
| `/login` | Sin sesión | Inicio de sesión |
| `/registro` | Sin sesión | Crear cuenta |
| `/solicitudes` | Solo `usuario` | Módulo 1 (temporal) |
| `/cobertura` | Solo `administrador` | Módulo 2 (temporal) |
| `*` | Todos | Redirige a `/` |

Si alguien con sesión entra a `/login`, es enviado a su módulo. Si un usuario intenta entrar al módulo del otro rol, es devuelto al suyo.

### Componentes clave

- **`AuthContext`**: guarda el usuario en sesión y expone `iniciarSesion`, `registrar`, `cerrarSesion`, `usuario` y `cargando`. También define `RUTA_INICIO` (destino de cada rol). Se usa con el hook `useAuth()`.
- **`RutaProtegida`**: `<RutaProtegida roles={['administrador']}>...</RutaProtegida>`.
- **`Layout`**: barra lateral con el enlace del módulo, nombre y rol del usuario, y botón de cerrar sesión. Los módulos envuelven su pantalla con él.

### Estilos

Se siguen las clases del manual de diseño (`.login__*`, `.card`, `.field__*`, `.btn`, `.sidebar__*`, etc.). Se añadió `.notice`, `.notice--error` y `.notice--ok` para los avisos de formulario. Un solo botón primario por vista, controles de 44 px, y el estado siempre indicado con texto además de color.

---

## 9. Guía para los demás módulos

### Crear una pantalla nueva

1. Crear el archivo en `screens/users/` (Módulo 1) o `screens/admins/` (Módulos 2 y 3).
2. Envolver el contenido con `<Layout>`.
3. Reemplazar la pantalla temporal en `App.jsx`, o agregar la ruta dentro de `<RutaProtegida roles={[...]}>`.
4. Agregar el enlace en `ENLACES` de `components/Layout.jsx`.

### Proteger rutas del back-end (obligatorio)

Ocultar una pantalla en React **no protege los datos**. Toda ruta del back que entregue o modifique información debe usar los middlewares:

```js
import { requiereSesion, requiereRol } from '../middlewares/auth.js';

// Solo administradores
router.use(requiereSesion, requiereRol('administrador'));

// O en una ruta concreta, para cualquier usuario con sesión
router.get('/mis-solicitudes', requiereSesion, listarMisSolicitudes);
```

El usuario de la sesión está disponible como `req.session.usuario` (`id`, `nombre`, `apellidos`, `correo`, `rol`). Para filtrar "mis solicitudes" usar siempre `req.session.usuario.id`, nunca un id enviado por el cliente.

### Llamadas al servidor desde el front

Usar `fetch` con `credentials: 'include'`, igual que `AuthContext.jsx`; si no, el servidor no recibe la cookie de sesión.

### Si algún módulo necesita crear o cambiar contraseñas

Usar siempre `hashearContrasena` y `verificarContrasena` de `utils/contrasena.js`, para que todas las contraseñas sigan el mismo esquema (pimienta versionada + bcrypt). `hashearContrasena` devuelve `{ hash, version }`: hay que guardar **ambos** (`CONTRASENA_HASH` y `VERSION_PEPPER`).

---

## 10. Pendiente

- Recuperación de contraseña (a definir con el equipo; la opción estándar es correo con enlace de un solo uso y expiración).
- Módulo de gestión de usuarios para crear administradores desde la app.
- Persistencia de sesiones y `secure: true` para producción.
- Restablecimiento forzado de contraseña para cuentas que sigan con una pimienta retirada (depende de la recuperación de contraseña).
- Respaldo de todas las pimientas (`PEPPER_n`) de producción en un gestor de secretos.
