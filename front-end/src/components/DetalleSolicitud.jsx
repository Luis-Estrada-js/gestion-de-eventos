import { useEffect, useRef, useState } from 'react';
import { coberturaApi } from './coberturaApi';
import { DIRIGIDO_A, FUNCIONES, MEDIOS, TIPOS, fecha, fechaHora } from './coberturaCatalogos';
import EstadoBadge from './EstadoBadge';
import AccionesSolicitud from './AccionesSolicitud';

// Panel lateral con el detalle de una solicitud y sus acciones.
export default function DetalleSolicitud({ id, onCerrar, onCambio, onErrorSesion }) {
  const [solicitud, setSolicitud] = useState(null);
  const [error, setError] = useState('');
  const panelRef = useRef(null);

  // Cargar detalle. El componente se monta de nuevo por cada solicitud (key={id}),
  // así que el estado inicial ya está vacío.
  useEffect(() => {
    let activo = true;
    coberturaApi
      .detalle(id)
      .then((datos) => activo && setSolicitud(datos.solicitud))
      .catch((err) => {
        if (!activo) return;
        if (err.status === 401 || err.status === 403) onErrorSesion(err);
        else setError(err.message);
      });
    return () => {
      activo = false;
    };
  }, [id, onErrorSesion]);

  // Foco en el panel al abrir, Escape para cerrar y devolver el foco al salir
  useEffect(() => {
    const anterior = document.activeElement;
    panelRef.current?.focus();
    const alTeclear = (e) => e.key === 'Escape' && onCerrar();
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      anterior?.focus?.();
    };
  }, [onCerrar]);

  function actualizar(nueva) {
    setSolicitud(nueva);
    onCambio(nueva);
  }

  return (
    <>
      <div className="drawer-backdrop" onClick={onCerrar} />
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-detalle"
        tabIndex={-1}
        ref={panelRef}
      >
        <div className="row row--between drawer__header">
          <span className="text-muted">
            {solicitud ? `Solicitud #${solicitud.id} · ${TIPOS[solicitud.tipo]}` : 'Solicitud'}
          </span>
          <button type="button" className="btn btn--secondary" onClick={onCerrar}>
            Cerrar
          </button>
        </div>

        {error && <div className="notice notice--error" role="alert">{error}</div>}
        {!solicitud && !error && <p className="text-muted">Cargando…</p>}

        {solicitud && (
          <>
            <div className="stack">
              <h2 id="titulo-detalle">{solicitud.titulo}</h2>
              <div>
                <EstadoBadge estado={solicitud.estado} />
              </div>
            </div>

            <Datos s={solicitud} />
            {solicitud.programa.length > 0 && <Programa programa={solicitud.programa} />}
            <Seguimiento s={solicitud} />

            <AccionesSolicitud
              solicitud={solicitud}
              onActualizada={actualizar}
              onErrorSesion={onErrorSesion}
            />

            {solicitud.estado === 'cubierta' && <CoberturaRealizada s={solicitud} />}
          </>
        )}
      </aside>
    </>
  );
}

// ===== Secciones de solo lectura =====
function Dato({ etiqueta, children }) {
  if (children === null || children === undefined || children === '') return null;
  return (
    <>
      <dt>{etiqueta}</dt>
      <dd>{children}</dd>
    </>
  );
}

function Enlace({ href }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {href}
    </a>
  );
}

function Datos({ s }) {
  const rangoFechas = s.fechaTermino && s.fechaTermino !== s.fechaInicio
    ? `${fecha(s.fechaInicio)} al ${fecha(s.fechaTermino)}`
    : fecha(s.fechaInicio);
  const rangoHoras = s.horaTermino ? `${s.horaInicio} a ${s.horaTermino}` : s.horaInicio;
  const esCobertura = s.tipo === 'cobertura';
  const participantes =
    s.participantesHombres != null || s.participantesMujeres != null
      ? `${s.participantesHombres ?? 0} hombres · ${s.participantesMujeres ?? 0} mujeres`
      : null;

  return (
    <section className="section" aria-labelledby="titulo-datos">
      <h3 id="titulo-datos">{esCobertura ? 'Datos del evento' : 'Datos de la publicación'}</h3>
      <dl className="details">
        <Dato etiqueta="Solicita">{s.solicita}</Dato>
        <Dato etiqueta="Capturó">{`${s.solicitante} (${s.correoSolicitante})`}</Dato>
        <Dato etiqueta="Dirigido a">{s.dirigidoA.map((d) => DIRIGIDO_A[d] ?? d).join(', ')}</Dato>
        <Dato etiqueta={esCobertura ? 'Infografía o boletín' : 'Texto para publicar'}>
          {s.textoPublicacion && <span className="texto-publicacion">{s.textoPublicacion}</span>}
        </Dato>
        <Dato etiqueta="Horario">{rangoHoras}</Dato>
        {esCobertura ? (
          <>
            <Dato etiqueta="Material">{s.material}</Dato>
            <Dato etiqueta="Participantes">{participantes}</Dato>
          </>
        ) : (
          <>
            <Dato etiqueta="Medios">{s.medios.map((m) => MEDIOS[m] ?? m).join(', ')}</Dato>
            <Dato etiqueta="Periodicidad">{s.periodicidad}</Dato>
            <Dato etiqueta="Imágenes">{s.enlaceImagenes && <Enlace href={s.enlaceImagenes} />}</Dato>
          </>
        )}
        <Dato etiqueta="Objetivo">{s.objetivo}</Dato>
        <Dato etiqueta={esCobertura ? 'Infografía o boletín' : 'Texto para publicar'}>
          {s.textoPublicacion && <span className="texto-publicacion">{s.textoPublicacion}</span>}
        </Dato>
      </dl>
    </section>
  );
}

function Programa({ programa }) {
  return (
    <section className="section" aria-labelledby="titulo-programa">
      <h3 id="titulo-programa">Programa</h3>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Hora</th>
              <th scope="col">Actividad</th>
              <th scope="col">Invitados</th>
            </tr>
          </thead>
          <tbody>
            {programa.map((p) => (
              <tr key={p.id}>
                <td>{p.hora ?? '—'}</td>
                <td>{p.actividad}</td>
                <td>{p.invitado ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Seguimiento({ s }) {
  const revisoEtiqueta = s.estado === 'rechazada' ? 'Rechazó' : 'Aprobó';
  return (
    <section className="section" aria-labelledby="titulo-seguimiento">
      <h3 id="titulo-seguimiento">Seguimiento</h3>
      <dl className="details">
        <Dato etiqueta="Enviada">{fechaHora(s.creadoEn)}</Dato>
        <Dato etiqueta="Recibió">{s.recibidoPor && `${s.recibidoPor} · ${fechaHora(s.recibidoEn)}`}</Dato>
        <Dato etiqueta={revisoEtiqueta}>{s.revisadoPor && `${s.revisadoPor} · ${fechaHora(s.revisadoEn)}`}</Dato>
        <Dato etiqueta="Motivo">{s.motivoRechazo}</Dato>
      </dl>
    </section>
  );
}

function CoberturaRealizada({ s }) {
  const c = s.cobertura;
  return (
    <>
      <section className="section" aria-labelledby="titulo-personal">
        <h3 id="titulo-personal">Personal que cubrió</h3>
        <ul className="assign-list">
          {s.asignaciones.map((a) => (
            <li key={a.id} className="assign-list__item">
              <div>
                <div className="request-list__title">{a.responsable}</div>
                <div className="text-muted">{FUNCIONES[a.funcion] ?? a.funcion}</div>
              </div>
            </li>
          ))}
        </ul>
      </section>
      {c && (
        <section className="section" aria-labelledby="titulo-cobertura">
          <h3 id="titulo-cobertura">Cobertura realizada</h3>
          <dl className="details">
            <Dato etiqueta="Evidencia"><Enlace href={c.enlaceEvidencia} /></Dato>
            <Dato etiqueta="Publicaciones">
              {c.publicaciones?.length ? (
                <ul className="assign-list">
                  {c.publicaciones.map((publicacion) => (
                    <li key={publicacion.id} className="assign-list__item">
                      <div>
                        <div className="request-list__title">
                          {(publicacion.redSocial === 'facebook' ? 'Facebook' : 'Instagram')}
                        </div>
                        <Enlace href={publicacion.enlacePublicacion} />
                        {publicacion.fechaPublicacion && (
                          <div className="text-muted">
                            Publicada el {fecha(publicacion.fechaPublicacion)}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <span className="text-muted">Sin publicaciones registradas.</span>}
            </Dato>
            <Dato etiqueta="Notas">{c.notas}</Dato>
            <Dato etiqueta="Registró">{`${c.registradoPor} · ${fechaHora(c.registradoEn)}`}</Dato>
          </dl>
        </section>
      )}
    </>
  );
}
