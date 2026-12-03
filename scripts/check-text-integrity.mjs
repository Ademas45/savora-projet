#!/usr/bin/env node
// Détecte les fichiers texte corrompus par un double encodage UTF-8 (mojibake)
// ou par des octets invalides. Sortie non nulle si un fichier est suspect.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const EXTENSIONS = new Set([
  '.css', '.html', '.js', '.json', '.jsx', '.md', '.mjs', '.sql', '.svg',
  '.toml', '.ts', '.tsx', '.txt', '.webmanifest', '.yml', '.yaml',
]);

// Séquences typiques d'un UTF-8 relu en Windows-1252, plus le caractère de
// remplacement qui signale des octets invalides. Aucun caractère fantôme
// (espace insécable, etc.) dans ces commentaires : le script se lint lui-même.
const MOJIBAKE = [
  /\u00c3[\u0080-\u00bf]/g, // double encodage UTF-8 vers Windows-1252
  /\u00c2[\u0080-\u00bf]/g, // idem, caractères de contrôle Windows-1252
  /\u00e2\u20ac[\u0090-\u2122]/g, // ponctuation typographique mal encodée
  /\ufffd/g, // octet invalide
];

function trackedFiles() {
  try {
    const out = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' });
    return out.split('\0').filter(Boolean);
  } catch {
    return [];
  }
}

const files = trackedFiles().filter(file => EXTENSIONS.has(file.slice(file.lastIndexOf('.'))));
const problems = [];

for (const file of files) {
  if (!fs.existsSync(file)) continue;
  const raw = fs.readFileSync(file);
  const text = raw.toString('utf8');
  const matches = MOJIBAKE.flatMap(pattern => text.match(pattern) ?? []);
  if (matches.length) {
    const samples = [...new Set(matches)].slice(0, 5).join(' ');
    problems.push(`${file}: ${matches.length} séquence(s) suspecte(s) — ${samples}`);
  }
}

if (problems.length) {
  console.error('Encodage texte invalide détecté :');
  for (const problem of problems) console.error(`- ${problem}`);
  console.error('\nCorrigez les fichiers en UTF-8 (sans double encodage) avant de livrer.');
  process.exit(1);
}

console.log(`Encodage vérifié : ${files.length} fichier(s) texte, aucun mojibake.`);
