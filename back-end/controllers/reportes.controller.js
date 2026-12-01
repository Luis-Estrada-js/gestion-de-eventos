import { pool } from '../config/db.js';

/*
 * Reportes sobre la base del Módulo 2 (Cobertura).
 * Tablas: solicitudes (s), solicitud_programa, cobertura_asignaciones (asg),
 *         coberturas (c) y usuarios (u).
 *
 * Único supuesto fuera del schema.sql recibido: usuarios.NOMBRE y usuarios.APELLIDOS
 * (la sesión expone nombre y apellidos; si las columnas se llaman distinto, ajústalas).
 */

const PERIODOS = new Set(['semanal', 'quincenal', 'mensual', 'personalizado']);
const ESTADOS = ['enviada', 'en_revision', 'aprobada', 'rechazada', 'asignada', 'cubierta'];
const ESTADOS_SET = new Set(ESTADOS);
const TIPOS = new Set(['cobertura', 'difusion']);
const FUNCIONES = new Set(['fotografia', 'video', 'redaccion', 'redes_sociales']);
const MEDIOS = new Set(['facebook', 'twitter', 'instagram', 'radio', 'prensa', 'portal_web']);
const PUBLICOS = new Set(['alumnos', 'docentes', 'administrativos', 'publico_general']);
const EVIDENCIA = new Set(['si', 'no']);
// Estados que ya pasaron la aprobación (base del porcentaje de cobertura)
const APROBADAS = ['aprobada', 'asignada', 'cubierta'];

const texto = (valor, max) => (typeof valor === 'string' ? valor.trim().slice(0, max) : '');
const aLista = (valor) => (valor ? String(valor).split(',').filter(Boolean) : []);

function fechaValida(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function normalizarFiltros(f) {
  const filtro = {
    tipo: texto(f.tipo, 20),
    estado: texto(f.estado, 20),
    funcion: texto(f.funcion, 20),
    responsable: texto(String(f.responsable ?? ''), 12),
    dirigido_a: texto(f.dirigido_a, 20),
    medio: texto(f.medio, 20),
    con_evidencia: texto(f.con_evidencia, 2),
    busqueda: texto(f.busqueda, 100),
  };
  const invalido =
    (filtro.tipo && !TIPOS.has(filtro.tipo)) ||
    (filtro.estado && !ESTADOS_SET.has(filtro.estado)) ||
    (filtro.funcion && !FUNCIONES.has(filtro.funcion)) ||
    (filtro.responsable && !/^\d{1,18}$/.test(filtro.responsable)) ||
    (filtro.dirigido_a && !PUBLICOS.has(filtro.dirigido_a)) ||
    (filtro.medio && !MEDIOS.has(filtro.medio)) ||
    (filtro.con_evidencia && !EVIDENCIA.has(filtro.con_evidencia));
  return { filtro, invalido };
}

function construirWhere(filtros, inicio, fin) {
  const condiciones = ['s.FECHA_INICIO BETWEEN ? AND ?'];
  const valores = [inicio, fin];

  if (filtros.tipo) { condiciones.push('s.TIPO = ?'); valores.push(filtros.tipo); }
  if (filtros.estado) { condiciones.push('s.ESTADO = ?'); valores.push(filtros.estado); }

  // Función y responsable se evalúan sobre la MISMA asignación
  if (filtros.funcion || filtros.responsable) {
    const dentro = ['asg.SOLICITUD_ID = s.ID'];
    if (filtros.funcion) { dentro.push('asg.FUNCION = ?'); valores.push(filtros.funcion); }
    if (filtros.responsable) { dentro.push('asg.RESPONSABLE_ID = ?'); valores.push(filtros.responsable); }
    condiciones.push(`EXISTS (SELECT 1 FROM cobertura_asignaciones asg WHERE ${dentro.join(' AND ')})`);
  }

  if (filtros.dirigido_a) { condiciones.push('FIND_IN_SET(?, s.DIRIGIDO_A) > 0'); valores.push(filtros.dirigido_a); }
  if (filtros.medio) { condiciones.push('FIND_IN_SET(?, s.MEDIOS) > 0'); valores.push(filtros.medio); }

  if (filtros.con_evidencia) {
    const existe = 'EXISTS (SELECT 1 FROM coberturas c WHERE c.SOLICITUD_ID = s.ID)';
    condiciones.push(filtros.con_evidencia === 'si' ? existe : `NOT ${existe}`);
  }

  if (filtros.busqueda) {
    const like = `%${filtros.busqueda.replace(/[\\%_]/g, '\\$&')}%`;
    condiciones.push('(s.TITULO LIKE ? OR s.SOLICITA LIKE ?)');
    valores.push(like, like);
  }

  return { sql: condiciones.join(' AND '), valores };
}

function fechaAnterior(inicio, fin) {
  const msDia = 24 * 60 * 60 * 1000;
  const primerDia = Date.parse(`${inicio}T00:00:00.000Z`);
  const ultimoDia = Date.parse(`${fin}T00:00:00.000Z`);
  const dias = Math.round((ultimoDia - primerDia) / msDia) + 1;
  return {
    inicio: new Date(primerDia - dias * msDia).toISOString().slice(0, 10),
    fin: new Date(primerDia - msDia).toISOString().slice(0, 10),
  };
}

// ---------- Catálogos ----------

export async function obtenerCatalogos(req, res) {
  try {
    const [responsables] = await pool.query(
      `SELECT ID AS id, CONCAT(NOMBRE, ' ', APELLIDOS) AS nombre
       FROM usuarios WHERE ROL = 'administrador' AND ACTIVO = TRUE
       ORDER BY NOMBRE, APELLIDOS`
    );
    res.json({
      tipos: [...TIPOS],
      medios: [...MEDIOS],
      publicos: [...PUBLICOS],
      funciones: [...FUNCIONES],
      responsables,
    });
  } catch (error) {
    console.error('Error al consultar catálogos de reportes:', error);
    res.status(500).json({ mensaje: 'No se pudieron cargar los filtros del reporte.' });
  }
}

// ---------- Reporte ----------

export async function generarReporte(req, res) {
  const { tipo_periodo, fecha_inicio, fecha_fin, filtros = {}, observaciones = '' } = req.body ?? {};
  if (!PERIODOS.has(tipo_periodo)) {
    return res.status(400).json({ mensaje: 'Selecciona un tipo de periodo válido.' });
  }
  if (!fechaValida(fecha_inicio) || !fechaValida(fecha_fin) || fecha_inicio > fecha_fin) {
    return res.status(400).json({ mensaje: 'Verifica que las fechas sean válidas y que la fecha inicial no sea posterior a la final.' });
  }
  if (!filtros || typeof filtros !== 'object' || Array.isArray(filtros)) {
    return res.status(400).json({ mensaje: 'Los filtros no tienen un formato válido.' });
  }
  const { filtro, invalido } = normalizarFiltros(filtros);
  if (invalido) {
    return res.status(400).json({ mensaje: 'Alguno de los filtros seleccionados no es válido.' });
  }
  const notas = typeof observaciones === 'string' ? observaciones.trim().slice(0, 3000) : '';
  const anterior = fechaAnterior(fecha_inicio, fecha_fin);
  const actual = construirWhere(filtro, fecha_inicio, fecha_fin);
  const previo = construirWhere(filtro, anterior.inicio, anterior.fin);

  const sumaEstados = ESTADOS.map((e) => `COALESCE(SUM(s.ESTADO = '${e}'), 0) AS ${e}`).join(',\n          ');

  try {
    const [resumenRows, previoRows, estadosRows, diasRows, tiposRows, cargaRows, eventosRows, proximosRows, rechazadasRows] = await Promise.all([
      pool.execute(`
        SELECT COUNT(*) AS total_eventos,
          ${sumaEstados},
          COALESCE(SUM(s.PARTICIPANTES_HOMBRES), 0) AS participantes_h,
          COALESCE(SUM(s.PARTICIPANTES_MUJERES), 0) AS participantes_m,
          COALESCE(SUM(s.PARTICIPANTES_HOMBRES IS NOT NULL OR s.PARTICIPANTES_MUJERES IS NOT NULL), 0) AS eventos_con_participantes
        FROM solicitudes s WHERE ${actual.sql}`, actual.valores),
      pool.execute(`SELECT COUNT(*) AS total FROM solicitudes s WHERE ${previo.sql}`, previo.valores),
      pool.execute(`SELECT s.ESTADO AS estado, COUNT(*) AS total FROM solicitudes s WHERE ${actual.sql} GROUP BY s.ESTADO ORDER BY s.ESTADO`, actual.valores),
      pool.execute(`SELECT DATE_FORMAT(s.FECHA_INICIO, '%Y-%m-%d') AS fecha, COUNT(*) AS total FROM solicitudes s WHERE ${actual.sql} GROUP BY s.FECHA_INICIO ORDER BY s.FECHA_INICIO`, actual.valores),
      pool.execute(`SELECT s.TIPO AS tipo, COUNT(*) AS total FROM solicitudes s WHERE ${actual.sql} GROUP BY s.TIPO ORDER BY total DESC, s.TIPO`, actual.valores),
      pool.execute(`
        SELECT asg.RESPONSABLE_ID AS id, CONCAT(u.NOMBRE, ' ', u.APELLIDOS) AS nombre,
          COUNT(DISTINCT asg.SOLICITUD_ID) AS total
        FROM cobertura_asignaciones asg
        INNER JOIN solicitudes s ON s.ID = asg.SOLICITUD_ID
        INNER JOIN usuarios u ON u.ID = asg.RESPONSABLE_ID
        WHERE ${actual.sql}
        GROUP BY asg.RESPONSABLE_ID, u.NOMBRE, u.APELLIDOS
        ORDER BY total DESC, nombre`, actual.valores),
      pool.execute(`
        SELECT s.ID AS id, s.TITULO AS titulo, s.SOLICITA AS solicita,
          s.TIPO AS tipo, s.ESTADO AS estado,
          DATE_FORMAT(s.FECHA_INICIO, '%Y-%m-%d') AS fecha_inicio,
          DATE_FORMAT(s.FECHA_TERMINO, '%Y-%m-%d') AS fecha_termino,
          TIME_FORMAT(s.HORA_INICIO, '%H:%i') AS hora_inicio,
          TIME_FORMAT(s.HORA_TERMINO, '%H:%i') AS hora_termino,
          s.PARTICIPANTES_HOMBRES AS participantes_h, s.PARTICIPANTES_MUJERES AS participantes_m,
          s.MEDIOS AS medios,
          (SELECT GROUP_CONCAT(DISTINCT CONCAT(u.NOMBRE, ' ', u.APELLIDOS)
                    ORDER BY CONCAT(u.NOMBRE, ' ', u.APELLIDOS) SEPARATOR ', ')
             FROM cobertura_asignaciones asg
             INNER JOIN usuarios u ON u.ID = asg.RESPONSABLE_ID
             WHERE asg.SOLICITUD_ID = s.ID) AS asignados,
          EXISTS (SELECT 1 FROM coberturas c WHERE c.SOLICITUD_ID = s.ID) AS tiene_evidencia
        FROM solicitudes s WHERE ${actual.sql}
        ORDER BY s.FECHA_INICIO, s.HORA_INICIO, s.TITULO`, actual.valores),
      pool.execute(`
        SELECT s.ID AS id, s.TITULO AS titulo, s.TIPO AS tipo,
          DATE_FORMAT(s.FECHA_INICIO, '%Y-%m-%d') AS fecha_inicio,
          TIME_FORMAT(s.HORA_INICIO, '%H:%i') AS hora_inicio
        FROM solicitudes s
        WHERE ${actual.sql} AND s.ESTADO IN ('aprobada', 'asignada') AND s.FECHA_INICIO > CURRENT_DATE
        ORDER BY s.FECHA_INICIO, s.HORA_INICIO`, actual.valores),
      pool.execute(`
        SELECT s.ID AS id, s.TITULO AS titulo, s.TIPO AS tipo,
          DATE_FORMAT(s.FECHA_INICIO, '%Y-%m-%d') AS fecha_inicio, s.ESTADO AS estado,
          s.MOTIVO_RECHAZO AS motivo
        FROM solicitudes s WHERE ${actual.sql} AND s.ESTADO = 'rechazada'
        ORDER BY s.FECHA_INICIO, s.TITULO`, actual.valores),
    ]);

    const resumen = resumenRows[0][0];
    const total = Number(resumen.total_eventos);
    const totalPrevio = Number(previoRows[0][0].total);
    const aprobados = APROBADAS.reduce((suma, e) => suma + Number(resumen[e]), 0);
    const variacion = totalPrevio === 0 ? null : Number((((total - totalPrevio) / totalPrevio) * 100).toFixed(1));

    // MEDIOS es un SET: se cuenta en JavaScript, un conteo por cada medio marcado
    const conteoMedios = new Map();
    const eventos = eventosRows[0].map(({ medios, tiene_evidencia, asignados, ...evento }) => {
      const lista = aLista(medios);
      for (const medio of lista) conteoMedios.set(medio, (conteoMedios.get(medio) ?? 0) + 1);
      return {
        ...evento,
        medios: lista,
        asignados: asignados ?? '',
        tiene_evidencia: Boolean(Number(tiene_evidencia)),
        participantes_total: Number(evento.participantes_h || 0) + Number(evento.participantes_m || 0),
      };
    });
    const difusionPorMedio = [...conteoMedios]
      .map(([medio, n]) => ({ medio, total: n }))
      .sort((a, b) => b.total - a.total || a.medio.localeCompare(b.medio));

    res.json({
      encabezado: {
        titulo: 'Reporte de cobertura y difusión de eventos',
        tipo_periodo,
        fecha_inicio,
        fecha_fin,
        generado_en: new Date().toISOString(),
        generado_por: `${req.session.usuario.nombre} ${req.session.usuario.apellidos}`.trim(),
      },
      filtros_aplicados: filtro,
      resumen: {
        total_eventos: total,
        por_estado: Object.fromEntries(ESTADOS.map((e) => [e, Number(resumen[e]) || 0])),
        aprobados,
        porcentaje_cobertura: aprobados ? Number(((Number(resumen.cubierta) / aprobados) * 100).toFixed(1)) : null,
        participantes: {
          hombres: Number(resumen.participantes_h),
          mujeres: Number(resumen.participantes_m),
          total: Number(resumen.participantes_h) + Number(resumen.participantes_m),
          eventos_con_datos: Number(resumen.eventos_con_participantes || 0),
        },
        comparativo: {
          periodo_anterior: anterior,
          total_anterior: totalPrevio,
          diferencia_total: total - totalPrevio,
          variacion_porcentual: variacion,
        },
      },
      graficas: {
        eventos_por_estado: estadosRows[0].map((r) => ({ estado: r.estado, total: Number(r.total) })),
        eventos_por_dia: diasRows[0].map((r) => ({ fecha: r.fecha, total: Number(r.total) })),
        eventos_por_tipo: tiposRows[0].map((r) => ({ tipo: r.tipo, total: Number(r.total) })),
        difusion_por_medio: difusionPorMedio,
        carga_por_persona: cargaRows[0].map((r) => ({ id: r.id, nombre: r.nombre, total: Number(r.total) })),
      },
      eventos,
      proximos_programados: proximosRows[0],
      rechazadas: rechazadasRows[0],
      observaciones: notas,
    });
  } catch (error) {
    console.error('Error al generar reporte:', error);
    res.status(500).json({ mensaje: 'No se pudo generar el reporte. Verifica que las tablas del Módulo 2 estén creadas.' });
  }
}

// ---------- Detalle de una solicitud ----------

export async function obtenerDetalleEvento(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ mensaje: 'El identificador del evento no es válido.' });
  }
  try {
    const [solicitudes] = await pool.execute(
      `SELECT s.ID AS id, s.TITULO AS titulo, s.SOLICITA AS solicita, s.TIPO AS tipo, s.ESTADO AS estado,
         DATE_FORMAT(s.FECHA_INICIO, '%Y-%m-%d') AS fecha_inicio,
         DATE_FORMAT(s.FECHA_TERMINO, '%Y-%m-%d') AS fecha_termino,
         TIME_FORMAT(s.HORA_INICIO, '%H:%i') AS hora_inicio,
         TIME_FORMAT(s.HORA_TERMINO, '%H:%i') AS hora_termino,
         s.OBJETIVO AS objetivo, s.TEXTO_PUBLICACION AS texto_publicacion, s.MATERIAL AS material,
         s.PARTICIPANTES_HOMBRES AS participantes_h, s.PARTICIPANTES_MUJERES AS participantes_m,
         s.MEDIOS AS medios, s.PERIODICIDAD AS periodicidad, s.ENLACE_IMAGENES AS enlace_imagenes,
         s.DIRIGIDO_A AS dirigido_a, s.MOTIVO_RECHAZO AS motivo,
         CONCAT(rec.NOMBRE, ' ', rec.APELLIDOS) AS recibido_por,
         DATE_FORMAT(s.RECIBIDO_EN, '%Y-%m-%d %H:%i') AS recibido_en,
         CONCAT(rev.NOMBRE, ' ', rev.APELLIDOS) AS revisado_por,
         DATE_FORMAT(s.REVISADO_EN, '%Y-%m-%d %H:%i') AS revisado_en,
         DATE_FORMAT(s.CREADO_EN, '%Y-%m-%d %H:%i') AS creado_en
       FROM solicitudes s
       LEFT JOIN usuarios rec ON rec.ID = s.RECIBIDO_POR
       LEFT JOIN usuarios rev ON rev.ID = s.REVISADO_POR
       WHERE s.ID = ? LIMIT 1`,
      [id]
    );
    if (!solicitudes.length) return res.status(404).json({ mensaje: 'No se encontró el evento.' });

    const [[programa], [asignaciones], [coberturas]] = await Promise.all([
      pool.execute(
        `SELECT ID AS id, INVITADO AS invitado, ACTIVIDAD AS actividad, TIME_FORMAT(HORA, '%H:%i') AS hora
         FROM solicitud_programa WHERE SOLICITUD_ID = ? ORDER BY HORA, ID`,
        [id]
      ),
      pool.execute(
        `SELECT asg.ID AS id, asg.FUNCION AS funcion, CONCAT(u.NOMBRE, ' ', u.APELLIDOS) AS nombre
         FROM cobertura_asignaciones asg INNER JOIN usuarios u ON u.ID = asg.RESPONSABLE_ID
         WHERE asg.SOLICITUD_ID = ? ORDER BY u.NOMBRE, asg.FUNCION`,
        [id]
      ),
      pool.execute(
        `SELECT c.ID AS id, c.NOTAS AS notas, c.ENLACE_EVIDENCIA AS enlace_evidencia,
           CONCAT(u.NOMBRE, ' ', u.APELLIDOS) AS registrado_por,
           DATE_FORMAT(c.REGISTRADO_EN, '%Y-%m-%d %H:%i') AS registrado_en
         FROM coberturas c LEFT JOIN usuarios u ON u.ID = c.REGISTRADO_POR
         WHERE c.SOLICITUD_ID = ? LIMIT 1`,
        [id]
      ),
    ]);

    let cobertura = null;
    if (coberturas.length) {
      const [publicaciones] = await pool.execute(
        `SELECT ID AS id, RED_SOCIAL AS red_social, ENLACE_PUBLICACION AS enlace_publicacion,
           DATE_FORMAT(FECHA_PUBLICACION, '%Y-%m-%d') AS fecha_publicacion
         FROM cobertura_publicaciones
         WHERE COBERTURA_ID = ?
         ORDER BY ID`,
        [coberturas[0].id]
      );
      const { id: coberturaId, ...datosCobertura } = coberturas[0];
      cobertura = { ...datosCobertura, publicaciones };
    }

    const base = solicitudes[0];
    res.json({
      evento: {
        ...base,
        dirigido_a: aLista(base.dirigido_a),
        medios: aLista(base.medios),
        participantes_total: Number(base.participantes_h || 0) + Number(base.participantes_m || 0),
        programa,
        asignaciones,
        cobertura,
      },
    });
  } catch (error) {
    console.error('Error al consultar detalle del evento:', error);
    res.status(500).json({ mensaje: 'No se pudo cargar el detalle del evento.' });
  }
}