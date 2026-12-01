import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../components/AuthContext';

const VACIO = {
  nombre: '', apellidos: '', correo: '', telefono: '', contrasena: '', confirmar: '',
};

export default function Registro() {
  const { registrar } = useAuth();
  const navigate = useNavigate();

  const [campos, setCampos] = useState(VACIO);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cambiar = (e) => setCampos({ ...campos, [e.target.name]: e.target.value });

  async function enviar(evento) {
    evento.preventDefault();
    setError('');

    if (campos.contrasena.length < 8) {
      return setError('La contraseña debe tener al menos 8 caracteres.');
    }
    if (campos.contrasena !== campos.confirmar) {
      return setError('Las contraseñas no coinciden.');
    }

    setEnviando(true);
    try {
      const { confirmar, ...datos } = campos;
      const respuesta = await registrar(datos);
      navigate('/login', { replace: true, state: { mensaje: respuesta.mensaje } });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AuthLayout>
      <form className="card login__card" onSubmit={enviar} noValidate>
        <h2>Crear cuenta</h2>

        {error && <p className="notice notice--error" role="alert">{error}</p>}

        <div className="field">
          <label className="field__label" htmlFor="nombre">Nombre</label>
          <input id="nombre" name="nombre" className="field__input" autoComplete="given-name"
            value={campos.nombre} onChange={cambiar} maxLength={100} required />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="apellidos">Apellidos</label>
          <input id="apellidos" name="apellidos" className="field__input" autoComplete="family-name"
            value={campos.apellidos} onChange={cambiar} maxLength={100} required />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="correo">Correo</label>
          <input id="correo" name="correo" type="email" className="field__input" autoComplete="email"
            value={campos.correo} onChange={cambiar} required />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="telefono">Teléfono (opcional)</label>
          <input id="telefono" name="telefono" type="tel" className="field__input" autoComplete="tel"
            value={campos.telefono} onChange={cambiar} maxLength={20} />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="contrasena">Contraseña</label>
          <input id="contrasena" name="contrasena" type="password" className="field__input"
            autoComplete="new-password" value={campos.contrasena} onChange={cambiar} required />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="confirmar">Confirmar contraseña</label>
          <input id="confirmar" name="confirmar" type="password" className="field__input"
            autoComplete="new-password" value={campos.confirmar} onChange={cambiar} required />
        </div>

        <button className="btn" type="submit" disabled={enviando}>
          {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>

        <p className="text-muted text-center">
          ¿Ya tienes cuenta? <Link to="/login">Iniciar sesión</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
