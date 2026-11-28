import { Navigate } from 'react-router-dom';
import { useAuth, RUTA_INICIO } from './AuthContext';

// Uso: <RutaProtegida roles={['administrador']}> ...módulo... </RutaProtegida>
export default function RutaProtegida({ roles, children }) {
  const { usuario, cargando } = useAuth();

  if (cargando) return <p className="text-muted">Cargando…</p>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(usuario.rol)) {
    // Rol equivocado: se le devuelve a su propio módulo.
    return <Navigate to={RUTA_INICIO[usuario.rol] ?? '/login'} replace />;
  }
  return children;
}
