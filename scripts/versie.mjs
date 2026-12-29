// npm run versie -- "wat er veranderde" [--groter] [--breekt=0.1.0,0.2.0]
import { readFileSync, writeFileSync } from 'node:fs';
import { codeHash, ROOT } from './code.mjs';

const args = process.argv.slice(2);
const wat = args.filter((a) => !a.startsWith('--')).join(' ');
if (!wat) {
  console.error('Zeg wat er veranderde: npm run versie -- "wat er veranderde"');
  process.exit(1);
}
const read = (file) => JSON.parse(readFileSync(new URL(file, ROOT), 'utf8'));
const write = (file, data) => writeFileSync(new URL(file, ROOT), JSON.stringify(data, null, 2) + '\n');

const versies = read('versies.json');
const [major, minor, patch] = versies[0].versie.split('.').map(Number);
const versie = args.includes('--groter') ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;

const pkg = read('package.json');
pkg.version = versie;
write('package.json', pkg);
const lock = read('package-lock.json');
lock.version = versie;
lock.packages[''].version = versie;
write('package-lock.json', lock);

const breekt = args.find((a) => a.startsWith('--breekt='));
const now = new Date();
const datum = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
write('versies.json', [{ versie, datum, wat, ...(breekt ? { leestNietMeer: breekt.slice(9).split(',') } : {}), code: codeHash() }, ...versies]);
console.log(`versie ${versie}`);
