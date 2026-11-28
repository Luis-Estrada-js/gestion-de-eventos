import { Router } from 'express';
import { login, registro, logout, sesion } from '../controllers/auth.controller.js';

const router = Router();

router.post('/login', login);
router.post('/registro', registro);
router.post('/logout', logout);
router.get('/sesion', sesion);

export default router;
