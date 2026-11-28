import { Navigate } from 'react-router-dom';
import { useAuth, RUTA_INICIO } from './AuthContext';

// Para /login y /registro: si ya hay sesión, manda al usuario a su módulo.
export default function RutaPublica({ children }) {
  const { usuario, cargando } = useAuth();

  if (cargando) return <p className="text-muted">Cargando…</p>;
  if (usuario) return <Navigate to={RUTA_INICIO[usuario.rol] ?? '/'} replace />;
  return children;
}
