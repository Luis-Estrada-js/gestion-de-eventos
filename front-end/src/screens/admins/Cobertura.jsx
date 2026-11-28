import Layout from '../../components/Layout';
import { useAuth } from '../../components/AuthContext';

// PANTALLA TEMPORAL: se reemplaza al construir el Módulo 2.
export default function Cobertura() {
  const { usuario } = useAuth();
  return (
    <Layout>
      <h1>Módulo 2 · Cobertura</h1>
      <div className="card">
        <h2>Bienvenido, {usuario.nombre}</h2>
        <p className="text-muted">Aquí irá el módulo de cobertura de eventos.</p>
      </div>
    </Layout>
  );
}
