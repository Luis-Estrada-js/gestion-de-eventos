import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const MINUTOS = 15;

function responder429(mensaje) {
  return (req, res) => res.status(429).json({ mensaje });
}

// Login, capa 1: intentos fallidos por IP (frena a un atacante que prueba muchas cuentas).
const limiteLoginPorIp = rateLimit({
  windowMs: MINUTOS * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true, // solo cuentan las respuestas 4xx (intentos fallidos)
  handler: responder429(`Demasiados intentos. Intenta de nuevo en ${MINUTOS} minutos.`),
});

// Login, capa 2: intentos fallidos por IP + correo (frena la fuerza bruta contra una cuenta).
// Se combina con la IP para que un tercero no pueda bloquear la cuenta de otra persona.
const limiteLoginPorCuenta = rateLimit({
  windowMs: MINUTOS * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const correo = String(req.body?.correo ?? '').trim().toLowerCase();
    return `${ipKeyGenerator(req.ip)}|${correo}`;
  },
  handler: responder429(`Demasiados intentos. Intenta de nuevo en ${MINUTOS} minutos.`),
});

export const limiteLogin = [limiteLoginPorIp, limiteLoginPorCuenta];

// Registro: cuenta todas las peticiones (evita crear cuentas en masa desde una IP).
export const limiteRegistro = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: responder429('Demasiados registros desde esta red. Intenta de nuevo en una hora.'),
});