CREATE TABLE IF NOT EXISTS eventos (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(255) NOT NULL,
  solicita VARCHAR(201) NOT NULL,
  area_solicitante VARCHAR(150) NOT NULL,
  tipo_evento VARCHAR(100) NOT NULL,
  objetivo TEXT NULL,
  material TEXT NULL,
  texto_boletin LONGTEXT NULL,
  fecha_solicitud TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE NOT NULL,
  hora_inicio TIME NULL,
  hora_fin TIME NULL,
  participantes_h INT UNSIGNED NULL,
  participantes_m INT UNSIGNED NULL,
  estado_cobertura ENUM('solicitado','rechazado','programado','cubierto','no_cubierto','cancelado') NOT NULL DEFAULT 'solicitado',
  motivo TEXT NULL,
  enlace_evidencia VARCHAR(2048) NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX IDX_EVENTOS_FECHA_INICIO (fecha_inicio),
  INDEX IDX_EVENTOS_AREA_FECHA (area_solicitante, fecha_inicio),
  INDEX IDX_EVENTOS_TIPO_FECHA (tipo_evento, fecha_inicio),
  INDEX IDX_EVENTOS_ESTADO_FECHA (estado_cobertura, fecha_inicio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS eventos_dirigido_a (
  evento_id BIGINT NOT NULL,
  publico VARCHAR(40) NOT NULL,
  PRIMARY KEY (evento_id, publico),
  CONSTRAINT FK_EVENTOS_DIRIGIDO_EVENTO FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS programa_evento (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  evento_id BIGINT NOT NULL,
  invitado VARCHAR(255) NULL,
  actividad VARCHAR(500) NOT NULL,
  hora TIME NULL,
  INDEX IDX_PROGRAMA_EVENTO (evento_id),
  CONSTRAINT FK_PROGRAMA_EVENTO_EVENTO FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS difusiones (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  evento_id BIGINT NOT NULL,
  medio ENUM('facebook','twitter','instagram','radio','prensa','portal_web') NOT NULL,
  texto_publicar LONGTEXT NULL,
  fecha_publicacion DATE NULL,
  fecha_termino DATE NULL,
  hora_inicio TIME NULL,
  hora_fin TIME NULL,
  periodicidad VARCHAR(100) NULL,
  enlace_fotos VARCHAR(2048) NULL,
  estado ENUM('pendiente','programada','publicada','no_publicada') NOT NULL DEFAULT 'pendiente',
  INDEX IDX_DIFUSIONES_EVENTO_MEDIO (evento_id, medio),
  INDEX IDX_DIFUSIONES_ESTADO (estado),
  CONSTRAINT FK_DIFUSIONES_EVENTO FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS difusiones_dirigido_a (
  difusion_id BIGINT NOT NULL,
  publico VARCHAR(40) NOT NULL,
  PRIMARY KEY (difusion_id, publico),
  CONSTRAINT FK_DIFUSIONES_DIRIGIDO_DIFUSION FOREIGN KEY (difusion_id) REFERENCES difusiones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
