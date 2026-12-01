import { pool } from '../config/db.js';

// ===== Catálogos =====
const TIPOS = ['cobertura', 'difusion'];
const ESTADOS = ['enviada', 'en_revision', 'aprobada', 'rechazada', 'asignada', 'cubierta'];
const FUNCIONES = ['fotografia', 'video', 'redaccion', 'redes_sociales'];
const REDES_SOCIALES = ['facebook', 'instagram'];
const MAX_PUBLICACIONES = 10;

// ===== Utilidades =====
function idValido(valor) {
  const n = Number(valor);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function texto(valor, max) {
  if (valor === undefined || valor === null) return '';
  return String(valor).trim().slice(0, max);
}

function urlValida(valor) {
  try {
    const u = new URL(valor);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function fechaValida(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const d = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(valor);
}

const lista = (set) => (set ? set.split(',') : []);

// Valida la lista de publicaciones de una cobertura.
// Devuelve { publicaciones } (puede estar vacía) o { error }.
function validarPublicaciones(entrada) {
  if (entrada === undefined || entrada === null) return { publicaciones: [] };
  if (!Array.isArray(entrada) || entrada.length > MAX_PUBLICACIONES) {
    return { error: `Las publicaciones deben ser una lista de máximo ${MAX_PUBLICACIONES}.` };
  }

  const publicaciones = [];
  const vistos = new Set();
  for (const fila of entrada) {
    const redSocial = texto(fila?.redSocial, 20);
    const enlacePublicacion = texto(fila?.enlacePublicacion, 500);
    const fechaPublicacion = texto(fila?.fechaPublicacion, 10);

    if (!REDES_SOCIALES.includes(redSocial)) {
      return { error: 'Selecciona una red social válida para cada publicación.' };
    }
    if (!urlValida(enlacePublicacion)) {
      return { error: 'El enlace de cada publicación debe ser una URL válida (http o https).' };
    }
    if (fechaPublicacion && !fechaValida(fechaPublicacion)) {
      return { error: 'La fecha de una publicación no es válida.' };
    }
    if (vistos.has(enlacePublicacion)) {
      return { error: 'Hay enlaces de publicación repetidos.' };
    }
    vistos.add(enlacePublicacion);
    publicaciones.push({ redSocial, enlacePublicacion, fechaPublicacion: fechaPublicacion || null });
  }
  return { publicaciones };
}

function errorServidor(res, err) {
  console.error('[cobertura]', err);
  res.status(500).json({ mensaje: 'Error del servidor. Intenta de nuevo.' });
}

// Fechas y horas como texto para evitar desfases de zona horaria en JSON
const CAMPOS_RESUMEN = `
  s.ID AS id, s.TIPO AS tipo, s.TITULO AS titulo, s.SOLICITA AS solicita, s.ESTADO AS estado,
  DATE_FORMAT(s.FECHA_INICIO, '%Y-%m-%d') AS fechaInicio,
  TIME_FORMAT(s.HORA_INICIO, '%H:%i')     AS horaInicio,
  DATE_FORMAT(s.CREADO_EN, '%Y-%m-%d %H:%i') AS creadoEn`;

// Detalle completo de una solicitud (o null si no existe)
async function obtenerDetalle(id, db = pool) {
  const [filas] = await db.query(
    `SELECT ${CAMPOS_RESUMEN},
       s.DIRIGIDO_A AS dirigidoA,
       DATE_FORMAT(s.FECHA_TERMINO, '%Y-%m-%d') AS fechaTermino,
       TIME_FORMAT(s.HORA_TERMINO, '%H:%i')     AS horaTermino,
       s.OBJETIVO AS objetivo, s.TEXTO_PUBLICACION AS textoPublicacion,
       s.MATERIAL AS material, s.PARTICIPANTES_HOMBRES AS participantesHombres,
       s.PARTICIPANTES_MUJERES AS participantesMujeres,
       s.MEDIOS AS medios, s.PERIODICIDAD AS periodicidad, s.ENLACE_IMAGENES AS enlaceImagenes,
       s.MOTIVO_RECHAZO AS motivoRechazo,
       DATE_FORMAT(s.RECIBIDO_EN, '%Y-%m-%d %H:%i') AS recibidoEn,
       DATE_FORMAT(s.REVISADO_EN, '%Y-%m-%d %H:%i') AS revisadoEn,
       CONCAT(u.NOMBRE, ' ', u.APELLIDOS)   AS solicitante, u.CORREO AS correoSolicitante,
       CONCAT(rc.NOMBRE, ' ', rc.APELLIDOS) AS recibidoPor,
       CONCAT(rv.NOMBRE, ' ', rv.APELLIDOS) AS revisadoPor
     FROM solicitudes s
     JOIN usuarios u       ON u.ID  = s.USUARIO_ID
     LEFT JOIN usuarios rc ON rc.ID = s.RECIBIDO_POR
     LEFT JOIN usuarios rv ON rv.ID = s.REVISADO_POR
     WHERE s.ID = ?`,
    [id]
  );
  if (filas.length === 0) return null;

  const solicitud = filas[0];
  solicitud.dirigidoA = lista(solicitud.dirigidoA);
  solicitud.medios = lista(solicitud.medios);

  const [programa] = await db.query(
    `SELECT ID AS id, INVITADO AS invitado, ACTIVIDAD AS actividad, TIME_FORMAT(HORA, '%H:%i') AS hora
     FROM solicitud_programa WHERE SOLICITUD_ID = ? ORDER BY HORA, ID`,
    [id]
  );

  const [asignaciones] = await db.query(
    `SELECT a.ID AS id, a.FUNCION AS funcion, a.RESPONSABLE_ID AS responsableId,
       CONCAT(r.NOMBRE, ' ', r.APELLIDOS) AS responsable,
       CONCAT(p.NOMBRE, ' ', p.APELLIDOS) AS asignadoPor,
       DATE_FORMAT(a.ASIGNADO_EN, '%Y-%m-%d %H:%i') AS asignadoEn
     FROM cobertura_asignaciones a
     JOIN usuarios r ON r.ID = a.RESPONSABLE_ID
     JOIN usuarios p ON p.ID = a.ASIGNADO_POR
     WHERE a.SOLICITUD_ID = ? ORDER BY a.ASIGNADO_EN, a.ID`,
    [id]
  );

  const [coberturas] = await db.query(
    `SELECT c.ID AS id, c.NOTAS AS notas, c.ENLACE_EVIDENCIA AS enlaceEvidencia,
       CONCAT(u.NOMBRE, ' ', u.APELLIDOS) AS registradoPor,
       DATE_FORMAT(c.REGISTRADO_EN, '%Y-%m-%d %H:%i') AS registradoEn
     FROM coberturas c JOIN usuarios u ON u.ID = c.REGISTRADO_POR
     WHERE c.SOLICITUD_ID = ?`,
    [id]
  );

  let cobertura = null;
  if (coberturas.length > 0) {
    const [publicaciones] = await db.query(
      `SELECT ID AS id, RED_SOCIAL AS redSocial, ENLACE_PUBLICACION AS enlacePublicacion,
         DATE_FORMAT(FECHA_PUBLICACION, '%Y-%m-%d') AS fechaPublicacion
       FROM cobertura_publicaciones WHERE COBERTURA_ID = ? ORDER BY ID`,
      [coberturas[0].id]
    );
    cobertura = { ...coberturas[0], publicaciones };
  }

  return { ...solicitud, programa, asignaciones, cobertura };
}

// Responde 404 o 409 cuando un cambio de estado no se aplicó
async function respuestaSinCambio(res, id, accion) {
  const [filas] = await pool.query('SELECT ESTADO FROM solicitudes WHERE ID = ?', [id]);
  if (filas.length === 0) {
    return res.status(404).json({ mensaje: 'La solicitud no existe.' });
  }
  return res
    .status(409)
    .json({ mensaje: `No se puede ${accion}: la solicitud está en estado "${filas[0].ESTADO}".` });
}

// Ejecuta fn dentro de una transacción con la solicitud bloqueada (FOR UPDATE)
async function conSolicitudBloqueada(id, fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [filas] = await conn.query('SELECT ESTADO FROM solicitudes WHERE ID = ? FOR UPDATE', [id]);
    const resultado = await fn(conn, filas[0]?.ESTADO ?? null);
    if (resultado?.error) {
      await conn.rollback();
    } else {
      await conn.commit();
    }
    return resultado;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// ===== GET /cobertura/solicitudes?tipo=&estado= =====
export async function listarSolicitudes(req, res) {
  const { tipo, estado } = req.query;
  const condiciones = [];
  const params = [];

  if (tipo) {
    if (!TIPOS.includes(tipo)) return res.status(400).json({ mensaje: 'Tipo no válido.' });
    condiciones.push('s.TIPO = ?');
    params.push(tipo);
  }
  if (estado) {
    if (!ESTADOS.includes(estado)) return res.status(400).json({ mensaje: 'Estado no válido.' });
    condiciones.push('s.ESTADO = ?');
    params.push(estado);
  }

  try {
    const [solicitudes] = await pool.query(
      `SELECT ${CAMPOS_RESUMEN},
         (SELECT COUNT(*) FROM cobertura_asignaciones a WHERE a.SOLICITUD_ID = s.ID) AS totalAsignados
       FROM solicitudes s
       ${condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''}
       ORDER BY s.FECHA_INICIO, s.HORA_INICIO, s.ID`,
      params
    );
    res.json({ solicitudes });
  } catch (err) {
    errorServidor(res, err);
  }
}

// ===== GET /cobertura/solicitudes/:id =====
export async function obtenerSolicitud(req, res) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ mensaje: 'Identificador no válido.' });

  try {
    const solicitud = await obtenerDetalle(id);
    if (!solicitud) return res.status(404).json({ mensaje: 'La solicitud no existe.' });
    res.json({ solicitud });
  } catch (err) {
    errorServidor(res, err);
  }
}

// ===== GET /cobertura/responsables =====
export async function listarResponsables(req, res) {
  try {
    const [responsables] = await pool.query(
      `SELECT ID AS id, CONCAT(NOMBRE, ' ', APELLIDOS) AS nombre
       FROM usuarios WHERE ROL = 'administrador' AND ACTIVO = TRUE
       ORDER BY NOMBRE, APELLIDOS`
    );
    res.json({ responsables });
  } catch (err) {
    errorServidor(res, err);
  }
}

// ===== PATCH /cobertura/solicitudes/:id/recibir  (enviada -> en_revision) =====
export async function recibirSolicitud(req, res) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ mensaje: 'Identificador no válido.' });

  try {
    const [r] = await pool.query(
      `UPDATE solicitudes SET ESTADO = 'en_revision', RECIBIDO_POR = ?, RECIBIDO_EN = NOW()
       WHERE ID = ? AND ESTADO = 'enviada'`,
      [req.session.usuario.id, id]
    );
    if (r.affectedRows === 0) return respuestaSinCambio(res, id, 'recibir');
    res.json({ solicitud: await obtenerDetalle(id) });
  } catch (err) {
    errorServidor(res, err);
  }
}

// ===== PATCH /cobertura/solicitudes/:id/aprobar  (en_revision -> aprobada) =====
export async function aprobarSolicitud(req, res) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ mensaje: 'Identificador no válido.' });

  try {
    const [r] = await pool.query(
      `UPDATE solicitudes SET ESTADO = 'aprobada', REVISADO_POR = ?, REVISADO_EN = NOW()
       WHERE ID = ? AND ESTADO = 'en_revision'`,
      [req.session.usuario.id, id]
    );
    if (r.affectedRows === 0) return respuestaSinCambio(res, id, 'aprobar');
    res.json({ solicitud: await obtenerDetalle(id) });
  } catch (err) {
    errorServidor(res, err);
  }
}

// ===== PATCH /cobertura/solicitudes/:id/rechazar  (enviada | en_revision -> rechazada) =====
export async function rechazarSolicitud(req, res) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ mensaje: 'Identificador no válido.' });

  const motivo = texto(req.body?.motivo, 500);
  if (motivo.length < 5) {
    return res.status(400).json({ mensaje: 'Escribe el motivo del rechazo (mínimo 5 caracteres).' });
  }

  try {
    // Si llega "enviada", se marca también como recibida por quien la rechaza
    const [r] = await pool.query(
      `UPDATE solicitudes
       SET ESTADO = 'rechazada', MOTIVO_RECHAZO = ?,
           RECIBIDO_POR = COALESCE(RECIBIDO_POR, ?), RECIBIDO_EN = COALESCE(RECIBIDO_EN, NOW()),
           REVISADO_POR = ?, REVISADO_EN = NOW()
       WHERE ID = ? AND ESTADO IN ('enviada', 'en_revision')`,
      [motivo, req.session.usuario.id, req.session.usuario.id, id]
    );
    if (r.affectedRows === 0) return respuestaSinCambio(res, id, 'rechazar');
    res.json({ solicitud: await obtenerDetalle(id) });
  } catch (err) {
    errorServidor(res, err);
  }
}

// ===== POST /cobertura/solicitudes/:id/asignaciones  (aprobada -> asignada) =====
export async function agregarAsignacion(req, res) {
  const id = idValido(req.params.id);
  const responsableId = idValido(req.body?.responsableId);
  const funcion = req.body?.funcion;

  if (!id) return res.status(400).json({ mensaje: 'Identificador no válido.' });
  if (!responsableId) return res.status(400).json({ mensaje: 'Selecciona un responsable.' });
  if (!FUNCIONES.includes(funcion)) return res.status(400).json({ mensaje: 'Selecciona una función válida.' });

  try {
    const resultado = await conSolicitudBloqueada(id, async (conn, estado) => {
      if (!estado) return { error: 404, mensaje: 'La solicitud no existe.' };
      if (estado !== 'aprobada' && estado !== 'asignada') {
        return { error: 409, mensaje: 'Solo se asigna personal a solicitudes aprobadas.' };
      }

      const [resp] = await conn.query(
        `SELECT ID FROM usuarios WHERE ID = ? AND ROL = 'administrador' AND ACTIVO = TRUE`,
        [responsableId]
      );
      if (resp.length === 0) {
        return { error: 400, mensaje: 'El responsable debe ser personal de prensa activo.' };
      }

      try {
        await conn.query(
          `INSERT INTO cobertura_asignaciones (SOLICITUD_ID, RESPONSABLE_ID, FUNCION, ASIGNADO_POR)
           VALUES (?, ?, ?, ?)`,
          [id, responsableId, funcion, req.session.usuario.id]
        );
      } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return { error: 409, mensaje: 'Esa persona ya tiene asignada esa función.' };
        }
        throw err;
      }

      await conn.query(`UPDATE solicitudes SET ESTADO = 'asignada' WHERE ID = ? AND ESTADO = 'aprobada'`, [id]);
      return {};
    });

    if (resultado.error) return res.status(resultado.error).json({ mensaje: resultado.mensaje });
    res.status(201).json({ solicitud: await obtenerDetalle(id) });
  } catch (err) {
    errorServidor(res, err);
  }
}

// ===== DELETE /cobertura/solicitudes/:id/asignaciones/:asignacionId =====
// Si ya no queda nadie asignado, la solicitud regresa a "aprobada".
export async function quitarAsignacion(req, res) {
  const id = idValido(req.params.id);
  const asignacionId = idValido(req.params.asignacionId);
  if (!id || !asignacionId) return res.status(400).json({ mensaje: 'Identificador no válido.' });

  try {
    const resultado = await conSolicitudBloqueada(id, async (conn, estado) => {
      if (!estado) return { error: 404, mensaje: 'La solicitud no existe.' };
      if (estado !== 'asignada') {
        return { error: 409, mensaje: 'No se puede modificar el personal de una solicitud cubierta.' };
      }

      const [r] = await conn.query(
        'DELETE FROM cobertura_asignaciones WHERE ID = ? AND SOLICITUD_ID = ?',
        [asignacionId, id]
      );
      if (r.affectedRows === 0) return { error: 404, mensaje: 'La asignación no existe.' };

      const [[{ total }]] = await conn.query(
        'SELECT COUNT(*) AS total FROM cobertura_asignaciones WHERE SOLICITUD_ID = ?',
        [id]
      );
      if (total === 0) {
        await conn.query(`UPDATE solicitudes SET ESTADO = 'aprobada' WHERE ID = ?`, [id]);
      }
      return {};
    });

    if (resultado.error) return res.status(resultado.error).json({ mensaje: resultado.mensaje });
    res.json({ solicitud: await obtenerDetalle(id) });
  } catch (err) {
    errorServidor(res, err);
  }
}

// ===== POST /cobertura/solicitudes/:id/cobertura  (asignada -> cubierta) =====
// Cuerpo: { enlaceEvidencia, notas?, publicaciones?: [{ redSocial, enlacePublicacion, fechaPublicacion? }] }
export async function registrarCobertura(req, res) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ mensaje: 'Identificador no válido.' });

  const notas = texto(req.body?.notas, 2000);
  const enlaceEvidencia = texto(req.body?.enlaceEvidencia, 500);

  if (!urlValida(enlaceEvidencia)) {
    return res.status(400).json({ mensaje: 'El enlace de evidencia debe ser una URL válida (http o https).' });
  }

  const { publicaciones, error: errorPublicaciones } = validarPublicaciones(req.body?.publicaciones);
  if (errorPublicaciones) return res.status(400).json({ mensaje: errorPublicaciones });

  try {
    const resultado = await conSolicitudBloqueada(id, async (conn, estado) => {
      if (!estado) return { error: 404, mensaje: 'La solicitud no existe.' };
      if (estado !== 'asignada') {
        return { error: 409, mensaje: 'Solo se registra la cobertura de solicitudes con personal asignado.' };
      }

      const [insertada] = await conn.query(
        `INSERT INTO coberturas (SOLICITUD_ID, NOTAS, ENLACE_EVIDENCIA, REGISTRADO_POR)
         VALUES (?, ?, ?, ?)`,
        [id, notas || null, enlaceEvidencia, req.session.usuario.id]
      );

      if (publicaciones.length > 0) {
        await conn.query(
          `INSERT INTO cobertura_publicaciones (COBERTURA_ID, RED_SOCIAL, ENLACE_PUBLICACION, FECHA_PUBLICACION)
           VALUES ?`,
          [publicaciones.map((p) => [insertada.insertId, p.redSocial, p.enlacePublicacion, p.fechaPublicacion])]
        );
      }

      await conn.query(`UPDATE solicitudes SET ESTADO = 'cubierta' WHERE ID = ?`, [id]);
      return {};
    });

    if (resultado.error) return res.status(resultado.error).json({ mensaje: resultado.mensaje });
    res.status(201).json({ solicitud: await obtenerDetalle(id) });
  } catch (err) {
    errorServidor(res, err);
  }
}