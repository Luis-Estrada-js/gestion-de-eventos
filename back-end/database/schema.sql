-- =====================================================================
-- BASE DE DATOS: gestion_eventos
-- Módulo 1 · Usuarios
-- Módulo 2 · Cobertura y difusión
-- Motor de almacenamiento: InnoDB
-- =====================================================================

CREATE DATABASE IF NOT EXISTS gestion_eventos
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE gestion_eventos;

SET NAMES utf8mb4;

-- =====================================================================
-- MÓDULO 1 · USUARIOS
-- =====================================================================

CREATE TABLE IF NOT EXISTS usuarios (
  ID              BIGINT AUTO_INCREMENT PRIMARY KEY,
  NOMBRE          VARCHAR(100) NOT NULL,
  APELLIDOS       VARCHAR(100) NOT NULL,
  CORREO          VARCHAR(291) NOT NULL UNIQUE,
  CONTRASENA_HASH VARCHAR(255) NOT NULL,
  VERSION_PEPPER  TINYINT UNSIGNED NOT NULL DEFAULT 1,
  ROL             ENUM('usuario','administrador') NOT NULL DEFAULT 'usuario',
  TELEFONO        VARCHAR(20),
  ACTIVO          BOOLEAN NOT NULL DEFAULT TRUE,
  ULTIMO_ACCESO   TIMESTAMP NULL,
  CREADO_EN       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ACTUALIZADO_EN  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                  ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Convertir usuarios a InnoDB por si ya existía como MyISAM.
ALTER TABLE usuarios ENGINE = InnoDB;

CREATE INDEX IDX_USUARIOS_ROL ON usuarios (ROL);

-- =====================================================================
-- MÓDULO 2 · COBERTURA
-- Formatos PS-DPD-P01-R01 (cobertura) y PS-DPD-P01-R02 (difusión).
--
-- Flujo de ESTADO:
-- enviada -> en_revision -> aprobada -> asignada -> cubierta
-- enviada/en_revision -> rechazada
-- =====================================================================

-- ---------------------------------------------------------------------
-- SOLICITUDES
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS solicitudes (
  ID                    BIGINT AUTO_INCREMENT PRIMARY KEY,
  USUARIO_ID            BIGINT NOT NULL,
  TIPO                  ENUM('cobertura','difusion') NOT NULL,
  TITULO                VARCHAR(200) NOT NULL,
  SOLICITA              VARCHAR(200) NOT NULL,
  DIRIGIDO_A            SET('alumnos','docentes','administrativos','publico_general') NOT NULL,
  FECHA_INICIO          DATE NOT NULL,
  FECHA_TERMINO         DATE NULL,
  HORA_INICIO           TIME NOT NULL,
  HORA_TERMINO          TIME NULL,
  OBJETIVO              TEXT NOT NULL,
  TEXTO_PUBLICACION     TEXT NULL,

  -- Solo cobertura (R01)
  MATERIAL              VARCHAR(255) NULL,
  PARTICIPANTES_HOMBRES INT UNSIGNED NULL,
  PARTICIPANTES_MUJERES INT UNSIGNED NULL,

  -- Solo difusión (R02)
  MEDIOS                SET('facebook','twitter','instagram','radio','prensa','portal_web') NULL,
  PERIODICIDAD          VARCHAR(100) NULL,
  ENLACE_IMAGENES       VARCHAR(500) NULL,

  -- Flujo de estados
  ESTADO                ENUM('enviada','en_revision','aprobada','rechazada','asignada','cubierta')
                        NOT NULL DEFAULT 'enviada',
  RECIBIDO_POR          BIGINT NULL,
  RECIBIDO_EN           TIMESTAMP NULL,
  REVISADO_POR          BIGINT NULL,
  REVISADO_EN           TIMESTAMP NULL,
  MOTIVO_RECHAZO        VARCHAR(500) NULL,

  CREADO_EN             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ACTUALIZADO_EN        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                        ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT FK_SOLICITUDES_USUARIO
    FOREIGN KEY (USUARIO_ID) REFERENCES usuarios (ID),

  CONSTRAINT FK_SOLICITUDES_RECIBIO
    FOREIGN KEY (RECIBIDO_POR) REFERENCES usuarios (ID),

  CONSTRAINT FK_SOLICITUDES_REVISO
    FOREIGN KEY (REVISADO_POR) REFERENCES usuarios (ID),

  INDEX IDX_SOLICITUDES_ESTADO (ESTADO),
  INDEX IDX_SOLICITUDES_TIPO (TIPO),
  INDEX IDX_SOLICITUDES_FECHA (FECHA_INICIO)

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- PROGRAMA DEL EVENTO (R01)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS solicitud_programa (
  ID           BIGINT AUTO_INCREMENT PRIMARY KEY,
  SOLICITUD_ID BIGINT NOT NULL,
  INVITADO     VARCHAR(200) NULL,
  ACTIVIDAD    VARCHAR(255) NOT NULL,
  HORA         TIME NULL,

  CONSTRAINT FK_PROGRAMA_SOLICITUD
    FOREIGN KEY (SOLICITUD_ID)
    REFERENCES solicitudes (ID)
    ON DELETE CASCADE

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- PERSONAL DE PRENSA ASIGNADO
-- Usuarios con ROL = 'administrador'
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS cobertura_asignaciones (
  ID             BIGINT AUTO_INCREMENT PRIMARY KEY,
  SOLICITUD_ID   BIGINT NOT NULL,
  RESPONSABLE_ID BIGINT NOT NULL,
  FUNCION        ENUM('fotografia','video','redaccion','redes_sociales') NOT NULL,
  ASIGNADO_POR   BIGINT NOT NULL,
  ASIGNADO_EN    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT UQ_ASIGNACION
    UNIQUE (SOLICITUD_ID, RESPONSABLE_ID, FUNCION),

  CONSTRAINT FK_ASIG_SOLICITUD
    FOREIGN KEY (SOLICITUD_ID)
    REFERENCES solicitudes (ID)
    ON DELETE CASCADE,

  CONSTRAINT FK_ASIG_RESPONSABLE
    FOREIGN KEY (RESPONSABLE_ID)
    REFERENCES usuarios (ID),

  CONSTRAINT FK_ASIG_ASIGNO
    FOREIGN KEY (ASIGNADO_POR)
    REFERENCES usuarios (ID)

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- REGISTRO DE LA COBERTURA REALIZADA
-- Una por solicitud. Las publicaciones van en cobertura_publicaciones.
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS coberturas (
  ID                 BIGINT AUTO_INCREMENT PRIMARY KEY,
  SOLICITUD_ID       BIGINT NOT NULL UNIQUE,
  NOTAS              TEXT NULL,
  ENLACE_EVIDENCIA   VARCHAR(500) NOT NULL,
  REGISTRADO_POR     BIGINT NOT NULL,
  REGISTRADO_EN      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT FK_COBERTURA_SOLICITUD
    FOREIGN KEY (SOLICITUD_ID)
    REFERENCES solicitudes (ID)
    ON DELETE CASCADE,

  CONSTRAINT FK_COBERTURA_REGISTRO
    FOREIGN KEY (REGISTRADO_POR)
    REFERENCES usuarios (ID)

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- PUBLICACIONES DE LA COBERTURA
-- Una cobertura puede tener varias publicaciones (una o más por red social).
-- Para agregar una red social: ALTER TABLE cobertura_publicaciones
--   MODIFY RED_SOCIAL ENUM('facebook','instagram', ...) NOT NULL;
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS cobertura_publicaciones (
  ID                 BIGINT AUTO_INCREMENT PRIMARY KEY,
  COBERTURA_ID       BIGINT NOT NULL,
  RED_SOCIAL         ENUM('facebook','instagram') NOT NULL,
  ENLACE_PUBLICACION VARCHAR(500) NOT NULL,
  FECHA_PUBLICACION  DATE NULL,
  CREADO_EN          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT FK_PUBLICACION_COBERTURA
    FOREIGN KEY (COBERTURA_ID)
    REFERENCES coberturas (ID)
    ON DELETE CASCADE,

  INDEX IDX_PUBLICACIONES_RED (RED_SOCIAL)

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
