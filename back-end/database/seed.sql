-- Datos de prueba (solo desarrollo)
-- admin@eventos.test   / Admin1234
-- usuario@eventos.test / Usuario1234
USE gestion_eventos;

INSERT IGNORE INTO usuarios (NOMBRE, APELLIDOS, CORREO, CONTRASENA_HASH, ROL) VALUES
('Ana', 'Administradora', 'admin@eventos.test', '$2b$10$4ePJziMlvVbDwMsrFw6o7upga8G8OSVFn2DO/MZRq/m9bf9VgbkWu', 'administrador'),
('Uriel', 'Usuario', 'usuario@eventos.test', '$2b$10$JMJlh1Q8TPYgNhZA04oA8Ot7JLZcXFF8oBrbqBoLCgJpYRmQD7toa', 'usuario');
