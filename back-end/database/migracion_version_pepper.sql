-- Para bases de datos que ya existen (las nuevas se crean con schema.sql).
-- Todos los hashes actuales se calcularon con la pimienta original, que pasa a ser la versión 1:
-- en el .env renombra PEPPER a PEPPER_1 (mismo valor) y agrega PEPPER_ACTUAL=1.

ALTER TABLE usuarios
  ADD COLUMN VERSION_PEPPER TINYINT UNSIGNED NOT NULL DEFAULT 1
  AFTER CONTRASENA_HASH;

-- Para ver cuántos usuarios quedan en cada versión (útil durante una rotación):
-- SELECT VERSION_PEPPER, COUNT(*) AS TOTAL FROM usuarios GROUP BY VERSION_PEPPER;
