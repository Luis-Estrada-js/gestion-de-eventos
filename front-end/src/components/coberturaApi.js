// Llamadas al servidor del Módulo 2 · Cobertura.
// Siempre con credentials: 'include' para enviar la cookie de sesión.
const API_URL = 'http://localhost:3000/cobertura';

export class ErrorApi extends Error {
  constructor(mensaje, status) {
    super(mensaje);
    this.status = status;
  }
}

async function pedir(ruta, { metodo = 'GET', datos } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      credentials: 'include',
      headers: datos ? { 'Content-Type': 'application/json' } : undefined,
      body: datos ? JSON.stringify(datos) : undefined,
    });
  } catch {
    throw new ErrorApi('No se pudo conectar con el servidor.', 0);
  }

  const cuerpo = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ErrorApi(cuerpo.mensaje ?? 'Ocurrió un error inesperado.', res.status);
  }
  return cuerpo;
}

export const coberturaApi = {
  listar: ({ tipo } = {}) => {
    const params = new URLSearchParams();
    if (tipo) params.set('tipo', tipo);
    const qs = params.toString();
    return pedir(`/solicitudes${qs ? `?${qs}` : ''}`);
  },
  detalle: (id) => pedir(`/solicitudes/${id}`),
  responsables: () => pedir('/responsables'),

  recibir: (id) => pedir(`/solicitudes/${id}/recibir`, { metodo: 'PATCH' }),
  aprobar: (id) => pedir(`/solicitudes/${id}/aprobar`, { metodo: 'PATCH' }),
  rechazar: (id, motivo) => pedir(`/solicitudes/${id}/rechazar`, { metodo: 'PATCH', datos: { motivo } }),

  asignar: (id, datos) => pedir(`/solicitudes/${id}/asignaciones`, { metodo: 'POST', datos }),
  quitarAsignacion: (id, asignacionId) =>
    pedir(`/solicitudes/${id}/asignaciones/${asignacionId}`, { metodo: 'DELETE' }),

  registrarCobertura: (id, datos) => pedir(`/solicitudes/${id}/cobertura`, { metodo: 'POST', datos }),
};
