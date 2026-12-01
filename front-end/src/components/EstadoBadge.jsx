import { ESTADOS } from './coberturaCatalogos';

export default function EstadoBadge({ estado }) {
  const info = ESTADOS[estado] ?? { texto: estado, clase: '' };
  return <span className={`badge ${info.clase}`}>{info.texto}</span>;
}
