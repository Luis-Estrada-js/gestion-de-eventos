# Módulo 3: Reportes de eventos

## Propósito y usuarios

El módulo permite al equipo de Prensa y Difusión consultar la actividad de cobertura y difusión de eventos universitarios durante un periodo. El reporte se presenta en pantalla y se puede imprimir o guardar como PDF desde el navegador.

El acceso está integrado para el rol `administrador`, tanto en la ruta de React como en las rutas del servidor. Las adiciones aplicadas a la copia local están descritas en [integracion-reportes.md](./integracion-reportes.md) para poder replicarlas al compartir el cambio con el equipo.

## Funciones implementadas

- Selección de periodo semanal, quincenal, mensual o personalizado.
- Filtros opcionales por área, tipo de evento y estado de cobertura.
- Resumen de eventos por estado, porcentaje de cobertura, participantes y comparación con el intervalo anterior de igual duración.
- Gráficas de eventos por estado, día y tipo, además de difusiones agrupadas por medio.
- Tabla de eventos con acceso a un detalle que consulta programa, audiencias y acciones de difusión.
- Listas de próximos programados y eventos rechazados o no cubiertos con su motivo.
- Campo de observaciones incluido en el reporte generado; no se guarda como reporte histórico.
- Vista de impresión con encabezado, fecha de generación y numeración de página para exportar mediante “Guardar como PDF”.
- Estado vacío cuando no hay resultados para el periodo y filtros seleccionados.

## Reglas del reporte

- Los intervalos de fecha son inclusivos y seleccionan eventos cuya `fecha_inicio` cae dentro del intervalo.
- Semana: lunes a domingo. Quincena: del 1 al 15 o del 16 al último día del mes. Mes: mes calendario.
- El filtro `estado` se aplica a `estado_cobertura`.
- Para el porcentaje de cobertura, se consideran aprobados los eventos `programado`, `cubierto` o `no_cubierto`. La fórmula es `cubiertos / aprobados * 100`. Si no hay aprobados, el porcentaje no está disponible.
- Los estados de difusión se guardan por acción/medio, porque un evento puede tener más de una difusión con resultados distintos.
- La comparación usa el mismo número de días inmediatamente anterior y los mismos filtros. Si no hay eventos en el intervalo anterior, la variación porcentual no está disponible.
- Los próximos programados deben estar dentro del periodo y tener fecha posterior a la fecha actual.
- Los agregados y gráficas se calculan con consultas SQL agrupadas; el servidor no obtiene esos valores sumando una lista completa en memoria.

## Modelo de datos

Las tablas se crean con la migración `back-end/database/migrations/001_reportes_eventos.sql`:

- `eventos`: datos generales, periodo, participantes y estado de cobertura.
- `eventos_dirigido_a`: audiencias múltiples del evento.
- `programa_evento`: actividades e invitados asociados al evento.
- `difusiones`: una fila por medio/acción, con calendario, texto, enlace y estado propio.
- `difusiones_dirigido_a`: audiencias de cada difusión, que pueden diferir de la audiencia general del evento.
- `schema_migrations`: registro de migraciones ya aplicadas.

El estado de difusión no se almacena como un único valor en `eventos`, ya que los diferentes medios de un mismo evento pueden estar en estados distintos. La respuesta del reporte presenta los estados encontrados en sus difusiones.

## API

Base local: `http://localhost:3000/reportes`. Todas las rutas requieren sesión y rol `administrador`.

### `GET /reportes/catalogos`

Devuelve áreas y tipos de evento existentes para poblar los filtros.

### `POST /reportes/generar`

Recibe JSON:

```json
{
  "tipo_periodo": "mensual",
  "fecha_inicio": "2026-11-01",
  "fecha_fin": "2026-11-30",
  "filtros": { "area": "", "tipo_evento": "", "estado": "" },
  "observaciones": ""
}
```

Devuelve encabezado, filtros aplicados, resumen, agregados para las gráficas, eventos, próximos programados, rechazados/no cubiertos y observaciones. `generado_por` se obtiene de la sesión y `generado_en` del servidor.

### `GET /reportes/eventos/:id`

Devuelve el detalle de un evento, programa, audiencias y difusiones.

## Migraciones y datos de ejemplo

El servidor aplica automáticamente al iniciar los archivos `.sql` de `back-end/database/migrations` que aún no figuren en `schema_migrations`. La base `gestion_eventos` debe existir; primero se ejecutan `back-end/database/schema.sql` y `back-end/database/seed.sql` para la tabla y cuentas del módulo de inicio de sesión.

Después del primer arranque del back-end, puede ejecutarse `back-end/database/seed-reportes.sql` para cargar eventos de ejemplo. Es opcional y utiliza identificadores fijos de desarrollo con `INSERT IGNORE` para que pueda repetirse sin duplicar esos ejemplos.

## Ejecución local

1. Iniciar MySQL desde XAMPP y confirmar los valores locales en `back-end/.env` (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`; el puerto predeterminado es 3306). Mantener las variables `SESSION_SECRET`, `PEPPER_1` y `PEPPER_ACTUAL` que requiere la versión actual del módulo de inicio de sesión.
2. Si la base existente todavía no tiene `usuarios.VERSION_PEPPER`, aplicar una sola vez `back-end/database/migracion_version_pepper.sql`, siguiendo el README del proyecto. No ejecutar esa alteración si la columna ya existe.
3. Desde `back-end`, ejecutar `npm run dev`; la primera ejecución aplica la migración de reportes.
4. Desde otra terminal, dentro de `front-end`, ejecutar `npm run dev`.
5. Iniciar sesión con un usuario de rol `administrador` y abrir `/reportes` desde el menú. Para cuentas de prueba, consultar `back-end/database/seed.sql`.

## Archivos principales

- `back-end/database/migrate.js`: ejecución ordenada de migraciones pendientes.
- `back-end/database/migrations/001_reportes_eventos.sql`: tablas e índices del módulo.
- `back-end/controllers/reportes.controller.js`: validación, consultas agregadas y respuesta del reporte.
- `back-end/routes/reportes.routes.js`: rutas protegidas del servidor.
- `front-end/src/screens/admins/Reportes.jsx`: filtros, vista, gráficas, detalle y exportación por impresión.
- `front-end/src/App.css`: estilos del módulo y reglas de impresión.
