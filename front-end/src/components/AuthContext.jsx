import { createContext, useContext, useEffect, useState } from 'react';

const API = 'http://localhost:3000';

// Destino de cada rol después de iniciar sesión.
export const RUTA_INICIO = {
  usuario: '/solicitudes',
  administrador: '/cobertura',
};

async function peticion(ruta, opciones = {}) {
  let res;
  try {
    res = await fetch(`${API}${ruta}`, {
      credentials: 'include', // envía la cookie de sesión
      headers: { 'Content-Type': 'application/json' },
      ...opciones,
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor.');
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(datos.mensaje || 'Ocurrió un error. Intenta de nuevo.');
    error.status = res.status;
    throw error;
  }
  return datos;
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  // Al abrir la app, pregunta al servidor si ya hay sesión.
  useEffect(() => {
    peticion('/auth/sesion')
      .then((datos) => setUsuario(datos.usuario))
      .catch(() => setUsuario(null))
      .finally(() => setCargando(false));
  }, []);

  async function iniciarSesion(correo, contrasena) {
    const datos = await peticion('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ correo, contrasena }),
    });
    setUsuario(datos.usuario);
    return datos.usuario;
  }

  async function registrar(campos) {
    return peticion('/auth/registro', {
      method: 'POST',
      body: JSON.stringify(campos),
    });
  }

  async function cerrarSesion() {
    try {
      await peticion('/auth/logout', { method: 'POST' });
    } finally {
      setUsuario(null);
    }
  }

  return (
    <AuthContext.Provider value={{ usuario, cargando, iniciarSesion, registrar, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error('useAuth debe usarse dentro de <AuthProvider>.');
  return contexto;
}
