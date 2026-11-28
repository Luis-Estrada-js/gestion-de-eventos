import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const RONDAS = 10;
const LONGITUD_MINIMA = 32;

/** Versión de pimienta que se usa para los hashes nuevos (PEPPER_ACTUAL). */
export function versionActual() {
  const version = Number(process.env.PEPPER_ACTUAL);
  if (!Number.isInteger(version) || version < 1 || version > 255) {
    throw new Error('PEPPER_ACTUAL debe ser un entero entre 1 y 255.');
  }
  return version;
}

/** Devuelve la pimienta de una versión (PEPPER_<n>) o lanza error si falta o es corta. */
function obtenerPimienta(version) {
  const pimienta = process.env[`PEPPER_${version}`];
  if (!pimienta || pimienta.length < LONGITUD_MINIMA) {
    throw new Error(
      `PEPPER_${version} no está definida o es demasiado corta (mín. ${LONGITUD_MINIMA} caracteres).`
    );
  }
  return pimienta;
}

function aplicarPimienta(contrasena, version) {
  return crypto
    .createHmac('sha256', obtenerPimienta(version))
    .update(contrasena)
    .digest('base64');
}

/** Llamar al arrancar el servidor: falla de inmediato si la configuración es incorrecta. */
export function validarPimientas() {
  obtenerPimienta(versionActual());
}

/**
 * Genera el hash de una contraseña.
 * Devuelve { hash, version }: ambos deben guardarse (CONTRASENA_HASH y VERSION_PEPPER).
 */
export async function hashearContrasena(contrasena, version = versionActual()) {
  const hash = await bcrypt.hash(aplicarPimienta(contrasena, version), RONDAS);
  return { hash, version };
}

/** Verifica una contraseña con la pimienta de la versión con la que se guardó su hash. */
export function verificarContrasena(contrasena, hash, version) {
  return bcrypt.compare(aplicarPimienta(contrasena, version), hash);
}

/** true si el hash se calculó con una pimienta que ya no es la actual. */
export function necesitaActualizarse(version) {
  return version !== versionActual();
}