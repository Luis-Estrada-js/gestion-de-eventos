import { pool } from '../config/db.js';

const PERIODOS = new Set(['semanal', 'quincenal', 'mensual', 'personalizado']);
const ESTADOS_COBERTURA = new Set([
  'solicitado', 'rechazado', 'programado', 'cubierto', 'no_cubierto', 'cancelado',
]);
const ESTADOS_DIFUSION = new Set(['pendiente', 'programada', 'publicada', 'no_publicada']);

function fechaValida(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function construirWhere(filtros, inicio, fin, alias = 'e') {
  const condiciones = [`${alias}.fecha_inicio BETWEEN ? AND ?`];
  const valores = [inicio, fin];
  if (filtros.area) {
    condiciones.push(`${alias}.area_solicitante = ?`);
    valores.push(filtros.area);
  }
  if (filtros.tipo_evento) {
    condiciones.push(`${alias}.tipo_evento = ?`);
    valores.push(filtros.tipo_evento);
  }
  if (filtros.estado) {
    condiciones.push(`${alias}.estado_cobertura = ?`);
    valores.push(filtros.estado);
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

function etiquetasDifusion(value) {
  return value ? value.split(',').filter(Boolean) : [];
}

export async function obtenerCatalogos(req, res) {
  try {
    const [[areas], [tipos]] = await Promise.all([
      pool.query('SELECT DISTINCT area_solicitante AS valor FROM eventos ORDER BY area_solicitante'),
      pool.query('SELECT DISTINCT tipo_evento AS valor FROM eventos ORDER BY tipo_evento'),
    ]);
    res.json({ areas: areas.map((row) => row.valor), tipos_evento: tipos.map((row) => row.valor) });
  } catch (error) {
    console.error('Error al consultar catálogos de reportes:', error);
    res.status(500).json({ mensaje: 'No se pudieron cargar los filtros del reporte.' });
  }
}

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
  const filtro = {
    area: typeof filtros.area === 'string' ? filtros.area.trim().slice(0, 150) : '',
    tipo_evento: typeof filtros.tipo_evento === 'string' ? filtros.tipo_evento.trim().slice(0, 100) : '',
    estado: typeof filtros.estado === 'string' ? filtros.estado : '',
  };
  if (filtro.estado && !ESTADOS_COBERTURA.has(filtro.estado)) {
    return res.status(400).json({ mensaje: 'El estado de cobertura seleccionado no es válido.' });
  }
  const notas = typeof observaciones === 'string' ? observaciones.trim().slice(0, 3000) : '';
  const anterior = fechaAnterior(fecha_inicio, fecha_fin);
  const actualWhere = construirWhere(filtro, fecha_inicio, fecha_fin);
  const previoWhere = construirWhere(filtro, anterior.inicio, anterior.fin);

  try {
    const [resumenRows, previoRows, estadosRows, diasRows, tiposRows, mediosRows, eventosRows, proximosRows, rechazadosRows] = await Promise.all([
      pool.execute(`
        SELECT COUNT(*) AS total_eventos,
          COALESCE(SUM(estado_cobertura = 'solicitado'), 0) AS solicitado,
          COALESCE(SUM(estado_cobertura = 'rechazado'), 0) AS rechazado,
          COALESCE(SUM(estado_cobertura = 'programado'), 0) AS programado,
          COALESCE(SUM(estado_cobertura = 'cubierto'), 0) AS cubierto,
          COALESCE(SUM(estado_cobertura = 'no_cubierto'), 0) AS no_cubierto,
          COALESCE(SUM(estado_cobertura = 'cancelado'), 0) AS cancelado,
          COALESCE(SUM(participantes_h), 0) AS participantes_h,
          COALESCE(SUM(participantes_m), 0) AS participantes_m,
          SUM(participantes_h IS NOT NULL OR participantes_m IS NOT NULL) AS eventos_con_participantes
        FROM eventos e WHERE ${actualWhere.sql}`, actualWhere.valores),
      pool.execute(`SELECT COUNT(*) AS total FROM eventos e WHERE ${previoWhere.sql}`, previoWhere.valores),
      pool.execute(`SELECT e.estado_cobertura AS estado, COUNT(*) AS total FROM eventos e WHERE ${actualWhere.sql} GROUP BY e.estado_cobertura ORDER BY e.estado_cobertura`, actualWhere.valores),
      pool.execute(`SELECT e.fecha_inicio AS fecha, COUNT(*) AS total FROM eventos e WHERE ${actualWhere.sql} GROUP BY e.fecha_inicio ORDER BY e.fecha_inicio`, actualWhere.valores),
      pool.execute(`SELECT e.tipo_evento AS tipo, COUNT(*) AS total FROM eventos e WHERE ${actualWhere.sql} GROUP BY e.tipo_evento ORDER BY total DESC, e.tipo_evento`, actualWhere.valores),
      pool.execute(`SELECT d.medio, COUNT(*) AS total FROM difusiones d INNER JOIN eventos e ON e.id = d.evento_id WHERE ${actualWhere.sql} GROUP BY d.medio ORDER BY total DESC, d.medio`, actualWhere.valores),
      pool.execute(`
        SELECT e.id, e.titulo, e.solicita, e.area_solicitante, e.tipo_evento,
          e.fecha_inicio, e.fecha_fin, e.hora_inicio, e.hora_fin,
          e.estado_cobertura, e.participantes_h, e.participantes_m,
          (SELECT GROUP_CONCAT(DISTINCT d.estado ORDER BY d.estado SEPARATOR ',') FROM difusiones d WHERE d.evento_id = e.id) AS estados_difusion
        FROM eventos e WHERE ${actualWhere.sql} ORDER BY e.fecha_inicio, e.hora_inicio, e.titulo`, actualWhere.valores),
      pool.execute(`
        SELECT e.id, e.titulo, e.area_solicitante, e.tipo_evento, e.fecha_inicio, e.hora_inicio
        FROM eventos e WHERE ${actualWhere.sql} AND e.estado_cobertura = 'programado' AND e.fecha_inicio > CURRENT_DATE
        ORDER BY e.fecha_inicio, e.hora_inicio`, actualWhere.valores),
      pool.execute(`
        SELECT e.id, e.titulo, e.area_solicitante, e.fecha_inicio, e.estado_cobertura, e.motivo
        FROM eventos e WHERE ${actualWhere.sql} AND e.estado_cobertura IN ('rechazado','no_cubierto')
        ORDER BY e.fecha_inicio, e.titulo`, actualWhere.valores),
    ]);

    const resumen = resumenRows[0][0];
    const previo = Number(previoRows[0][0].total);
    const total = Number(resumen.total_eventos);
    const aprobados = Number(resumen.programado) + Number(resumen.cubierto) + Number(resumen.no_cubierto);
    const variacion = previo === 0 ? null : Number((((total - previo) / previo) * 100).toFixed(1));
    const displayEvents = eventosRows[0].map((evento) => ({
      ...evento,
      estados_difusion: etiquetasDifusion(evento.estados_difusion),
      participantes_total: Number(evento.participantes_h || 0) + Number(evento.participantes_m || 0),
    }));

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
        por_estado: Object.fromEntries(ESTADOS_COBERTURA_KEYS.map((estado) => [estado, Number(resumen[estado]) || 0])),
        aprobados,
        porcentaje_cobertura: aprobados ? Number(((Number(resumen.cubierto) / aprobados) * 100).toFixed(1)) : null,
        participantes: {
          hombres: Number(resumen.participantes_h),
          mujeres: Number(resumen.participantes_m),
          total: Number(resumen.participantes_h) + Number(resumen.participantes_m),
          eventos_con_datos: Number(resumen.eventos_con_participantes || 0),
        },
        comparativo: {
          periodo_anterior: anterior,
          total_anterior: previo,
          diferencia_total: total - previo,
          variacion_porcentual: variacion,
        },
      },
      graficas: {
        eventos_por_estado: estadosRows[0].map((row) => ({ estado: row.estado, total: Number(row.total) })),
        eventos_por_dia: diasRows[0].map((row) => ({ fecha: row.fecha, total: Number(row.total) })),
        eventos_por_tipo: tiposRows[0].map((row) => ({ tipo: row.tipo, total: Number(row.total) })),
        difusion_por_medio: mediosRows[0].map((row) => ({ medio: row.medio, total: Number(row.total) })),
      },
      eventos: displayEvents,
      proximos_programados: proximosRows[0],
      rechazados_no_cubiertos: rechazadosRows[0],
      observaciones: notas,
    });
  } catch (error) {
    console.error('Error al generar reporte:', error);
    res.status(500).json({ mensaje: 'No se pudo generar el reporte. Verifica que las migraciones de eventos estén aplicadas.' });
  }
}

const ESTADOS_COBERTURA_KEYS = [...ESTADOS_COBERTURA];

export async function obtenerDetalleEvento(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ mensaje: 'El identificador del evento no es válido.' });
  try {
    const [eventos] = await pool.execute(`
      SELECT e.id, e.titulo, e.solicita, e.area_solicitante, e.tipo_evento, e.objetivo,
        e.material, e.texto_boletin, e.fecha_solicitud, e.fecha_inicio, e.fecha_fin,
        e.hora_inicio, e.hora_fin, e.participantes_h, e.participantes_m,
        e.estado_cobertura, e.motivo, e.enlace_evidencia
      FROM eventos e WHERE e.id = ? LIMIT 1`, [id]);
    if (!eventos.length) return res.status(404).json({ mensaje: 'No se encontró el evento.' });
    const [programa, difusiones, publicosEvento] = await Promise.all([
      pool.execute('SELECT id, invitado, actividad, hora FROM programa_evento WHERE evento_id = ? ORDER BY hora, id', [id]),
      pool.execute('SELECT id, medio, texto_publicar, fecha_publicacion, fecha_termino, hora_inicio, hora_fin, periodicidad, enlace_fotos, estado FROM difusiones WHERE evento_id = ? ORDER BY fecha_publicacion, id', [id]),
      pool.execute('SELECT publico FROM eventos_dirigido_a WHERE evento_id = ? ORDER BY publico', [id]),
    ]);
    const [publicosDifusion] = await pool.execute(`
      SELECT dd.difusion_id, dd.publico FROM difusiones_dirigido_a dd
      INNER JOIN difusiones d ON d.id = dd.difusion_id WHERE d.evento_id = ? ORDER BY dd.difusion_id, dd.publico`, [id]);
    const audienceByDiffusion = new Map();
    for (const row of publicosDifusion) {
      const list = audienceByDiffusion.get(row.difusion_id) ?? [];
      list.push(row.publico);
      audienceByDiffusion.set(row.difusion_id, list);
    }
    res.json({
      evento: {
        ...eventos[0],
        dirigido_a: publicosEvento[0].map((row) => row.publico),
        participantes_total: Number(eventos[0].participantes_h || 0) + Number(eventos[0].participantes_m || 0),
        programa: programa[0],
        difusiones: difusiones[0].map((difusion) => ({
          ...difusion,
          dirigido_a: audienceByDiffusion.get(difusion.id) ?? [],
        })),
      },
    });
  } catch (error) {
    console.error('Error al consultar detalle del evento:', error);
    res.status(500).json({ mensaje: 'No se pudo cargar el detalle del evento.' });
  }
}
