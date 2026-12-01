import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout.jsx';
import RutaProtegida from '../../components/RutaProtegida.jsx';
import { useAuth } from '../../components/AuthContext.jsx';
import './Solicitudes.css';

const API = 'http://localhost:3000';

const PUBLICOS = [
  { valor: 'alumnos', etiqueta: 'Alumnos' },
  { valor: 'docentes', etiqueta: 'Docentes' },
  { valor: 'administrativos', etiqueta: 'Administrativos' },
  { valor: 'publico_general', etiqueta: 'Público general' },
];
const ETIQUETA_PUBLICO = Object.fromEntries(PUBLICOS.map((p) => [p.valor, p.etiqueta]));

// Estados del Módulo 2. El texto acompaña siempre al color.
const ESTADOS = {
  enviada: { texto: 'Enviada', clase: 'pending' },
  en_revision: { texto: 'En revisión', clase: 'pending' },
  aprobada: { texto: 'Aprobada', clase: 'assigned' },
  asignada: { texto: 'Asignada', clase: 'assigned' },
  cubierta: { texto: 'Cubierta', clase: 'done' },
  rechazada: { texto: 'Rechazada', clase: 'rejected' },
};

let contadorFilas = 0;
const filaVacia = () => ({ clave: ++contadorFilas, invitado: '', actividad: '', hora: '' });

const formInicial = () => ({
  titulo: '',
  objetivo: '',
  material: '',
  textoPublicacion: '',
  fechaInicio: '',
  fechaTermino: '',
  horaInicio: '',
  horaFin: '',
  dirigidoA: [],
  participantesHombres: '',
  participantesMujeres: '',
  programa: [filaVacia()],
});

function fechaTexto(valor) {
  if (!valor) return '—';
  const fecha = new Date(`${String(valor).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(fecha.getTime())) return '—';
  return new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }).format(fecha);
}

async function peticion(ruta, opciones = {}) {
  let res;
  try {
    res = await fetch(`${API}${ruta}`, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      ...opciones,
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor.');
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(datos.mensaje || 'Ocurrió un error. Intenta de nuevo.');
    error.status = res.status;
    throw error;
  }
  return datos;
}

function EstadoBadge({ estado }) {
  const { texto, clase } = ESTADOS[estado] ?? { texto: estado, clase: 'pending' };
  return <span className={`badge badge--${clase}`}>{texto}</span>;
}

function Campo({ etiqueta, htmlFor, requerido = false, ancho = false, children }) {
  return (
    <div className={`field${ancho ? ' sol-span-2' : ''}`}>
      <label className="field__label" htmlFor={htmlFor}>
        {etiqueta}
        {requerido && <span className="sol-required" aria-hidden="true"> *</span>}
      </label>
      {children}
    </div>
  );
}

function Dato({ etiqueta, ancho = false, children }) {
  return (
    <div className={`sol-detail__item${ancho ? ' sol-detail__item--full' : ''}`}>
      <dt>{etiqueta}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function SolicitudesContenido() {
  const { cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(formInicial);
  const [solicitudes, setSolicitudes] = useState([]);
  const [detalle, setDetalle] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  async function manejarError(err) {
    if (err.status === 401 || err.status === 403) {
      try {
        await cerrarSesion();
      } catch {
        // la sesión ya no es válida; se continúa hacia /login
      }
      navigate('/login', { replace: true });
      return;
    }
    setError(err.message);
  }

  async function cargarHistorial() {
    try {
      const datos = await peticion('/solicitudes');
      setSolicitudes(datos.solicitudes);
    } catch (err) {
      await manejarError(err);
    } finally {
      setCargando(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { cargarHistorial(); }, []);

  const campo = (nombre) => (e) => setForm((f) => ({ ...f, [nombre]: e.target.value }));

  function alternarPublico(valor) {
    setForm((f) => ({
      ...f,
      dirigidoA: f.dirigidoA.includes(valor)
        ? f.dirigidoA.filter((p) => p !== valor)
        : [...f.dirigidoA, valor],
    }));
  }

  function cambiarFila(clave, nombre, valor) {
    setForm((f) => ({
      ...f,
      programa: f.programa.map((fila) => (fila.clave === clave ? { ...fila, [nombre]: valor } : fila)),
    }));
  }

  const agregarFila = () => setForm((f) => ({ ...f, programa: [...f.programa, filaVacia()] }));

  const quitarFila = (clave) => setForm((f) => ({
    ...f,
    programa: f.programa.filter((fila) => fila.clave !== clave),
  }));

  async function enviar(e) {
    e.preventDefault();
    setError('');
    setExito('');
    if (!form.dirigidoA.length) {
      setError('Selecciona al menos un público al que va dirigido el evento.');
      return;
    }
    const eventoDeUnDia = !form.fechaTermino || form.fechaTermino === form.fechaInicio;
    if (eventoDeUnDia && form.horaFin && form.horaFin < form.horaInicio) {
      setError('La hora de término no puede ser anterior a la hora de inicio.');
      return;
    }
    setEnviando(true);
    try {
      await peticion('/solicitudes', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          programa: form.programa.map(({ invitado, actividad, hora }) => ({ invitado, actividad, hora })),
        }),
      });
      setForm(formInicial());
      setExito('Tu solicitud fue enviada correctamente.');
      await cargarHistorial();
    } catch (err) {
      await manejarError(err);
    } finally {
      setEnviando(false);
    }
  }

  async function verDetalle(id) {
    setError('');
    try {
      const datos = await peticion(`/solicitudes/${id}`);
      setDetalle(datos.solicitud);
    } catch (err) {
      await manejarError(err);
    }
  }

  // La hora de término solo se limita cuando el evento dura un único día
  const mismoDia = !form.fechaTermino || form.fechaTermino === form.fechaInicio;
  const horaFinInvalida = Boolean(
    mismoDia && form.horaInicio && form.horaFin && form.horaFin < form.horaInicio,
  );

  return (
    <>
      <header className="sol-header">
        <h1>Solicitudes de cobertura</h1>
        <p className="text-muted">Solicita la cobertura de tus eventos y da seguimiento a su estado.</p>
      </header>

      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {exito && <div className="notice notice--ok" role="status">{exito}</div>}

      <div className="app__columns sol-columns">
        <form className="card card--grow sol-form" onSubmit={enviar}>
          <div>
            <h2>Nueva solicitud</h2>
            <p className="text-muted">Los campos marcados con <span className="sol-required">*</span> son obligatorios.</p>
          </div>

          <section className="sol-section">
            <h3 className="sol-section__title">Datos del evento</h3>
            <Campo etiqueta="Título del evento" htmlFor="titulo" requerido>
              <input id="titulo" className="field__input" value={form.titulo} onChange={campo('titulo')} maxLength={200} required />
            </Campo>
            <Campo etiqueta="Objetivo" htmlFor="objetivo" requerido>
              <textarea id="objetivo" className="field__input field__input--area" value={form.objetivo} onChange={campo('objetivo')} maxLength={5000} required />
            </Campo>
            <Campo etiqueta="Material requerido" htmlFor="material">
              <textarea id="material" className="field__input field__input--area" value={form.material} onChange={campo('material')} maxLength={255} placeholder="Ej. fotografías, video, boletín" />
            </Campo>
            <Campo etiqueta="Texto de publicación" htmlFor="textoPublicacion">
              <textarea id="textoPublicacion" className="field__input field__input--area sol-textarea-lg" value={form.textoPublicacion} onChange={campo('textoPublicacion')} maxLength={10000} placeholder="Texto que se publicará (boletín, infografía, redes sociales)" />
              <p className="sol-counter">{form.textoPublicacion.length} / 10000</p>
            </Campo>
          </section>

          <section className="sol-section">
            <h3 className="sol-section__title">Fecha y horario</h3>
            <div className="sol-grid">
              <Campo etiqueta="Fecha de inicio" htmlFor="fechaInicio" requerido>
                <input id="fechaInicio" className="field__input" type="date" value={form.fechaInicio} onChange={campo('fechaInicio')} required />
              </Campo>
              <Campo etiqueta="Fecha de término" htmlFor="fechaTermino">
                <input id="fechaTermino" className="field__input" type="date" value={form.fechaTermino} min={form.fechaInicio || undefined} onChange={campo('fechaTermino')} />
              </Campo>
              <Campo etiqueta="Hora de inicio" htmlFor="horaInicio" requerido>
                <input id="horaInicio" className="field__input" type="time" value={form.horaInicio} onChange={campo('horaInicio')} required />
              </Campo>
              <Campo etiqueta="Hora de término" htmlFor="horaFin">
                <input
                  id="horaFin"
                  className="field__input"
                  type="time"
                  value={form.horaFin}
                  min={mismoDia && form.horaInicio ? form.horaInicio : undefined}
                  aria-invalid={horaFinInvalida}
                  onChange={campo('horaFin')}
                />
                {horaFinInvalida && (
                  <p className="sol-hint" role="alert">
                    La hora de término no puede ser anterior a la de inicio ({form.horaInicio}).
                  </p>
                )}
              </Campo>
            </div>
          </section>

          <section className="sol-section">
            <h3 className="sol-section__title">Público y asistencia</h3>
            <fieldset className="sol-fieldset">
              <legend className="field__label">Dirigido a <span className="sol-required" aria-hidden="true">*</span></legend>
              <div className="sol-chips">
                {PUBLICOS.map(({ valor, etiqueta }) => {
                  const activo = form.dirigidoA.includes(valor);
                  return (
                    <label key={valor} className={`sol-chip${activo ? ' sol-chip--on' : ''}`}>
                      <input type="checkbox" checked={activo} onChange={() => alternarPublico(valor)} />
                      {activo && <span aria-hidden="true">✓&nbsp;</span>}
                      {etiqueta}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <div className="sol-grid">
              <Campo etiqueta="Participantes esperados · hombres" htmlFor="participantesHombres">
                <input id="participantesHombres" className="field__input" type="number" min="0" inputMode="numeric" value={form.participantesHombres} onChange={campo('participantesHombres')} />
              </Campo>
              <Campo etiqueta="Participantes esperados · mujeres" htmlFor="participantesMujeres">
                <input id="participantesMujeres" className="field__input" type="number" min="0" inputMode="numeric" value={form.participantesMujeres} onChange={campo('participantesMujeres')} />
              </Campo>
            </div>
          </section>

          <section className="sol-section">
            <h3 className="sol-section__title">Programa</h3>
            <div className="sol-program">
              {form.programa.map((fila, indice) => (
                <div className="sol-program__row" key={fila.clave}>
                  <div className="field sol-program__wide">
                    <label className="field__label" htmlFor={`actividad-${fila.clave}`}>
                      Actividad {indice + 1} <span className="sol-required" aria-hidden="true">*</span>
                    </label>
                    <input
                      id={`actividad-${fila.clave}`}
                      className="field__input"
                      value={fila.actividad}
                      maxLength={255}
                      onChange={(e) => cambiarFila(fila.clave, 'actividad', e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor={`invitado-${fila.clave}`}>Invitado</label>
                    <input
                      id={`invitado-${fila.clave}`}
                      className="field__input"
                      value={fila.invitado}
                      maxLength={200}
                      onChange={(e) => cambiarFila(fila.clave, 'invitado', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor={`hora-${fila.clave}`}>Hora</label>
                    <input
                      id={`hora-${fila.clave}`}
                      className="field__input"
                      type="time"
                      value={fila.hora}
                      onChange={(e) => cambiarFila(fila.clave, 'hora', e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => quitarFila(fila.clave)}
                    disabled={form.programa.length === 1}
                    aria-label={`Quitar actividad ${indice + 1}`}
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="btn btn--secondary sol-add" onClick={agregarFila}>
              + Agregar actividad
            </button>
          </section>

          <div className="sol-actions">
            <button type="submit" className="btn" disabled={enviando}>
              {enviando ? 'Enviando…' : 'Enviar solicitud'}
            </button>
          </div>
        </form>

        <aside className="sol-side">
          <section className="card">
            <h2>Mis solicitudes</h2>
            {cargando && <p className="text-muted sol-empty">Cargando…</p>}
            {!cargando && !solicitudes.length && (
              <p className="text-muted sol-empty">Aún no has enviado solicitudes.</p>
            )}
            {!!solicitudes.length && (
              <div className="request-list">
                {solicitudes.map((s) => (
                  <div className="sol-request" key={s.id}>
                    <div className="sol-request__info">
                      <span className="sol-request__title" title={s.titulo}>{s.titulo}</span>
                      <span className="sol-request__meta">Evento: {fechaTexto(s.fechaInicio)}</span>
                    </div>
                    <div className="sol-request__row">
                      <EstadoBadge estado={s.estado} />
                      <button type="button" className="btn btn--secondary" onClick={() => verDetalle(s.id)}>
                        Ver detalle
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {detalle && (
            <section className="card sol-detail" aria-labelledby="sol-detail-title">
              <div className="sol-detail__head">
                <h2 id="sol-detail-title">{detalle.titulo}</h2>
                <EstadoBadge estado={detalle.estado} />
              </div>
              {detalle.motivo && (
                <div className="notice notice--error">
                  <strong>Motivo del rechazo:</strong> {detalle.motivo}
                </div>
              )}
              <dl className="sol-detail__grid">
                <Dato etiqueta="Solicitante">{detalle.solicita}</Dato>
                <Dato etiqueta="Enviada el">{fechaTexto(detalle.fechaSolicitud)}</Dato>
                <Dato etiqueta="Fechas">
                  {fechaTexto(detalle.fechaInicio)}
                  {detalle.fechaTermino && detalle.fechaTermino !== detalle.fechaInicio && ` al ${fechaTexto(detalle.fechaTermino)}`}
                </Dato>
                <Dato etiqueta="Horario">{detalle.horaInicio ?? '—'} a {detalle.horaFin ?? '—'}</Dato>
                <Dato etiqueta="Dirigido a" ancho>
                  {detalle.dirigidoA.length ? detalle.dirigidoA.map((v) => ETIQUETA_PUBLICO[v] || v).join(', ') : '—'}
                </Dato>
                {(detalle.participantesHombres != null || detalle.participantesMujeres != null) && (
                  <Dato etiqueta="Participantes esperados" ancho>
                    {detalle.participantesHombres ?? 0} hombres · {detalle.participantesMujeres ?? 0} mujeres
                  </Dato>
                )}
                {detalle.objetivo && <Dato etiqueta="Objetivo" ancho>{detalle.objetivo}</Dato>}
                {detalle.material && <Dato etiqueta="Material" ancho>{detalle.material}</Dato>}
                {detalle.textoPublicacion && (
                  <Dato etiqueta="Texto de publicación" ancho>
                    <span className="sol-pre">{detalle.textoPublicacion}</span>
                  </Dato>
                )}
              </dl>
              <div>
                <h3 className="sol-section__title">Programa</h3>
                <ul className="sol-detail__list">
                  {detalle.programa.map((fila) => (
                    <li key={fila.id}>
                      {fila.hora && <strong>{fila.hora}</strong>}{fila.hora && ' · '}{fila.actividad}
                      {fila.invitado && <span className="text-muted"> — {fila.invitado}</span>}
                    </li>
                  ))}
                </ul>
              </div>
              <button type="button" className="btn btn--secondary" onClick={() => setDetalle(null)}>Cerrar</button>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}

export default function Solicitudes() {
  return (
    <RutaProtegida roles={['usuario']}>
      <Layout>
        <SolicitudesContenido />
      </Layout>
    </RutaProtegida>
  );
}