import 'dotenv/config';
import { hashearContrasena } from '../utils/contrasena.js';

// Uso: node scripts/generar-hash.js <contraseña> [versionPimienta]
const [contrasena, version] = process.argv.slice(2);

if (!contrasena) {
  console.error('Uso: node scripts/generar-hash.js <contraseña> [versionPimienta]');
  process.exit(1);
}

const resultado = await hashearContrasena(contrasena, version ? Number(version) : undefined);
console.log(`VERSION_PEPPER: ${resultado.version}`);
console.log(`CONTRASENA_HASH: ${resultado.hash}`);