// Etiquetas y estilos compartidos por las pantallas del Módulo 2.

// El estado siempre se muestra con texto además de color (manual de diseño).
export const ESTADOS = {
  enviada: { texto: 'Enviada', clase: 'badge--pending' },
  en_revision: { texto: 'En revisión', clase: 'badge--pending' },
  aprobada: { texto: 'Aprobada', clase: 'badge--assigned' },
  asignada: { texto: 'Asignada', clase: 'badge--assigned' },
  cubierta: { texto: 'Cubierta', clase: 'badge--done' },
  rechazada: { texto: 'Rechazada', clase: 'badge--rejected' },
};

// Columnas del tablero
export const COLUMNAS = [
  { id: 'revision', titulo: 'Por revisar', clase: 'badge--pending', estados: ['enviada', 'en_revision'] },
  { id: 'aprobadas', titulo: 'Aprobadas', clase: 'badge--assigned', estados: ['aprobada'] },
  { id: 'asignadas', titulo: 'Asignadas', clase: 'badge--assigned', estados: ['asignada'] },
  { id: 'cubiertas', titulo: 'Cubiertas', clase: 'badge--done', estados: ['cubierta'] },
];

export const COLUMNA_RECHAZADAS = {
  id: 'rechazadas',
  titulo: 'Rechazadas',
  clase: 'badge--rejected',
  estados: ['rechazada'],
};

export const TIPOS = {
  cobertura: 'Cobertura',
  difusion: 'Difusión',
};

export const FUNCIONES = {
  fotografia: 'Fotografía',
  video: 'Video',
  redaccion: 'Redacción',
  redes_sociales: 'Redes sociales',
};

export const DIRIGIDO_A = {
  alumnos: 'Alumnos',
  docentes: 'Docentes',
  administrativos: 'Administrativos',
  publico_general: 'Público general',
};

export const MEDIOS = {
  facebook: 'Facebook',
  twitter: 'Twitter',
  instagram: 'Instagram',
  radio: 'Radio',
  prensa: 'Prensa',
  portal_web: 'Portal Web UPQROO',
};

const formatoFecha = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

// "2026-12-10" -> "10 dic 2026" (sin desfase de zona horaria)
export function fecha(valor) {
  if (!valor) return '';
  const [a, m, d] = valor.slice(0, 10).split('-').map(Number);
  return formatoFecha.format(new Date(a, m - 1, d));
}

// "2026-12-10 14:05" -> "10 dic 2026, 14:05"
export function fechaHora(valor) {
  if (!valor) return '';
  return `${fecha(valor)}, ${valor.slice(11, 16)}`;
}
