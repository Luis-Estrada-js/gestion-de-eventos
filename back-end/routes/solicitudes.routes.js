import { Router } from 'express';
import { requiereRol, requiereSesion } from '../middlewares/auth.js';
import { crearSolicitud, listarSolicitudes, obtenerSolicitud } from '../controllers/solicitudes.controller.js';

const router = Router();

router.use(requiereSesion, requiereRol('usuario'));
router.post('/', crearSolicitud);
router.get('/', listarSolicitudes);
router.get('/:id', obtenerSolicitud);

export default router;