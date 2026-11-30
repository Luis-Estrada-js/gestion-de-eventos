# Contexto de desarrollo: módulo de reportes

## Propósito

Definir el contexto funcional y técnico inicial para desarrollar el módulo de reportes de una aplicación web universitaria. Este documento se limita al módulo de reportes y a sus dependencias con los demás módulos; no especifica ni implementa código.

## Aplicación y usuarios

La aplicación está compuesta por cuatro módulos:

1. **Inicio de sesión:** identifica a los usuarios y permite determinar sus permisos.
2. **Solicitud del evento:** permite a usuarios de la universidad solicitar cobertura para sus eventos.
3. **Cobertura del evento:** permite al equipo de prensa y difusión registrar la cobertura que se realizó.
4. **Reportes:** permite al equipo de prensa y difusión consultar y generar reportes a partir de la información almacenada.

Los solicitantes y el equipo de prensa y difusión son grupos con funciones distintas. El módulo de reportes está dirigido a los encargados de prensa y difusión.

## Guía técnica existente

El README del módulo de inicio de sesión describe la base tecnológica actual de la aplicación. Se toma como referencia para la integración del módulo de reportes:

- **Interfaz:** React, Vite y JavaScript, con `react-router-dom`.
- **Servidor:** Node.js y Express.
- **Base de datos:** MySQL, con el nombre `gestion_eventos` y codificación `utf8mb4`.
- **Entorno de ejecución previsto:** XAMPP. El SQL del módulo usa sintaxis de MySQL/InnoDB y no depende de WAMP; la compatibilidad concreta depende de la versión de MySQL/MariaDB instalada en XAMPP.
- **Autenticación:** sesiones de servidor mediante cookie; las llamadas desde la interfaz deben incluir credenciales.
- **Autorización:** las rutas de interfaz y servidor deben restringirse por rol. Proteger solo la ruta de React no es suficiente; los endpoints que entreguen datos de reportes también deben verificar la sesión y el rol.

El README asigna el rol `usuario` al registro público y reserva `administrador` para el módulo de cobertura. También indica que los módulos 2 y 3 son para administradores. Por ello, el módulo de reportes probablemente requerirá el rol `administrador`; confirmar esta asignación cuando se defina la ruta y permisos finales.

La documentación de autenticación no define todavía endpoints de reportes ni consultas de eventos y coberturas. Estos se deberán diseñar al implementar el módulo, respetando la sesión existente y consultando MySQL con parámetros.

## Trabajo en equipo y repositorio

El desarrollo se realiza en GitHub junto con un equipo. Este documento funciona como contexto compartido para acordar el módulo de reportes; las decisiones finales deben mantenerse alineadas con la documentación y el esquema del repositorio.

Si la implementación requiere modificar tablas, el README del proyecto indica que se debe actualizar `back-end/database/schema.sql` y comunicar el cambio mediante el flujo de revisión del equipo (pull request), para que todos trabajen con el mismo esquema. Antes de implementar consultas, se debe revisar el esquema vigente en el repositorio y coordinar cambios con quienes desarrollan Solicitudes y Cobertura.

## Alcance conocido del módulo

- Generar un reporte sobre eventos dentro de un periodo de tiempo seleccionado.
- Consultar información que ya se encuentre almacenada por los módulos de solicitud y cobertura.
- Relacionar, cuando los datos estén disponibles, lo solicitado para un evento con la cobertura que efectivamente se realizó.
- Restringir el acceso de acuerdo con la identidad y los permisos definidos por el módulo de inicio de sesión.

No se ha definido aún el formato final del reporte, sus filtros adicionales, el proceso de aprobación, ni qué estados de solicitud deben incluirse.

## Flujo de datos esperado

1. Un usuario universitario envía una solicitud de cobertura.
2. La solicitud se almacena en la base de datos.
3. El equipo de prensa y difusión gestiona la solicitud y registra en el módulo de cobertura las acciones realizadas y la información asociada.
4. Un usuario autorizado del equipo selecciona un periodo en el módulo de reportes.
5. El módulo consulta los registros pertinentes, los organiza y presenta una vista previa antes de generar el reporte.

El reporte debe distinguir los datos de la solicitud de los datos de la cobertura realizada. Una solicitud no implica necesariamente que la cobertura se haya realizado, y los datos pueden diferir.

## Información candidata para el reporte

La siguiente lista es una propuesta inicial de aproximadamente doce categorías, no una definición aprobada de campos. Se debe validar con el equipo antes de diseñar la base de datos o la interfaz definitiva:

1. Nombre del evento.
2. Fecha del evento.
3. Lugar o sede.
4. Unidad, facultad u organizador solicitante.
5. Tipo de evento.
6. Descripción breve.
7. Cobertura solicitada.
8. Actividades de cobertura realizadas.
9. Asistencia o público alcanzado, si se registra.
10. Medios de prensa participantes o contactados.
11. Acciones de difusión, publicaciones y enlaces.
12. Evidencias, como fotografías u otros materiales.

Algunas categorías pueden contener varios registros por evento, como publicaciones, medios o evidencias. Su estructura concreta queda pendiente.

## Consideraciones de desarrollo

- Consultar la información desde la base de datos existente; evitar duplicar datos de solicitudes o coberturas dentro del módulo de reportes sin una necesidad definida.
- Definir con claridad qué fecha determina la inclusión en el periodo: fecha del evento, fecha de solicitud, fecha de cobertura u otra.
- Mantener la relación entre cada solicitud y su cobertura para poder mostrar ambos aspectos del evento.
- Tratar correctamente eventos con datos incompletos y periodos sin resultados.
- Aplicar permisos del usuario autenticado a la consulta y generación de reportes.
- En las peticiones del front-end, enviar la cookie de sesión; en el back-end, validar sesión y rol en cada endpoint de reportes.
- Mantener la protección del back-end como control efectivo de acceso, aunque la ruta de interfaz también esté protegida.
- Acordar si los reportes incluirán datos personales y limitar la exposición a lo necesario para la operación universitaria.
- Confirmar el formato de salida y si se necesita vista previa, descarga o ambos.

## Decisiones pendientes

- ¿El periodo se filtra por fecha del evento, fecha de cobertura o ambas?
- ¿Se reportan todas las solicitudes del periodo o solo las atendidas y cubiertas?
- ¿Qué estados puede tener una solicitud y cuáles aparecerán en los resultados?
- ¿Qué formato de salida se requiere (por ejemplo, PDF, Excel o ambos)?
- ¿Se necesita un resumen agregado además del detalle por evento?
- ¿Qué campos son obligatorios y cuáles son opcionales?
- ¿Cómo se representarán varias publicaciones, medios o evidencias asociadas a un evento?
- ¿Se requiere un registro de quién generó cada reporte y cuándo?

## Propuestas para resolver los puntos del análisis

Estas propuestas convierten los requisitos actuales en reglas coherentes para el módulo. Deben revisarse con el equipo antes de tratarlas como decisiones aprobadas o implementar cambios al esquema.

### Datos y relación entre formularios

- Mantener un registro por evento en `eventos`; asociar sus actividades de programa como filas de `programa_evento` y registrar cada medio/acción de difusión como una fila separada de `difusiones`.
- Guardar el área solicitante y el tipo de evento como datos capturados en la solicitud, porque los formularios compartidos no los incluyen y el reporte necesita esos campos para filtrar y agrupar. Usar valores seleccionados de catálogos administrados, en vez de texto libre.
- Asociar `solicita` con la cuenta autenticada. La fecha de solicitud debe asignarla el servidor al recibirla.
- Tratar `dirigido_a` como selección múltiple. Mantener el público del evento en el registro del evento y, si una difusión puede dirigirse a un público distinto, guardar también su público en cada difusión. En MySQL, representar esas selecciones con relaciones auxiliares, no con una cadena separada por comas.
- Agregar hora de inicio y término a cada difusión, ya que el formulario de difusión las solicita. `enlace_fotos` cubre el espacio de enlace a carpeta; el requisito de JPEG se considera una instrucción de entrega del material, no un campo del reporte.
- Considerar `participantes_h` y `participantes_m` opcionales cuando el dato no se conozca; calcular el total a partir de ambos. No guardar `N/A` como cantidad.
- Exigir un motivo para los estados `rechazado` y `no_cubierto`.

### Estados y métricas

- Conservar los catálogos de estado indicados en la propuesta.
- Para el cálculo solicitado de porcentaje de cobertura, contar como aprobados los eventos en estado `programado`, `cubierto` o `no_cubierto`. Calcular `cubiertos / aprobados * 100`. Excluir `solicitado`, `rechazado` y `cancelado` del denominador. Si no hay aprobados, devolver el porcentaje como no disponible y mostrarlo así en la interfaz.
- Interpretar el filtro genérico `estado` del endpoint como `estado_cobertura`. Los dos estados (cobertura y difusión) deben aparecer por separado en el reporte.
- Mostrar el estado actual del evento al generar un reporte. El modelo descrito no guarda historial de cambios de estado, así que no puede reconstruir qué estado tenía un evento en una fecha pasada.
- Calcular eventos por día usando la fecha de inicio del evento y difusiones por medio contando los registros de `difusiones` agrupados por canal.

### Periodos, comparación y secciones

- Usar intervalos inclusivos. En todos los reportes, incluir eventos cuya `fecha_inicio` esté entre las fechas seleccionadas, siguiendo el criterio explícito de la propuesta recibida. Un evento que comenzó antes del periodo queda fuera aunque termine dentro de él.
- Definir los periodos automáticos así: semana de lunes a domingo; quincena del día 1 al 15 o del 16 al último día del mes; mes calendario. El periodo personalizado usa exactamente las fechas elegidas. Validar que la fecha inicial no sea posterior a la final.
- Comparar con el intervalo inmediatamente anterior de igual cantidad de días, aplicando los mismos filtros. Si el periodo anterior no tiene eventos, mostrar el total previo como cero y la variación porcentual como no disponible.
- Mantener próximos programados dentro del periodo seleccionado y con fecha de inicio posterior a la fecha actual. Así todas las secciones del reporte respetan el periodo elegido.
- Incluir en rechazados/no cubiertos los eventos del periodo con su motivo.

### Observaciones, acceso y salida

- Tratar las observaciones como texto del reporte actual, incluido en pantalla y PDF, pero no persistirlo por separado. Si luego se requiere recuperar reportes generados, deberá definirse un historial y su almacenamiento.
- Usar `administrador` como rol requerido para consultar y generar reportes, siguiendo la guía de acceso de los módulos internos. Confirmarlo con el equipo al integrar la ruta.
- Obtener `generado_por` de la sesión autenticada y `generado_en` del servidor; no aceptar esos valores del formulario.
- Usar una vista de impresión como primera opción para PDF, siempre que el proyecto no tenga ya una librería de exportación establecida. El PDF debe conservar las secciones y el orden de la pantalla.

### Validaciones que siguen abiertas

- El catálogo oficial de áreas solicitantes y de tipos de evento debe acordarse con la universidad.
- El equipo debe confirmar que `programado` representa una solicitud aprobada para la fórmula propuesta.
- Hay que revisar las tablas y migraciones existentes antes de decidir nombres, relaciones o cambios concretos. Estas propuestas no sustituyen esa revisión.

## Fuera de alcance por ahora

- Construcción de los módulos de Solicitudes y Cobertura.
- Definición final del esquema de base de datos y de los campos obligatorios.
- Aprobación o autorización de solicitudes.
- Automatización del envío de reportes a otras personas o sistemas.

Estos puntos podrán definirse en etapas posteriores según los requisitos del proyecto.

## Estado de implementación

La implementación se trasladó a una copia separada de la versión más reciente de main en `gestion-de-eventos-main-reportes`. Los endpoints, migración, pantalla, estilos y datos de ejemplo están en archivos nuevos. Se añadieron imports, montaje de rutas y enlace de navegación a tres puntos de entrada, sin reemplazar su contenido previo. La versión más reciente de autenticación se conserva y el módulo reutiliza sus middlewares. El ZIP original y el repositorio de GitHub siguen sin cambios. La integración está documentada en `docs/integracion-reportes.md`.
