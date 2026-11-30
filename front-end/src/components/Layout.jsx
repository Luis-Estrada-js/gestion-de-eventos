import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

const ENLACES = {
  usuario: [{ a: '/solicitudes', texto: 'Solicitudes' }],
  administrador: [{ a: '/cobertura', texto: 'Cobertura' }],
};
ENLACES.administrador.push({ a: '/reportes', texto: 'Reportes' });

// Barra lateral + contenido. Los módulos 1 y 2 envuelven su pantalla con esto.
export default function Layout({ children }) {
  const { usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();

  async function salir() {
    await cerrarSesion();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar__brand">Cobertura de eventos</div>
        {(ENLACES[usuario.rol] ?? []).map((enlace) => (
          <NavLink
            key={enlace.a}
            to={enlace.a}
            className={({ isActive }) =>
              `sidebar__link${isActive ? ' sidebar__link--active' : ''}`
            }
          >
            {enlace.texto}
          </NavLink>
        ))}
        <div className="sidebar__footer stack">
          <div>
            <div>{usuario.nombre} {usuario.apellidos}</div>
            <div>{usuario.rol === 'administrador' ? 'Administrador' : 'Usuario'}</div>
          </div>
          <button type="button" className="btn btn--secondary" onClick={salir}>
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="app__main">{children}</main>
    </div>
  );
}
