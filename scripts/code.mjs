import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

export const ROOT = new URL('../', import.meta.url);

/** everything that ends up in the app on the tablet; tests and fixtures do not */
function files(dir) {
  return readdirSync(new URL(dir, ROOT), { withFileTypes: true }).flatMap((e) => {
    const path = dir + e.name;
    if (e.isDirectory()) return path === 'src/store/backups' ? [] : files(`${path}/`);
    return /\.test\./.test(e.name) ? [] : [path];
  });
}

export function codeHash() {
  const hash = createHash('sha256');
  for (const path of [...files('src/'), ...files('public/'), 'index.html', 'vite.config.ts'].sort()) {
    const raw = readFileSync(new URL(path, ROOT));
    // Windows and the build server write other line endings
    hash.update(path).update(/\.(png|ico|woff2?)$/.test(path) ? raw : raw.toString('utf8').replace(/\r\n/g, '\n'));
  }
  hash.update(JSON.stringify(JSON.parse(readFileSync(new URL('package.json', ROOT), 'utf8')).dependencies));
  return hash.digest('hex').slice(0, 16);
}

/** is version a higher than b */
export function newer(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}
