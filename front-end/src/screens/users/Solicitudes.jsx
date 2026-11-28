import Layout from '../../components/Layout';
import { useAuth } from '../../components/AuthContext';

// PANTALLA TEMPORAL: se reemplaza al construir el Módulo 1.
export default function Solicitudes() {
  const { usuario } = useAuth();
  return (
    <Layout>
      <h1>Módulo 1 · Solicitudes</h1>
      <div className="card">
        <h2>Bienvenido, {usuario.nombre}</h2>
        <p className="text-muted">Aquí irá el módulo de solicitudes de evento.</p>
      </div>
    </Layout>
  );
}
