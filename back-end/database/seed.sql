-- Datos de prueba (solo desarrollo)
-- admin@eventos.test   / Admin1234
-- usuario@eventos.test / Usuario1234
USE gestion_eventos;

INSERT IGNORE INTO usuarios (NOMBRE, APELLIDOS, CORREO, CONTRASENA_HASH, ROL) VALUES
('Ana', 'Administradora', 'admin@eventos.test', '$2b$10$iIhTuUVs9MnG3JwoxecXwObKUTnhmhcbjqfk3bFuw.SIX5eUdT64y', 'administrador'),
('Uriel', 'Usuario', 'usuario@eventos.test', '$2b$10$hGaL4lPdTjYwApPDLxVPV.4QZZ7mjoIlruEfenR84zieAMXRxJucq', 'usuario');
