-- Ejemplos para desarrollo local. Ejecutar después de iniciar el back-end,
-- para que la migración 001_reportes_eventos.sql haya creado las tablas.
USE gestion_eventos;

INSERT IGNORE INTO eventos
  (id, titulo, solicita, area_solicitante, tipo_evento, objetivo, material, texto_boletin,
   fecha_inicio, fecha_fin, hora_inicio, hora_fin, participantes_h, participantes_m,
   estado_cobertura, motivo, enlace_evidencia)
VALUES
  (900001, '[Ejemplo] Taller de comunicación universitaria', 'Ana López', 'Comunicación', 'Taller',
   'Fortalecer habilidades de comunicación.', 'Proyector y material de apoyo.', 'El departamento invita al taller de comunicación.',
   DATE_SUB(CURRENT_DATE, INTERVAL 2 DAY), DATE_SUB(CURRENT_DATE, INTERVAL 2 DAY), '10:00:00', '12:00:00', 18, 22,
   'cubierto', NULL, 'https://example.com/evidencia-taller'),
  (900002, '[Ejemplo] Jornada de orientación estudiantil', 'Luis Pérez', 'Servicios Escolares', 'Plática',
   'Informar sobre los servicios universitarios.', 'Presentación digital.', NULL,
   DATE_SUB(CURRENT_DATE, INTERVAL 5 DAY), DATE_SUB(CURRENT_DATE, INTERVAL 5 DAY), '09:00:00', '10:30:00', 12, 15,
   'no_cubierto', 'No hubo personal disponible para cubrir el evento.', NULL),
  (900003, '[Ejemplo] Convivio de comunidad universitaria', 'María Ruiz', 'Extensión Universitaria', 'Convivio',
   'Promover la convivencia entre la comunidad.', 'Equipo de audio.', NULL,
   DATE_ADD(CURRENT_DATE, INTERVAL 3 DAY), DATE_ADD(CURRENT_DATE, INTERVAL 3 DAY), '16:00:00', '19:00:00', NULL, NULL,
   'programado', NULL, NULL),
  (900004, '[Ejemplo] Presentación de proyecto cultural', 'Carlos Díaz', 'Cultura', 'Presentación',
   'Dar a conocer el proyecto cultural.', NULL, NULL,
   DATE_SUB(CURRENT_DATE, INTERVAL 9 DAY), DATE_SUB(CURRENT_DATE, INTERVAL 9 DAY), '11:00:00', '12:00:00', NULL, NULL,
   'rechazado', 'La solicitud se recibió fuera del plazo disponible.', NULL),
  (900005, '[Ejemplo] Conferencia de innovación', 'Elena Cruz', 'Investigación', 'Conferencia',
   'Compartir proyectos de innovación.', 'Micrófono y proyector.', 'Se realizó la conferencia de innovación universitaria.',
   DATE_SUB(CURRENT_DATE, INTERVAL 35 DAY), DATE_SUB(CURRENT_DATE, INTERVAL 35 DAY), '13:00:00', '14:30:00', 25, 19,
   'cubierto', NULL, NULL);

INSERT IGNORE INTO eventos_dirigido_a (evento_id, publico) VALUES
  (900001, 'alumnos'), (900001, 'docentes'),
  (900002, 'alumnos'), (900003, 'alumnos'), (900003, 'administrativos'),
  (900004, 'publico_general'), (900005, 'docentes');

INSERT IGNORE INTO programa_evento (id, evento_id, invitado, actividad, hora) VALUES
  (910001, 900001, 'Mtra. Julia Torres', 'Introducción y ejercicios de comunicación', '10:00:00'),
  (910002, 900001, 'Mtra. Julia Torres', 'Cierre y preguntas', '11:30:00'),
  (910003, 900003, 'Grupo universitario', 'Bienvenida y convivencia', '16:00:00');

INSERT IGNORE INTO difusiones
  (id, evento_id, medio, texto_publicar, fecha_publicacion, fecha_termino, hora_inicio, hora_fin, periodicidad, enlace_fotos, estado)
VALUES
  (920001, 900001, 'facebook', 'Así se vivió el taller de comunicación universitaria.', DATE_SUB(CURRENT_DATE, INTERVAL 1 DAY), NULL, NULL, NULL, 'Una publicación', 'https://example.com/fotos-taller', 'publicada'),
  (920002, 900001, 'portal_web', 'El departamento realizó un taller para fortalecer la comunicación.', DATE_SUB(CURRENT_DATE, INTERVAL 1 DAY), NULL, NULL, NULL, 'Una publicación', NULL, 'publicada'),
  (920003, 900003, 'instagram', 'Próximo convivio de comunidad universitaria.', DATE_ADD(CURRENT_DATE, INTERVAL 1 DAY), DATE_ADD(CURRENT_DATE, INTERVAL 3 DAY), '16:00:00', '19:00:00', 'Tres días', NULL, 'programada'),
  (920004, 900005, 'prensa', 'Conferencia universitaria sobre innovación.', DATE_SUB(CURRENT_DATE, INTERVAL 34 DAY), NULL, NULL, NULL, 'Una publicación', NULL, 'publicada');

INSERT IGNORE INTO difusiones_dirigido_a (difusion_id, publico) VALUES
  (920001, 'alumnos'), (920001, 'docentes'),
  (920002, 'publico_general'),
  (920003, 'alumnos');
