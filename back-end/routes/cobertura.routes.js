import { Router } from 'express';
import { requiereSesion, requiereRol } from '../middlewares/auth.js';
import {
  listarSolicitudes,
  obtenerSolicitud,
  listarResponsables,
  recibirSolicitud,
  aprobarSolicitud,
  rechazarSolicitud,
  agregarAsignacion,
  quitarAsignacion,
  registrarCobertura,
} from '../controllers/cobertura.controller.js';

const router = Router();

// Todo el Módulo 2 es exclusivo del personal de prensa (administradores)
router.use(requiereSesion, requiereRol('administrador'));

// Consulta
router.get('/solicitudes', listarSolicitudes);
router.get('/solicitudes/:id', obtenerSolicitud);
router.get('/responsables', listarResponsables);

// Revisión (sustituye "Recibe" y "Aprueba" del formato en papel)
router.patch('/solicitudes/:id/recibir', recibirSolicitud);
router.patch('/solicitudes/:id/aprobar', aprobarSolicitud);
router.patch('/solicitudes/:id/rechazar', rechazarSolicitud);

// Asignación de personal
router.post('/solicitudes/:id/asignaciones', agregarAsignacion);
router.delete('/solicitudes/:id/asignaciones/:asignacionId', quitarAsignacion);

// Registro de la cobertura realizada
router.post('/solicitudes/:id/cobertura', registrarCobertura);

export default router;
