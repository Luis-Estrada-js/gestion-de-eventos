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
- **Back-end:** Node, Express, MySQL (`mysql2`), `express-session`, `cors`, `bcryptjs`, `dotenv`, `ejs` (instalado por el stack, no se usa en este módulo).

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
│   │   └── auth.js                   requiereSesion y requiereRol
│   └── database/
│       ├── schema.sql                Crea la base y la tabla usuarios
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
| `CONTRASENA_HASH` | VARCHAR(255) | Hash bcrypt, nunca la contraseña en texto |
| `ROL` | ENUM('usuario','administrador') | Por defecto `usuario` |
| `TELEFONO` | VARCHAR(20) | Opcional |
| `ACTIVO` | BOOLEAN | Por defecto verdadero; si es falso no puede entrar |
| `ULTIMO_ACCESO` | TIMESTAMP NULL | Se actualiza en cada login |
| `CREADO_EN` | TIMESTAMP | Automático |
| `ACTUALIZADO_EN` | TIMESTAMP | Automático (ON UPDATE) |

Índice: `IDX_USUARIOS_ROL` sobre `ROL`.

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
FRONT_URL=http://localhost:5173
```

### Back-end

```bash
cd back-end
npm install express mysql2 cors express-session ejs bcryptjs dotenv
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

### `POST /auth/registro`

Cuerpo: `{ nombre, apellidos, correo, telefono?, contrasena }`

| Código | Significado |
|---|---|
| 201 | Cuenta creada |
| 400 | Datos inválidos (correo mal formado, contraseña de menos de 8 o más de 72 caracteres, etc.) |
| 409 | El correo ya existe |

El rol **no se acepta del formulario**: siempre se guarda `usuario`.

### `POST /auth/logout`

Destruye la sesión y borra la cookie `sid`. Responde 200.

### `GET /auth/sesion`

Devuelve el usuario de la sesión activa (200) o 401 si no hay sesión. El front lo consulta al abrir la app.

---

## 7. Sesión y seguridad

- **Sesión por cookie** (`express-session`), nombre `sid`, `httpOnly`, `sameSite: lax`, duración de 8 horas.
- **Contraseñas** con `bcryptjs` (10 rondas). Compatible con hashes `bcrypt`.
- La sesión se **regenera** al iniciar sesión (evita fijación de sesión).
- El error de login es **genérico** y se compara contra un hash de relleno aunque el correo no exista, para no revelar qué correos están registrados.
- Todas las consultas SQL usan **parámetros** (`?`), sin concatenar texto.
- **CORS** acepta únicamente el origen de `FRONT_URL`, con credenciales.

### Limitaciones actuales (a mejorar)

- Las sesiones viven en **memoria**: se pierden al reiniciar el servidor. Para producción usar un almacén persistente.
- `cookie.secure` está en `false`; debe ser `true` al usar HTTPS.
- No hay límite de intentos de login (rate limiting).
- No hay recuperación de contraseña.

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

---

## 10. Pendiente

- Recuperación de contraseña (a definir con el equipo; la opción estándar es correo con enlace de un solo uso y expiración).
- Módulo de gestión de usuarios para crear administradores desde la app.
- Persistencia de sesiones y `secure: true` para producción.
