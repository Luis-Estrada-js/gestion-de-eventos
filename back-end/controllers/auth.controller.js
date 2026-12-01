import {
  hashearContrasena,
  verificarContrasena,
  necesitaActualizarse,
  versionActual,
} from '../utils/contrasena.js';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEL_RE = /^[0-9+()\s-]{7,20}$/;
// Hash de relleno: se compara aunque el correo no exista, para que la respuesta tarde igual.
const HASH_FALSO = bcrypt.hashSync('relleno-sin-uso', 10);

const texto = (valor) => String(valor ?? '').trim();

const datosPublicos = (u) => ({
  id: u.id,
  nombre: u.nombre,
  apellidos: u.apellidos,
  correo: u.correo,
  rol: u.rol,
});

export async function login(req, res) {
  try {
    const correo = texto(req.body.correo).toLowerCase();
    const contrasena = String(req.body.contrasena ?? '');

    if (!correo || !contrasena) {
      return res.status(400).json({ mensaje: 'Ingresa tu correo y tu contraseña.' });
    }

    const [filas] = await pool.execute(
      `SELECT ID AS id, NOMBRE AS nombre, APELLIDOS AS apellidos, CORREO AS correo,
              CONTRASENA_HASH AS hash, VERSION_PEPPER AS version, ROL AS rol, ACTIVO AS activo
       FROM usuarios WHERE CORREO = ? LIMIT 1`,
      [correo]
    );
    const usuario = filas[0];

    // Siempre se compara, exista o no el usuario, para que la respuesta tarde igual.
    const coincide = await verificarContrasena(
      contrasena,
      usuario ? usuario.hash : HASH_FALSO,
      usuario ? usuario.version : versionActual()
    );
    if (!usuario || !coincide) {
      return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos.' });
    }
    if (!usuario.activo) {
      return res.status(403).json({ mensaje: 'Tu cuenta está desactivada. Contacta a un administrador.' });
    }

    // Rotación de pimienta: si el hash usa una versión anterior, se recalcula con la actual.
    // Un fallo aquí nunca debe impedir el inicio de sesión.
    if (necesitaActualizarse(usuario.version)) {
      try {
        const nuevo = await hashearContrasena(contrasena);
        await pool.execute(
          'UPDATE usuarios SET CONTRASENA_HASH = ?, VERSION_PEPPER = ? WHERE ID = ?',
          [nuevo.hash, nuevo.version, usuario.id]
        );
      } catch (err) {
        console.error('No se pudo actualizar el hash de la contraseña:', err);
      }
    }

    await pool.execute('UPDATE usuarios SET ULTIMO_ACCESO = NOW() WHERE ID = ?', [usuario.id]);

    // Se regenera la sesión al iniciar para evitar fijación de sesión.
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ mensaje: 'No se pudo iniciar la sesión.' });
      req.session.usuario = datosPublicos(usuario);
      req.session.save((err2) => {
        if (err2) return res.status(500).json({ mensaje: 'No se pudo iniciar la sesión.' });
        res.json({ usuario: req.session.usuario });
      });
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ mensaje: 'Error del servidor. Intenta de nuevo.' });
  }
}

export async function registro(req, res) {
  try {
    const nombre = texto(req.body.nombre);
    const apellidos = texto(req.body.apellidos);
    const correo = texto(req.body.correo).toLowerCase();
    const telefono = texto(req.body.telefono);
    const contrasena = String(req.body.contrasena ?? '');

    if (!nombre || !apellidos || !correo || !contrasena) {
      return res.status(400).json({ mensaje: 'Completa nombre, apellidos, correo y contraseña.' });
    }
    if (nombre.length > 100 || apellidos.length > 100) {
      return res.status(400).json({ mensaje: 'El nombre y los apellidos admiten hasta 100 caracteres.' });
    }
    if (!EMAIL_RE.test(correo) || correo.length > 255) {
      return res.status(400).json({ mensaje: 'Ingresa un correo válido.' });
    }
    if (telefono && !TEL_RE.test(telefono)) {
      return res.status(400).json({ mensaje: 'Ingresa un teléfono válido (7 a 20 dígitos).' });
    }
    if (contrasena.length < 8 || contrasena.length > 72) {
      return res.status(400).json({ mensaje: 'La contraseña debe tener entre 8 y 72 caracteres.' });
    }

    const { hash, version } = await hashearContrasena(contrasena);

    // El rol NUNCA viene del formulario: todo registro público es "usuario".
    await pool.execute(
      `INSERT INTO usuarios (NOMBRE, APELLIDOS, CORREO, CONTRASENA_HASH, VERSION_PEPPER, ROL, TELEFONO)
       VALUES (?, ?, ?, ?, ?, 'usuario', ?)`,
      [nombre, apellidos, correo, hash, version, telefono || null]
    );

    res.status(201).json({ mensaje: 'Cuenta creada. Ya puedes iniciar sesión.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ mensaje: 'Ya existe una cuenta con ese correo.' });
    }
    console.error('Error en registro:', error);
    res.status(500).json({ mensaje: 'Error del servidor. Intenta de nuevo.' });
  }
}

export function logout(req, res) {
  req.session.destroy((err) => {
    res.clearCookie('sid');
    if (err) return res.status(500).json({ mensaje: 'No se pudo cerrar la sesión.' });
    res.json({ mensaje: 'Sesión cerrada.' });
  });
}

export function sesion(req, res) {
  if (!req.session?.usuario) {
    return res.status(401).json({ mensaje: 'No hay sesión activa.' });
  }
  res.json({ usuario: req.session.usuario });
}
