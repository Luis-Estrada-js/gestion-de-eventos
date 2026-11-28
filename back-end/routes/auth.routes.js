import { Router } from 'express';
import { login, registro, logout, sesion } from '../controllers/auth.controller.js';
import { limiteLogin, limiteRegistro } from '../middlewares/limiteIntentos.js';

const router = Router();

router.post('/login', limiteLogin, login);
router.post('/registro', limiteRegistro, registro);
router.post('/logout', logout);
router.get('/sesion', sesion);

export default router;
