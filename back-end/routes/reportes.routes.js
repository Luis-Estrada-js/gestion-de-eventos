import { Router } from 'express';
import { generarReporte, obtenerCatalogos, obtenerDetalleEvento } from '../controllers/reportes.controller.js';
import { requiereSesion, requiereRol } from '../middlewares/auth.js';

const router = Router();
router.use(requiereSesion, requiereRol('administrador'));

router.get('/catalogos', obtenerCatalogos);
router.post('/generar', generarReporte);
router.get('/eventos/:id', obtenerDetalleEvento);

export default router;
