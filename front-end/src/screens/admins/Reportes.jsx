import { useEffect, useMemo, useState } from 'react';
import Layout from '../../components/Layout';
import './Reportes.css';

const API = 'http://localhost:3000';
const ESTADOS = [
  ['solicitado', 'Solicitado'],
  ['rechazado', 'Rechazado'],
  ['programado', 'Programado'],
  ['cubierto', 'Cubierto'],
  ['no_cubierto', 'No cubierto'],
  ['cancelado', 'Cancelado'],
];
const ETIQUETAS = {
  facebook: 'Facebook', twitter: 'Twitter', instagram: 'Instagram', radio: 'Radio',
  prensa: 'Prensa', portal_web: 'Portal web', pendiente: 'Pendiente',
  programada: 'Programada', publicada: 'Publicada', no_publicada: 'No publicada',
};
const AUDIENCIAS = {
  alumnos: 'Alumnos', docentes: 'Docentes', administrativos: 'Administrativos',
  publico_general: 'Público general',
};

function dateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function periodoFechas(tipo, reference = new Date()) {
  const year = reference.getFullYear();
  const month = reference.getMonth();
  if (tipo === 'semanal') {
    const start = new Date(year, month, reference.getDate());
    const dayFromMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - dayFromMonday);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return { fecha_inicio: dateInput(start), fecha_fin: dateInput(end) };
  }
  if (tipo === 'quincenal') {
    const firstDay = reference.getDate() <= 15 ? 1 : 16;
    const lastDay = firstDay === 1 ? 15 : new Date(year, month + 1, 0).getDate();
    return {
      fecha_inicio: dateInput(new Date(year, month, firstDay)),
      fecha_fin: dateInput(new Date(year, month, lastDay)),
    };
  }
  return {
    fecha_inicio: dateInput(new Date(year, month, 1)),
    fecha_fin: dateInput(new Date(year, month + 1, 0)),
  };
}

function fechaBonita(value, options = { day: '2-digit', month: 'short', year: 'numeric' }) {
  if (!value) return '—';
  const raw = String(value);
  const dateOnly = raw.slice(0, 10);
  const date = options.hour ? new Date(raw) : new Date(`${dateOnly}T00:00:00`);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('es-MX', options).format(date);
}

function numero(value) {
  return new Intl.NumberFormat('es-MX').format(Number(value || 0));
}

function etiquetaEstado(value) {
  return ESTADOS.find(([key]) => key === value)?.[1] ?? (ETIQUETAS[value] || value || 'Sin difusión');
}

function DonutChart({ data }) {
  const palette = ['#d97706', '#b91c1c', '#2563eb', '#15803d', '#7c3aed', '#64748b'];
  const total = data.reduce((sum, item) => sum + item.total, 0);
  let current = 0;
  const segments = data.map((item, index) => {
    const start = current;
    current += total ? (item.total / total) * 100 : 0;
    return `${palette[index % palette.length]} ${start}% ${current}%`;
  });
  return (
    <div className="report-donut-wrap">
      <div className="report-donut" style={{ background: total ? `conic-gradient(${segments.join(', ')})` : 'var(--color-border)' }} aria-label={`Distribución de ${total} eventos por estado`}>
        <div className="report-donut__center"><strong>{numero(total)}</strong><span>eventos</span></div>
      </div>
      <ul className="report-legend">
        {data.map((item, index) => (
          <li key={item.estado}><span className="report-legend__swatch" style={{ backgroundColor: palette[index % palette.length] }} />{etiquetaEstado(item.estado)}<strong>{numero(item.total)}</strong></li>
        ))}
        {!data.length && <li className="text-muted">Sin eventos para mostrar</li>}
      </ul>
    </div>
  );
}

function BarList({ data, labelKey, labelMap = (value) => value, dateLabels = false }) {
  const max = Math.max(1, ...data.map((item) => Number(item.total)));
  if (!data.length) return <p className="text-muted report-chart-empty">Sin datos para mostrar.</p>;
  if (dateLabels) {
    return (
      <div className="report-day-chart" role="img" aria-label="Eventos por día">
        {data.map((item) => (
          <div className="report-day-chart__item" key={item.fecha} title={`${fechaBonita(item.fecha)}: ${numero(item.total)} eventos`}>
            <span className="report-day-chart__value">{numero(item.total)}</span>
            <div className="report-day-chart__bar" style={{ height: `${Math.max(5, (item.total / max) * 100)}%` }} />
            <span className="report-day-chart__label">{fechaBonita(item.fecha, { day: '2-digit', month: 'short' })}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="report-bar-list">
      {data.map((item, index) => (
        <div className="report-bar-list__row" key={item[labelKey] || index}>
          <span title={labelMap(item[labelKey])}>{labelMap(item[labelKey])}</span>
          <div className="report-bar-list__track"><div style={{ width: `${(item.total / max) * 100}%` }} /></div>
          <strong>{numero(item.total)}</strong>
        </div>
      ))}
    </div>
  );
}

function EventDetail({ eventoId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`${API}/reportes/eventos/${eventoId}`, { credentials: 'include' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.mensaje || 'No se pudo cargar el evento.');
        return data.evento;
      })
      .then((data) => { if (active) setDetail(data); })
      .catch((reason) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [eventoId]);

  useEffect(() => {
    function handleKey(event) { if (event.key === 'Escape') onClose(); }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div className="report-modal" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="report-modal__panel" role="dialog" aria-modal="true" aria-labelledby="report-detail-title">
        <div className="row row--between report-modal__header">
          <h2 id="report-detail-title">Detalle del evento</h2>
          <button className="btn btn--secondary" type="button" onClick={onClose}>Cerrar</button>
        </div>
        {loading && <p className="text-muted">Cargando detalle…</p>}
        {error && <p className="notice notice--error" role="alert">{error}</p>}
        {detail && (
          <div className="stack report-detail">
            <div><span className="report-detail__label">Evento</span><strong>{detail.titulo}</strong></div>
            <div className="report-detail__grid">
              <div><span className="report-detail__label">Solicita</span>{detail.solicita}</div>
              <div><span className="report-detail__label">Área</span>{detail.area_solicitante}</div>
              <div><span className="report-detail__label">Tipo</span>{detail.tipo_evento}</div>
              <div><span className="report-detail__label">Cobertura</span>{etiquetaEstado(detail.estado_cobertura)}</div>
              <div><span className="report-detail__label">Fechas</span>{fechaBonita(detail.fecha_inicio)} – {fechaBonita(detail.fecha_fin)}</div>
              <div><span className="report-detail__label">Horario</span>{detail.hora_inicio || '—'} – {detail.hora_fin || '—'}</div>
              <div><span className="report-detail__label">Participantes</span>{numero(detail.participantes_total)} (H: {numero(detail.participantes_h)}, M: {numero(detail.participantes_m)})</div>
              <div><span className="report-detail__label">Dirigido a</span>{detail.dirigido_a.length ? detail.dirigido_a.map((value) => AUDIENCIAS[value] || value).join(', ') : '—'}</div>
            </div>
            <div><span className="report-detail__label">Objetivo</span><p>{detail.objetivo || '—'}</p></div>
            <div><span className="report-detail__label">Material</span><p>{detail.material || '—'}</p></div>
            <div><span className="report-detail__label">Texto de boletín</span><p className="report-detail__long-text">{detail.texto_boletin || '—'}</p></div>
            {detail.motivo && <div><span className="report-detail__label">Motivo</span><p>{detail.motivo}</p></div>}
            {detail.enlace_evidencia && <div><span className="report-detail__label">Evidencia</span><a href={detail.enlace_evidencia} target="_blank" rel="noreferrer">Abrir evidencia</a></div>}
            <div>
              <h3>Programa</h3>
              {detail.programa.length ? <ul>{detail.programa.map((row) => <li key={row.id}>{row.hora || '—'} · {row.actividad}{row.invitado ? ` — ${row.invitado}` : ''}</li>)}</ul> : <p className="text-muted">Sin programa registrado.</p>}
            </div>
            <div>
              <h3>Difusión</h3>
              {detail.difusiones.length ? detail.difusiones.map((row) => (
                <article className="report-detail__diffusion" key={row.id}>
                  <strong>{ETIQUETAS[row.medio] || row.medio}</strong><span>{etiquetaEstado(row.estado)}</span>
                  <p>{row.texto_publicar || 'Sin texto para publicar.'}</p>
                  <small>{row.fecha_publicacion ? fechaBonita(row.fecha_publicacion) : 'Sin fecha'}{row.fecha_termino ? ` – ${fechaBonita(row.fecha_termino)}` : ''} · {row.periodicidad || 'Sin periodicidad'}</small>
                  {row.dirigido_a.length > 0 && <small>Dirigido a: {row.dirigido_a.map((value) => AUDIENCIAS[value] || value).join(', ')}</small>}
                  {row.enlace_fotos && <a href={row.enlace_fotos} target="_blank" rel="noreferrer">Abrir fotografías</a>}
                </article>
              )) : <p className="text-muted">Sin acciones de difusión registradas.</p>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default function Reportes() {
  const defaultPeriod = useMemo(() => periodoFechas('mensual'), []);
  const [period, setPeriod] = useState('mensual');
  const [startDate, setStartDate] = useState(defaultPeriod.fecha_inicio);
  const [endDate, setEndDate] = useState(defaultPeriod.fecha_fin);
  const [filters, setFilters] = useState({ area: '', tipo_evento: '', estado: '' });
  const [observations, setObservations] = useState('');
  const [catalogs, setCatalogs] = useState({ areas: [], tipos_evento: [] });
  const [report, setReport] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API}/reportes/catalogos`, { credentials: 'include' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.mensaje || 'No se pudieron cargar los filtros.');
        setCatalogs(data);
      })
      .catch((reason) => setError(reason.message));
  }, []);

  function changePeriod(value) {
    setPeriod(value);
    if (value !== 'personalizado') {
      const dates = periodoFechas(value);
      setStartDate(dates.fecha_inicio);
      setEndDate(dates.fecha_fin);
    }
  }

  async function generateReport(event) {
    event.preventDefault();
    setError('');
    setReport(null);
    setLoading(true);
    try {
      const response = await fetch(`${API}/reportes/generar`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo_periodo: period,
          fecha_inicio: startDate,
          fecha_fin: endDate,
          filtros: filters,
          observaciones: observations,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.mensaje || 'No se pudo generar el reporte.');
      setReport(data);
    } catch (reason) {
      setError(reason.message || 'No se pudo conectar con el servidor.');
    } finally {
      setLoading(false);
    }
  }

  const statusData = report?.graficas.eventos_por_estado ?? [];
  const totals = report?.resumen;

  return (
    <Layout>
      <header className="report-page-header">
        <div>
          <p className="report-eyebrow">Prensa y difusión</p>
          <h1>Reportes de eventos</h1>
          <p className="text-muted">Consulta la cobertura y difusión de eventos universitarios.</p>
        </div>
      </header>

      <form className="card report-controls" onSubmit={generateReport}>
        <div className="report-controls__heading">
          <div><h2>Periodo y filtros</h2><p className="text-muted">El reporte incluye eventos cuya fecha de inicio cae dentro del periodo.</p></div>
        </div>
        <div className="report-controls__grid">
          <label className="field">
            <span className="field__label">Tipo de periodo</span>
            <select className="field__input" value={period} onChange={(event) => changePeriod(event.target.value)}>
              <option value="semanal">Semanal (lunes a domingo)</option>
              <option value="quincenal">Quincenal (1–15 o 16–fin de mes)</option>
              <option value="mensual">Mensual</option>
              <option value="personalizado">Personalizado</option>
            </select>
          </label>
          <label className="field">
            <span className="field__label">Fecha inicial</span>
            <input className="field__input" type="date" value={startDate} disabled={period !== 'personalizado'} onChange={(event) => setStartDate(event.target.value)} required />
          </label>
          <label className="field">
            <span className="field__label">Fecha final</span>
            <input className="field__input" type="date" value={endDate} disabled={period !== 'personalizado'} onChange={(event) => setEndDate(event.target.value)} required />
          </label>
          <label className="field">
            <span className="field__label">Área solicitante</span>
            <select className="field__input" value={filters.area} onChange={(event) => setFilters({ ...filters, area: event.target.value })}>
              <option value="">Todas las áreas</option>
              {catalogs.areas.map((area) => <option key={area} value={area}>{area}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field__label">Tipo de evento</span>
            <select className="field__input" value={filters.tipo_evento} onChange={(event) => setFilters({ ...filters, tipo_evento: event.target.value })}>
              <option value="">Todos los tipos</option>
              {catalogs.tipos_evento.map((tipo) => <option key={tipo} value={tipo}>{tipo}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field__label">Estado de cobertura</span>
            <select className="field__input" value={filters.estado} onChange={(event) => setFilters({ ...filters, estado: event.target.value })}>
              <option value="">Todos los estados</option>
              {ESTADOS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <label className="field report-observations-entry">
          <span className="field__label">Observaciones del reporte</span>
          <textarea className="field__input field__input--area" maxLength={3000} value={observations} onChange={(event) => setObservations(event.target.value)} placeholder="Notas para acompañar este reporte (opcional)" />
        </label>
        <div className="row report-controls__actions">
          <button className="btn" type="submit" disabled={loading || !startDate || !endDate}>{loading ? 'Generando…' : 'Generar reporte'}</button>
          {report && <button className="btn btn--secondary" type="button" onClick={() => window.print()}>Exportar a PDF</button>}
        </div>
      </form>

      {error && <p className="notice notice--error" role="alert">{error}</p>}
      {!report && !loading && !error && <div className="card report-intro"><h2>Genera un reporte</h2><p className="text-muted">Selecciona el periodo y los filtros para consultar los eventos registrados.</p></div>}
      {loading && <div className="card report-intro" role="status"><p className="text-muted">Consultando eventos y preparando el reporte…</p></div>}

      {report && (
        <div className="report-document" id="report-document">
          <header className="report-document__header">
            <div>
              <p className="report-eyebrow">Universidad · Prensa y difusión</p>
              <h2>{report.encabezado.titulo}</h2>
              <p className="text-muted">Periodo {report.encabezado.tipo_periodo} · {fechaBonita(report.encabezado.fecha_inicio)} – {fechaBonita(report.encabezado.fecha_fin)}</p>
              <p className="report-filter-summary">Filtros: {[
                report.filtros_aplicados.area && `Área: ${report.filtros_aplicados.area}`,
                report.filtros_aplicados.tipo_evento && `Tipo: ${report.filtros_aplicados.tipo_evento}`,
                report.filtros_aplicados.estado && `Cobertura: ${etiquetaEstado(report.filtros_aplicados.estado)}`,
              ].filter(Boolean).join(' · ') || 'Sin filtros adicionales'}</p>
            </div>
            <div className="report-generated"><span>Generado por</span><strong>{report.encabezado.generado_por}</strong><span>{fechaBonita(report.encabezado.generado_en, { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div>
          </header>

          {totals.total_eventos === 0 && <div className="notice notice--ok report-empty" role="status">No hay eventos registrados para el periodo y los filtros seleccionados.</div>}

          <section className="report-section" aria-labelledby="report-summary-title">
            <div className="report-section__heading"><div><p className="report-eyebrow">Vista general</p><h2 id="report-summary-title">Resumen del periodo</h2></div></div>
            <div className="report-stat-grid">
              <article className="report-stat report-stat--primary"><span>Total de eventos</span><strong>{numero(totals.total_eventos)}</strong><small>{totals.comparativo.diferencia_total >= 0 ? '+' : ''}{numero(totals.comparativo.diferencia_total)} vs. periodo anterior{totals.comparativo.variacion_porcentual !== null ? ` (${totals.comparativo.variacion_porcentual > 0 ? '+' : ''}${totals.comparativo.variacion_porcentual}%)` : ' (sin base previa)'}</small></article>
              <article className="report-stat"><span>Cobertura realizada</span><strong>{totals.porcentaje_cobertura === null ? '—' : `${totals.porcentaje_cobertura}%`}</strong><small>{numero(totals.aprobados)} eventos aprobados</small></article>
              <article className="report-stat"><span>Participantes</span><strong>{numero(totals.participantes.total)}</strong><small>{numero(totals.participantes.hombres)} hombres · {numero(totals.participantes.mujeres)} mujeres</small></article>
              {ESTADOS.map(([key, label]) => <article className="report-stat report-stat--compact" key={key}><span>{label}</span><strong>{numero(totals.por_estado[key])}</strong></article>)}
            </div>
          </section>

          <section className="report-section" aria-labelledby="report-charts-title">
            <div className="report-section__heading"><div><p className="report-eyebrow">Distribución</p><h2 id="report-charts-title">Eventos y difusión</h2></div></div>
            <div className="report-chart-grid">
              <article className="card report-chart-card"><h3>Eventos por estado</h3><DonutChart data={statusData} /></article>
              <article className="card report-chart-card report-chart-card--wide"><h3>Eventos por día</h3><BarList data={report.graficas.eventos_por_dia} labelKey="fecha" dateLabels /></article>
              <article className="card report-chart-card"><h3>Eventos por tipo</h3><BarList data={report.graficas.eventos_por_tipo} labelKey="tipo" /></article>
              <article className="card report-chart-card"><h3>Difusión por medio</h3><BarList data={report.graficas.difusion_por_medio} labelKey="medio" labelMap={(value) => ETIQUETAS[value] || value} /></article>
            </div>
          </section>

          <section className="report-section" aria-labelledby="report-events-title">
            <div className="report-section__heading"><div><p className="report-eyebrow">Detalle</p><h2 id="report-events-title">Eventos del periodo</h2></div><span className="text-muted">{numero(report.eventos.length)} registros</span></div>
            <div className="report-table-wrap">
              <table className="report-table">
                <thead><tr><th>Fecha</th><th>Evento</th><th>Solicitante</th><th>Cobertura</th><th>Difusión</th><th>Participantes</th></tr></thead>
                <tbody>
                  {report.eventos.map((evento) => (
                    <tr key={evento.id}>
                      <td>{fechaBonita(evento.fecha_inicio)}</td>
                      <td><button className="report-event-link" type="button" onClick={() => setSelectedEvent(evento.id)}>{evento.titulo}</button><small>{evento.tipo_evento} · {evento.area_solicitante}</small></td>
                      <td>{evento.solicita}</td>
                      <td><span className={`report-status report-status--${evento.estado_cobertura}`}>{etiquetaEstado(evento.estado_cobertura)}</span></td>
                      <td>{evento.estados_difusion.length ? evento.estados_difusion.map((state) => <span className={`report-status report-status--${state}`} key={state}>{etiquetaEstado(state)}</span>) : <span className="text-muted">Sin registro</span>}</td>
                      <td>{numero(evento.participantes_total)}</td>
                    </tr>
                  ))}
                  {!report.eventos.length && <tr><td colSpan="6" className="report-table__empty">No hay eventos para mostrar.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <div className="report-lower-grid">
            <section className="card report-list-section" aria-labelledby="report-upcoming-title">
              <p className="report-eyebrow">Agenda</p><h2 id="report-upcoming-title">Próximos programados</h2>
              {report.proximos_programados.length ? <ul className="report-event-list">{report.proximos_programados.map((event) => <li key={event.id}><div><strong>{event.titulo}</strong><span>{event.area_solicitante} · {event.tipo_evento}</span></div><time>{fechaBonita(event.fecha_inicio)}{event.hora_inicio ? ` · ${String(event.hora_inicio).slice(0, 5)}` : ''}</time></li>)}</ul> : <p className="text-muted report-list-empty">No hay próximos eventos programados en este periodo.</p>}
            </section>
            <section className="card report-list-section" aria-labelledby="report-rejected-title">
              <p className="report-eyebrow">Seguimiento</p><h2 id="report-rejected-title">Rechazados y no cubiertos</h2>
              {report.rechazados_no_cubiertos.length ? <ul className="report-event-list">{report.rechazados_no_cubiertos.map((event) => <li key={event.id}><div><strong>{event.titulo}</strong><span>{fechaBonita(event.fecha_inicio)} · {etiquetaEstado(event.estado_cobertura)}</span><p>{event.motivo || 'Motivo no registrado'}</p></div></li>)}</ul> : <p className="text-muted report-list-empty">No hay eventos rechazados o no cubiertos en este periodo.</p>}
            </section>
          </div>

          {report.observaciones && <section className="card report-observations"><p className="report-eyebrow">Notas</p><h2>Observaciones</h2><p>{report.observaciones}</p></section>}
          <footer className="report-document__footer"><span>Reporte de cobertura y difusión de eventos</span><span>{report.encabezado.generado_por} · {fechaBonita(report.encabezado.generado_en)}</span></footer>
        </div>
      )}

      {selectedEvent && <EventDetail eventoId={selectedEvent} onClose={() => setSelectedEvent(null)} />}
    </Layout>
  );
}
