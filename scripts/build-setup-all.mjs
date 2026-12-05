#!/usr/bin/env node
// Régénère supabase/setup-all.sql à partir des migrations triées et du seed.
// Contrôle l'encodage du résultat avant écriture : aucun fichier corrompu.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const migrationsDir = path.join(root, 'supabase', 'migrations');
const seedFile = path.join(root, 'supabase', 'seed.sql');
const outputFile = path.join(root, 'supabase', 'setup-all.sql');

const MOJIBAKE = [
  /\u00c3[\u0080-\u00bf]/g,
  /\u00c2[\u0080-\u00bf]/g,
  /\u00e2\u20ac[\u0090-\u2122]/g,
  /\ufffd/g,
];

const migrations = fs.readdirSync(migrationsDir)
  .filter(file => file.endsWith('.sql'))
  .sort();

if (!migrations.length) {
  console.error('Aucune migration trouvée dans supabase/migrations.');
  process.exit(1);
}

const parts = [
  '-- Fichier généré par scripts/build-setup-all.mjs — ne pas modifier à la main.',
  '-- Exécute les migrations dans l’ordre puis les données de départ.',
  '',
];

for (const file of migrations) {
  const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8').trimEnd();
  parts.push(`-- ===== supabase/migrations/${file} =====`, sql, '');
}

if (fs.existsSync(seedFile)) {
  const seed = fs.readFileSync(seedFile, 'utf8').trimEnd();
  parts.push('-- ===== supabase/seed.sql =====', seed, '');
}

const output = `${parts.join('\n')}\n`;
const corrupted = MOJIBAKE.flatMap(pattern => output.match(pattern) ?? []);

if (corrupted.length) {
  console.error(`Génération refusée : ${corrupted.length} séquence(s) d'encodage invalide(s).`);
  console.error('Vérifiez que chaque migration et le seed sont en UTF-8 valide.');
  process.exit(1);
}

fs.writeFileSync(outputFile, output, 'utf8');
console.log(`setup-all.sql régénéré : ${migrations.length} migration(s) + seed (${output.length} octets).`);
