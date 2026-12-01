import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { useAuth, RUTA_INICIO } from '../components/AuthContext';

export default function Login() {
  const { iniciarSesion } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const usuario = await iniciarSesion(correo, contrasena);
      navigate(RUTA_INICIO[usuario.rol] ?? '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AuthLayout>
      <form className="card login__card" onSubmit={enviar} noValidate>
        <h2>Iniciar sesión</h2>

        {location.state?.mensaje && (
          <p className="notice notice--ok" role="status">{location.state.mensaje}</p>
        )}
        {error && <p className="notice notice--error" role="alert">{error}</p>}

        <div className="field">
          <label className="field__label" htmlFor="correo">Correo</label>
          <input
            id="correo"
            className="field__input"
            type="email"
            autoComplete="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="contrasena">Contraseña</label>
          <input
            id="contrasena"
            className="field__input"
            type="password"
            autoComplete="current-password"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            required
          />
        </div>

        <button className="btn" type="submit" disabled={enviando}>
          {enviando ? 'Iniciando sesión…' : 'Iniciar sesión'}
        </button>

        <p className="text-muted text-center">
          ¿No tienes cuenta? <Link to="/registro">Crear cuenta</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
