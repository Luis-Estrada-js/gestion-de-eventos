import { Navigate, Route, Routes } from 'react-router-dom';
import './App.css';
import { useAuth, RUTA_INICIO } from './components/AuthContext';
import RutaProtegida from './components/RutaProtegida';
import RutaPublica from './components/RutaPublica';
import Login from './screens/Login';
import Registro from './screens/Registro';
import Solicitudes from './screens/users/Solicitudes';
import Cobertura from './screens/admins/Cobertura';
import Reportes from './screens/admins/Reportes';

// "/" manda a cada quien a donde le corresponde.
function Inicio() {
  const { usuario, cargando } = useAuth();
  if (cargando) return <p className="text-muted">Cargando…</p>;
  return <Navigate to={usuario ? RUTA_INICIO[usuario.rol] : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Inicio />} />

      <Route path="/login" element={<RutaPublica><Login /></RutaPublica>} />
      <Route path="/registro" element={<RutaPublica><Registro /></RutaPublica>} />

      <Route
        path="/solicitudes"
        element={<RutaProtegida roles={['usuario']}><Solicitudes /></RutaProtegida>}
      />
      <Route
        path="/cobertura"
        element={<RutaProtegida roles={['administrador']}><Cobertura /></RutaProtegida>}
      />
      <Route
        path="/reportes"
        element={<RutaProtegida roles={['administrador']}><Reportes /></RutaProtegida>}
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
