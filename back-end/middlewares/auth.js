// Úsalos en las rutas de los demás módulos:
//   router.use(requiereSesion, requiereRol('administrador'));

export function requiereSesion(req, res, next) {
  if (!req.session?.usuario) {
    return res.status(401).json({ mensaje: 'Inicia sesión para continuar.' });
  }
  next();
}

export const requiereRol = (...roles) => (req, res, next) => {
  const usuario = req.session?.usuario;
  if (!usuario) {
    return res.status(401).json({ mensaje: 'Inicia sesión para continuar.' });
  }
  if (!roles.includes(usuario.rol)) {
    return res.status(403).json({ mensaje: 'No tienes permiso para acceder a este módulo.' });
  }
  next();
};
