import 'dotenv/config';
import { validarPimientas } from './utils/contrasena.js';
validarPimientas();
import express from 'express';
import cors from 'cors';
import session from 'express-session';
import authRoutes from './routes/auth.routes.js';
import reportesRoutes from './routes/reportes.routes.js';
import coberturaRoutes from './routes/cobertura.routes.js';
import solicitudesRoutes from './routes/solicitudes.routes.js';

if (!process.env.SESSION_SECRET) {
  console.error('Falta SESSION_SECRET en el archivo .env (copia .env.example).');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.FRONT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(session({
  name: 'sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: false, // cambiar a true cuando se use HTTPS
    maxAge: 1000 * 60 * 60 * 8, // 8 horas
  },
}));

app.use('/auth', authRoutes);
app.use('/reportes', reportesRoutes);
app.use('/cobertura', coberturaRoutes); // Módulo 2 (solo administradores)
app.use('/solicitudes', solicitudesRoutes); // Módulo 3 (todos los usuarios)

app.use((req, res) => res.status(404).json({ mensaje: 'Ruta no encontrada.' }));

app.listen(PORT, () => console.log(`Servidor en http://localhost:${PORT}`));
