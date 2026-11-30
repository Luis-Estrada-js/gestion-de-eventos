# Integración del módulo de reportes

El módulo se desarrolla y prueba primero en una copia local del proyecto. En esa copia, los puntos de integración indicados aquí ya se añadieron sin reemplazar el contenido previo de los archivos. Esta guía permite replicar las mismas adiciones cuando el equipo decida subirlas al repositorio.

## 1. Back-end

### Imports de `back-end/server.js`

Se agregaron junto a los imports actuales. Para replicar la integración en otra copia, añadir:

```js
import { pool } from './config/db.js';
import { ejecutarMigraciones } from './database/migrate.js';
import reportesRoutes from './routes/reportes.routes.js';
```

### Montaje de la ruta

Se agregó junto a `app.use('/auth', authRoutes);`, antes del manejador 404. Para replicar, añadir:

```js
app.use('/reportes', reportesRoutes);
```

### Aplicación de migraciones

Se agregó antes de `app.listen(...)`. Para replicar, añadir:

```js
await ejecutarMigraciones(pool);
```

El back-end ya está configurado como módulo ES (`"type": "module"`), por lo que admite `await` en el nivel superior. La base `gestion_eventos` y la tabla `usuarios` deben existir antes de arrancar el servidor.

## 2. Front-end

### Ruta en `front-end/src/App.jsx`

Se agregó el import junto a las pantallas administrativas. Para replicar, añadir:

```jsx
import Reportes from './screens/admins/Reportes';
```

Se agregó la ruta antes de la ruta comodín `*`. Para replicar, añadir:

```jsx
<Route
  path="/reportes"
  element={<RutaProtegida roles={['administrador']}><Reportes /></RutaProtegida>}
/>
```

### Enlace de navegación en `front-end/src/components/Layout.jsx`

Después de declarar `ENLACES`, se agregó:

```js
ENLACES.administrador.push({ a: '/reportes', texto: 'Reportes' });
```

## 3. Migraciones y datos de ejemplo

Los archivos nuevos de `back-end/database/migrations` crean las tablas del módulo. `migrate.js` registra y aplica cada archivo una sola vez. Al integrar, el líder debe agregar las llamadas de migración antes de abrir el puerto del servidor.

Después de arrancar el back-end y confirmar que se aplicó `001_reportes_eventos.sql`, se puede ejecutar manualmente `back-end/database/seed-reportes.sql` para añadir eventos de ejemplo.

## 4. Puerto de MySQL no estándar (opcional)

El entorno previsto es XAMPP y el pool usa el puerto MySQL predeterminado 3306. Si la instancia MySQL de XAMPP del equipo requiere otro puerto, se puede añadir dentro de la configuración del pool en `back-end/config/db.js`:

```js
port: Number(process.env.DB_PORT || 3306),
```

Y documentar `DB_PORT` en la configuración local. Esta opción no se necesita cuando el servidor MySQL escucha en 3306.

## 5. MySQL antiguo y correo de usuarios

La copia original declara `usuarios.CORREO` como `VARCHAR(255) UNIQUE`. Algunos servidores locales antiguos limitan el tamaño del índice y no permiten crear esa tabla con `utf8mb4`. La base utilizada para el desarrollo local puede requerir un ajuste coordinado a `VARCHAR(191)` en el esquema base y en su validación de registro. Ese ajuste afecta al módulo de inicio de sesión, por lo que no se incluyó dentro de los archivos nuevos de Reportes; debe aprobarlo el líder por separado.

## Archivos nuevos del módulo

- `back-end/database/migrate.js`
- `back-end/database/migrations/001_reportes_eventos.sql`
- `back-end/database/seed-reportes.sql`
- `back-end/controllers/reportes.controller.js`
- `back-end/routes/reportes.routes.js`
- `front-end/src/screens/admins/Reportes.jsx`
- `front-end/src/screens/admins/Reportes.css`
- `docs/reportes-eventos.md`
