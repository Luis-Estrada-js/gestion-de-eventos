import { pool } from '../config/db.js';

/*
 * Solicitudes de cobertura (formato R01) sobre las tablas del Módulo 2:
 *   solicitudes (TIPO = 'cobertura') y solicitud_programa.
 * El ESTADO no se envía: la base lo deja en 'enviada' por defecto.
 */

const CAMPOS_R02 = ['medios', 'periodicidad', 'enlaceImagenes'];
const PUBLICOS = new Set(['alumnos', 'docentes', 'administrativos', 'publico_general']);
const HORA = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

function fechaValida(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function texto(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function hora(value) {
  if (value === undefined || value === null || value === '') return null;
  return typeof value === 'string' && HORA.test(value) ? value : undefined;
}

// Segundos desde la medianoche, para comparar horas 'HH:MM' o 'HH:MM:SS'
function aSegundos(valor) {
  const [h, m, s = '0'] = valor.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

// Opcional: null si no se indica, undefined si no es un entero válido
function cantidad(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 1000000 ? n : undefined;
}

function validarSolicitud(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'El cuerpo de la solicitud no es válido.' };
  }
  if (CAMPOS_R02.some((campo) => campo in body)) {
    return { error: 'La solicitud de cobertura no admite datos de difusión.' };
  }

  const titulo = texto(body.titulo, 200);
  const objetivo = texto(body.objetivo, 5000);
  if (!titulo || !objetivo) {
    return { error: 'El título y el objetivo son obligatorios.' };
  }

  const fechaInicio = body.fechaInicio;
  const fechaTermino = body.fechaTermino || fechaInicio;
  if (!fechaValida(fechaInicio) || !fechaValida(fechaTermino)) {
    return { error: 'Las fechas del evento no son válidas.' };
  }
  if (fechaTermino < fechaInicio) {
    return { error: 'La fecha de término no puede ser anterior a la fecha de inicio.' };
  }

  const horaInicio = hora(body.horaInicio);
  const horaFin = hora(body.horaFin);
  if (!horaInicio) {
    return { error: 'La hora de inicio del evento es obligatoria y debe ser válida.' };
  }
  if (horaFin === undefined) {
    return { error: 'La hora de término no es válida.' };
  }
  if (horaFin && fechaInicio === fechaTermino && aSegundos(horaFin) < aSegundos(horaInicio)) {
    return { error: 'La hora de término no puede ser anterior a la hora de inicio.' };
  }

  if (!Array.isArray(body.dirigidoA)) {
    return { error: 'Indica a quién va dirigido el evento.' };
  }
  const dirigidoA = [...new Set(
    body.dirigidoA.filter((valor) => typeof valor === 'string').map((valor) => valor.trim()),
  )];
  if (!dirigidoA.length || dirigidoA.some((valor) => !PUBLICOS.has(valor))) {
    return { error: 'Selecciona al menos un público válido al que va dirigido el evento.' };
  }

  const participantesHombres = cantidad(body.participantesHombres);
  const participantesMujeres = cantidad(body.participantesMujeres);
  if (participantesHombres === undefined || participantesMujeres === undefined) {
    return { error: 'El número de participantes debe ser un entero mayor o igual a cero.' };
  }

  if (!Array.isArray(body.programa) || !body.programa.length || body.programa.length > 50) {
    return { error: 'El programa debe tener entre 1 y 50 actividades.' };
  }
  const programa = [];
  for (const fila of body.programa) {
    const actividad = texto(fila?.actividad, 255);
    const horaActividad = hora(fila?.hora);
    if (!actividad || horaActividad === undefined) {
      return { error: 'Cada actividad del programa requiere una descripción y, si se indica, una hora válida.' };
    }
    programa.push({ invitado: texto(fila.invitado, 200) || null, actividad, hora: horaActividad });
  }

  return {
    datos: {
      titulo,
      objetivo,
      material: texto(body.material, 255) || null,
      textoPublicacion: texto(body.textoPublicacion, 10000) || null,
      fechaInicio,
      fechaTermino,
      horaInicio,
      horaFin,
      dirigidoA,
      participantesHombres,
      participantesMujeres,
      programa,
    },
  };
}

export async function crearSolicitud(req, res) {
  const { error, datos } = validarSolicitud(req.body);
  if (error) return res.status(400).json({ mensaje: error });

  const { id: usuarioId, nombre, apellidos } = req.session.usuario;
  const solicita = `${nombre} ${apellidos}`.trim().slice(0, 200);
  let conexion;

  try {
    conexion = await pool.getConnection();
    await conexion.beginTransaction();

    const [resultado] = await conexion.execute(
      `INSERT INTO solicitudes
        (USUARIO_ID, TIPO, TITULO, SOLICITA, DIRIGIDO_A, FECHA_INICIO, FECHA_TERMINO,
         HORA_INICIO, HORA_TERMINO, OBJETIVO, MATERIAL, TEXTO_PUBLICACION,
         PARTICIPANTES_HOMBRES, PARTICIPANTES_MUJERES)
       VALUES (?, 'cobertura', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        usuarioId, datos.titulo, solicita, datos.dirigidoA.join(','),
        datos.fechaInicio, datos.fechaTermino, datos.horaInicio, datos.horaFin,
        datos.objetivo, datos.material, datos.textoPublicacion,
        datos.participantesHombres, datos.participantesMujeres,
      ],
    );
    const solicitudId = resultado.insertId;

    await conexion.query(
      'INSERT INTO solicitud_programa (SOLICITUD_ID, INVITADO, ACTIVIDAD, HORA) VALUES ?',
      [datos.programa.map((fila) => [solicitudId, fila.invitado, fila.actividad, fila.hora])],
    );

    await conexion.commit();
    res.status(201).json({ solicitud: { id: solicitudId, estado: 'enviada' } });
  } catch (err) {
    if (conexion) await conexion.rollback().catch(() => {});
    console.error('Error al crear solicitud de cobertura:', err);
    res.status(500).json({ mensaje: 'No se pudo registrar la solicitud.' });
  } finally {
    conexion?.release();
  }
}

export async function listarSolicitudes(req, res) {
  try {
    const [solicitudes] = await pool.execute(
      `SELECT ID AS id, TITULO AS titulo, DATE_FORMAT(FECHA_INICIO, '%Y-%m-%d') AS fechaInicio,
         ESTADO AS estado
       FROM solicitudes
       WHERE USUARIO_ID = ? AND TIPO = 'cobertura'
       ORDER BY CREADO_EN DESC, ID DESC`,
      [req.session.usuario.id],
    );
    res.json({ solicitudes });
  } catch (err) {
    console.error('Error al listar solicitudes de cobertura:', err);
    res.status(500).json({ mensaje: 'No se pudo cargar el historial de solicitudes.' });
  }
}

export async function obtenerSolicitud(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ mensaje: 'El identificador de la solicitud no es válido.' });
  }

  try {
    const [solicitudes] = await pool.execute(
      `SELECT ID AS id, TITULO AS titulo, SOLICITA AS solicita, OBJETIVO AS objetivo,
         MATERIAL AS material, TEXTO_PUBLICACION AS textoPublicacion, DIRIGIDO_A AS dirigidoA,
         DATE_FORMAT(CREADO_EN, '%Y-%m-%d') AS fechaSolicitud,
         DATE_FORMAT(FECHA_INICIO, '%Y-%m-%d') AS fechaInicio,
         DATE_FORMAT(FECHA_TERMINO, '%Y-%m-%d') AS fechaTermino,
         TIME_FORMAT(HORA_INICIO, '%H:%i') AS horaInicio,
         TIME_FORMAT(HORA_TERMINO, '%H:%i') AS horaFin,
         PARTICIPANTES_HOMBRES AS participantesHombres,
         PARTICIPANTES_MUJERES AS participantesMujeres,
         ESTADO AS estado, MOTIVO_RECHAZO AS motivo
       FROM solicitudes
       WHERE ID = ? AND USUARIO_ID = ? AND TIPO = 'cobertura'
       LIMIT 1`,
      [id, req.session.usuario.id],
    );
    if (!solicitudes.length) {
      return res.status(404).json({ mensaje: 'Solicitud no encontrada' });
    }

    const [programa] = await pool.execute(
      `SELECT ID AS id, INVITADO AS invitado, ACTIVIDAD AS actividad, TIME_FORMAT(HORA, '%H:%i') AS hora
       FROM solicitud_programa
       WHERE SOLICITUD_ID = ?
       ORDER BY solicitud_programa.HORA, ID`,
      [id],
    );

    const { dirigidoA, ...solicitud } = solicitudes[0];
    res.json({
      solicitud: { ...solicitud, dirigidoA: dirigidoA ? dirigidoA.split(',') : [], programa },
    });
  } catch (err) {
    console.error('Error al consultar solicitud de cobertura:', err);
    res.status(500).json({ mensaje: 'No se pudo cargar la solicitud.' });
  }
}