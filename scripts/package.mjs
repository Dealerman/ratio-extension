// Empaqueta dist/ en un ZIP listo para la Chrome Web Store: manifest.json en la raíz,
// sin carpetas internas de Vite (.vite/). Uso: npm run package
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
for (const size of ['16', '32', '48', '128']) {
  const icon = manifest.icons?.[size];
  if (!icon || !existsSync(`dist/${icon}`)) throw new Error(`Falta el ícono de ${size}px en dist/`);
}

mkdirSync('release', { recursive: true });
const zip = `release/ratio-${manifest.version}.zip`;
rmSync(zip, { force: true });
execFileSync('zip', ['-r', '-X', `../${zip}`, '.', '-x', '.vite/*', '*.map', '.DS_Store'], {
  cwd: 'dist',
  stdio: 'inherit',
});
console.log(`\n✓ ${zip} (versión ${manifest.version})`);
