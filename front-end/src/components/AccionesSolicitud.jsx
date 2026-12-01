import { useEffect, useState } from 'react';
import { coberturaApi } from './coberturaApi';
import { FUNCIONES } from './coberturaCatalogos';

// Acciones disponibles según el estado de la solicitud.
// Regla del manual: un solo botón primario por vista.
export default function AccionesSolicitud({ solicitud, onActualizada, onErrorSesion }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  // Ejecuta una llamada al servidor y actualiza la solicitud con la respuesta
  async function ejecutar(llamada, mensajeOk) {
    setEnviando(true);
    setError('');
    setAviso('');
    try {
      const { solicitud: actualizada } = await llamada();
      onActualizada(actualizada);
      setAviso(mensajeOk);
      return true;
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        onErrorSesion(err);
      } else {
        setError(err.message);
      }
      return false;
    } finally {
      setEnviando(false);
    }
  }

  const avisos = (
    <>
      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {aviso && <div className="notice notice--ok" role="status">{aviso}</div>}
    </>
  );

  const { estado } = solicitud;

  if (estado === 'enviada' || estado === 'en_revision') {
    return (
      <Revision solicitud={solicitud} enviando={enviando} ejecutar={ejecutar}>
        {avisos}
      </Revision>
    );
  }

  if (estado === 'aprobada' || estado === 'asignada') {
    return (
      <>
        {avisos}
        <Asignacion solicitud={solicitud} enviando={enviando} ejecutar={ejecutar} onErrorSesion={onErrorSesion} />
        {estado === 'asignada' && (
          <RegistroCobertura solicitud={solicitud} enviando={enviando} ejecutar={ejecutar} />
        )}
      </>
    );
  }

  // cubierta / rechazada: sin acciones, solo avisos de la última operación
  return avisos;
}

// ===== Recibir · Aprobar · Rechazar =====
function Revision({ solicitud, enviando, ejecutar, children }) {
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const { id, estado } = solicitud;

  async function confirmarRechazo(e) {
    e.preventDefault();
    const ok = await ejecutar(() => coberturaApi.rechazar(id, motivo.trim()), 'Solicitud rechazada.');
    if (ok) {
      setRechazando(false);
      setMotivo('');
    }
  }

  return (
    <section className="section" aria-labelledby="titulo-revision">
      <h3 id="titulo-revision">Revisión</h3>
      <p className="text-muted">
        {estado === 'enviada'
          ? 'Marca la solicitud como recibida para iniciar su revisión.'
          : 'Aprueba la solicitud para poder asignar al personal de prensa.'}
      </p>
      {children}

      {rechazando ? (
        <form className="stack" onSubmit={confirmarRechazo}>
          <label className="field">
            <span className="field__label">Motivo del rechazo</span>
            <textarea
              className="field__input field__input--area"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              minLength={5}
              maxLength={500}
              required
              autoFocus
            />
          </label>
          <div className="row">
            <button type="submit" className="btn" disabled={enviando || motivo.trim().length < 5}>
              Confirmar rechazo
            </button>
            <button type="button" className="btn btn--secondary" onClick={() => setRechazando(false)}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="row">
          {estado === 'enviada' ? (
            <button
              type="button"
              className="btn"
              disabled={enviando}
              onClick={() => ejecutar(() => coberturaApi.recibir(id), 'Solicitud recibida. Ahora está en revisión.')}
            >
              Recibir solicitud
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              disabled={enviando}
              onClick={() => ejecutar(() => coberturaApi.aprobar(id), 'Solicitud aprobada. Ya puedes asignar personal.')}
            >
              Aprobar
            </button>
          )}
          <button
            type="button"
            className="btn btn--secondary"
            disabled={enviando}
            onClick={() => setRechazando(true)}
          >
            Rechazar
          </button>
        </div>
      )}
    </section>
  );
}

// ===== Asignar personal de prensa =====
function Asignacion({ solicitud, enviando, ejecutar, onErrorSesion }) {
  const [responsables, setResponsables] = useState([]);
  const [errorCarga, setErrorCarga] = useState('');
  const [responsableId, setResponsableId] = useState('');
  const [funcion, setFuncion] = useState('');
  const { id, estado, asignaciones } = solicitud;
  const esPrimario = estado === 'aprobada';

  useEffect(() => {
    let activo = true;
    coberturaApi
      .responsables()
      .then((datos) => activo && setResponsables(datos.responsables))
      .catch((err) => {
        if (!activo) return;
        if (err.status === 401 || err.status === 403) onErrorSesion(err);
        else setErrorCarga(err.message);
      });
    return () => {
      activo = false;
    };
  }, [onErrorSesion]);

  async function asignar(e) {
    e.preventDefault();
    const ok = await ejecutar(
      () => coberturaApi.asignar(id, { responsableId: Number(responsableId), funcion }),
      'Personal asignado.'
    );
    if (ok) {
      setResponsableId('');
      setFuncion('');
    }
  }

  return (
    <section className="section" aria-labelledby="titulo-asignacion">
      <h3 id="titulo-asignacion">Personal asignado</h3>

      {asignaciones.length === 0 ? (
        <p className="text-muted">Aún no hay personal asignado.</p>
      ) : (
        <ul className="assign-list">
          {asignaciones.map((a) => (
            <li key={a.id} className="assign-list__item">
              <div>
                <div className="request-list__title">{a.responsable}</div>
                <div className="text-muted">{FUNCIONES[a.funcion] ?? a.funcion}</div>
              </div>
              <button
                type="button"
                className="btn btn--secondary"
                disabled={enviando}
                aria-label={`Quitar a ${a.responsable} (${FUNCIONES[a.funcion]})`}
                onClick={() =>
                  ejecutar(() => coberturaApi.quitarAsignacion(id, a.id), 'Asignación eliminada.')
                }
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}

      {errorCarga && <div className="notice notice--error" role="alert">{errorCarga}</div>}

      <form className="stack" onSubmit={asignar}>
        <div className="form-grid">
          <label className="field">
            <span className="field__label">Responsable</span>
            <select
              className="field__input"
              value={responsableId}
              onChange={(e) => setResponsableId(e.target.value)}
              required
            >
              <option value="">Selecciona…</option>
              {responsables.map((r) => (
                <option key={r.id} value={r.id}>{r.nombre}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field__label">Función</span>
            <select
              className="field__input"
              value={funcion}
              onChange={(e) => setFuncion(e.target.value)}
              required
            >
              <option value="">Selecciona…</option>
              {Object.entries(FUNCIONES).map(([valor, texto]) => (
                <option key={valor} value={valor}>{texto}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="row">
          <button
            type="submit"
            className={esPrimario ? 'btn' : 'btn btn--secondary'}
            disabled={enviando || !responsableId || !funcion}
          >
            {esPrimario ? 'Asignar' : 'Agregar responsable'}
          </button>
        </div>
      </form>
    </section>
  );
}

// ===== Registrar la cobertura realizada =====
function RegistroCobertura({ solicitud, enviando, ejecutar }) {
  const [datos, setDatos] = useState({
    enlaceEvidencia: '',
    instagram: '',
    fechaInstagram: '',
    facebook: '',
    fechaFacebook: '',
    notas: '',
  });

  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }));

  function registrar(e) {
    e.preventDefault();

    // Cada red social se registra por separado. Si un enlace está vacío,
    // simplemente no se incluye en el arreglo enviado al servidor.
    const publicaciones = [
      {
        redSocial: 'instagram',
        enlacePublicacion: datos.instagram.trim(),
        fechaPublicacion: datos.fechaInstagram || null,
      },
      {
        redSocial: 'facebook',
        enlacePublicacion: datos.facebook.trim(),
        fechaPublicacion: datos.fechaFacebook || null,
      },
    ]
      .filter((publicacion) => publicacion.enlacePublicacion)
      .map((publicacion) => ({
        ...publicacion,
        fechaPublicacion: publicacion.fechaPublicacion || undefined,
      }));

    const { instagram, fechaInstagram, facebook, fechaFacebook, ...resto } = datos;
    ejecutar(
      () => coberturaApi.registrarCobertura(solicitud.id, { ...resto, publicaciones }),
      'Cobertura registrada. La solicitud quedó como cubierta.'
    );
  }

  return (
    <section className="section" aria-labelledby="titulo-registro">
      <h3 id="titulo-registro">Registrar cobertura</h3>
      <form className="stack" onSubmit={registrar}>
        <label className="field">
          <span className="field__label">Enlace de evidencia (carpeta de fotos o video)</span>
          <input
            type="url"
            className="field__input"
            placeholder="https://"
            value={datos.enlaceEvidencia}
            onChange={cambiar('enlaceEvidencia')}
            maxLength={500}
            required
          />
        </label>
        <div className="form-grid">
          <label className="field">
            <span className="field__label">Enlace de Instagram (opcional)</span>
            <input
              type="url"
              className="field__input"
              placeholder="https://www.instagram.com/p/..."
              value={datos.instagram}
              onChange={cambiar('instagram')}
              maxLength={500}
            />
            <span className="text-muted">Pega el enlace de la publicación de Instagram.</span>
          </label>
          <label className="field">
            <span className="field__label">Fecha de publicación en Instagram (opcional)</span>
            <input
              type="date"
              className="field__input"
              value={datos.fechaInstagram}
              onChange={cambiar('fechaInstagram')}
              disabled={!datos.instagram.trim()}
            />
          </label>
          <label className="field">
            <span className="field__label">Enlace de Facebook (opcional)</span>
            <input
              type="url"
              className="field__input"
              placeholder="https://www.facebook.com/..."
              value={datos.facebook}
              onChange={cambiar('facebook')}
              maxLength={500}
            />
            <span className="text-muted">Pega el enlace de la publicación de Facebook.</span>
          </label>
          <label className="field">
            <span className="field__label">Fecha de publicación en Facebook (opcional)</span>
            <input
              type="date"
              className="field__input"
              value={datos.fechaFacebook}
              onChange={cambiar('fechaFacebook')}
              disabled={!datos.facebook.trim()}
            />
          </label>
        </div>
        <label className="field">
          <span className="field__label">Notas (opcional)</span>
          <textarea
            className="field__input field__input--area"
            value={datos.notas}
            onChange={cambiar('notas')}
            maxLength={2000}
          />
        </label>
        <div className="row">
          <button type="submit" className="btn" disabled={enviando || !datos.enlaceEvidencia}>
            Registrar cobertura
          </button>
        </div>
      </form>
    </section>
  );
}
