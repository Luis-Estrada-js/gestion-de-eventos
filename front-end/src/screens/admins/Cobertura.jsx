import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../components/AuthContext';
import EstadoBadge from '../../components/EstadoBadge';
import DetalleSolicitud from '../../components/DetalleSolicitud';
import { coberturaApi } from '../../components/coberturaApi';
import { COLUMNAS, COLUMNA_RECHAZADAS, TIPOS, fecha } from '../../components/coberturaCatalogos';

// Módulo 2 · Cobertura (solo administradores).
// La ruta ya está protegida en App.jsx con <RutaProtegida roles={['administrador']}>.
export default function Cobertura() {
  const { cerrarSesion } = useAuth();
  const navigate = useNavigate();

  const [tipo, setTipo] = useState('');
  const [verRechazadas, setVerRechazadas] = useState(false);
  const [seleccionada, setSeleccionada] = useState(null);
  const [version, setVersion] = useState(0);

  // Sesión vencida o sin permiso: volver al login.
  // Se guarda en una ref para que la función sea estable y no relance las cargas.
  const salirRef = useRef(null);
  useEffect(() => {
    salirRef.current = async () => {
      await cerrarSesion();
      navigate('/login', { replace: true });
    };
  }, [cerrarSesion, navigate]);
  const onErrorSesion = useCallback(() => salirRef.current?.(), []);

  // Resultado de la última carga. "clave" identifica qué filtro/versión se cargó:
  // mientras no coincida con la actual, el tablero está cargando.
  const clave = `${tipo}|${version}`;
  const [resultado, setResultado] = useState({ clave: null, solicitudes: [], error: '' });
  const cargando = resultado.clave !== clave;
  const { solicitudes, error } = resultado;

  useEffect(() => {
    let activo = true;
    const claveCarga = `${tipo}|${version}`;
    coberturaApi
      .listar({ tipo })
      .then((datos) => {
        if (activo) setResultado({ clave: claveCarga, solicitudes: datos.solicitudes, error: '' });
      })
      .catch((err) => {
        if (!activo) return;
        if (err.status === 401 || err.status === 403) onErrorSesion();
        else setResultado((r) => ({ clave: claveCarga, solicitudes: r.solicitudes, error: err.message }));
      });
    return () => {
      activo = false;
    };
  }, [tipo, version, onErrorSesion]);

  const columnas = useMemo(() => {
    const lista = verRechazadas ? [...COLUMNAS, COLUMNA_RECHAZADAS] : COLUMNAS;
    return lista.map((col) => ({
      ...col,
      solicitudes: solicitudes.filter((s) => col.estados.includes(s.estado)),
    }));
  }, [solicitudes, verRechazadas]);

  const cerrarDetalle = useCallback(() => setSeleccionada(null), []);
  const alCambiar = useCallback(() => setVersion((v) => v + 1), []);

  return (
    <Layout>
      <header className="row row--between page-header">
        <div>
          <h1>Cobertura</h1>
          <p className="text-muted">
            Revisa las solicitudes, asigna al personal de prensa y registra la cobertura.
          </p>
        </div>
        <div className="row filters">
          <label className="field">
            <span className="field__label">Tipo de solicitud</span>
            <select className="field__input" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Todas</option>
              {Object.entries(TIPOS).map(([valor, texto]) => (
                <option key={valor} value={valor}>{texto}</option>
              ))}
            </select>
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={verRechazadas}
              onChange={(e) => setVerRechazadas(e.target.checked)}
            />
            Mostrar rechazadas
          </label>
        </div>
      </header>

      {error && <div className="notice notice--error" role="alert">{error}</div>}

      <section className="board" aria-busy={cargando} aria-label="Tablero de cobertura">
        {columnas.map((col) => (
          <div key={col.id} className="board__column">
            <div className="board__header">
              <span className={`badge ${col.clase}`}>{col.titulo}</span>
              <span className="text-muted" aria-label={`${col.solicitudes.length} solicitudes`}>
                {col.solicitudes.length}
              </span>
            </div>

            {cargando && solicitudes.length === 0 ? (
              <div className="board__empty">Cargando…</div>
            ) : col.solicitudes.length === 0 ? (
              <div className="board__empty">Sin solicitudes</div>
            ) : (
              col.solicitudes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`card card--compact board__card board__card--button${
                    seleccionada === s.id ? ' board__card--active' : ''
                  }`}
                  onClick={() => setSeleccionada(s.id)}
                >
                  <span className="board__card-title">{s.titulo}</span>
                  <span className="text-muted">
                    {TIPOS[s.tipo]} · {fecha(s.fechaInicio)}, {s.horaInicio}
                  </span>
                  <span className="text-muted">{s.solicita}</span>
                  {s.textoPublicacion && (
                    <span className="board__card-text">{s.textoPublicacion}</span>
                  )}
                  <span className="row row--between">
                    <EstadoBadge estado={s.estado} />
                    {s.totalAsignados > 0 && (
                      <span className="text-muted">
                        {s.totalAsignados} {s.totalAsignados === 1 ? 'asignado' : 'asignados'}
                      </span>
                    )}
                  </span>
                </button>
              ))
            )}
          </div>
        ))}
      </section>

      {seleccionada && (
        <DetalleSolicitud
          key={seleccionada}
          id={seleccionada}
          onCerrar={cerrarDetalle}
          onCambio={alCambiar}
          onErrorSesion={onErrorSesion}
        />
      )}
    </Layout>
  );
}
