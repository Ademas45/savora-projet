#!/usr/bin/env node
// Génère le guide PDF gratuit (distinct des e-books payants) sans dépendance externe.
// Sortie : supabase/seed-assets/ebooks/guide-bases-patisserie.pdf
import fs from 'node:fs';
import path from 'node:path';

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 56;
const MAX_Y = 770;
const MIN_Y = 64;
const LINE = 15;

const sections = [
  {
    title: '1. Le matériel essentiel',
    lines: [
      'Une balance électronique au gramme : la pâtisserie est une science de précision.',
      'Un thermomètre de cuisson ou sonde : beurre, sirop et chocolat se travaillent à température.',
      'Un fouet, une maryse souple, une spatule coudée et une poche à douille.',
      'Un rouleau, un tapis silicone, du papier cuisson et un cercle à tarte.',
      'Un four dont vous connaissez réellement la température : testez-le avec un thermomètre.',
    ],
  },
  {
    title: '2. Les ingrédients et leur rôle',
    lines: [
      'Farine T45 : pâtisserie fine, pâtes levées et génoises. Farine T55 : pâtes sablées et brioches.',
      'Beurre à 82 % de matière grasse : il apporte le goût, la texture et le feuilletage.',
      'Sucre semoule : structure et conservation. Sucre glace : finitions et pâtes tendres.',
      'Oeufs : liant, aération et dorure. Pesez-les : un oeuf moyen pèse environ 50 g.',
      'Levure chimique : gâteaux et biscuits. Levure boulangère : pâtes levées et pâtes à pain.',
      'Sel fin : il renforce les arômes. Une pincée suffit, mais elle est indispensable.',
      'Crème entière liquide à 30 % minimum : elle monte et apporte du moelleux.',
    ],
  },
  {
    title: '3. Les températures qui changent tout',
    lines: [
      'Beurre de tourage : 15 à 18 °C. Trop froid, il casse ; trop chaud, il fuit.',
      'Détrempe : 18 à 20 °C avant le premier tour. Laissez-la reposer au froid entre chaque tour.',
      'Crème pâtissière : cuisez jusqu’à 85 °C pour que l’amidon épaississe correctement.',
      'Chocolat noir : tempérez autour de 31 à 32 °C pour une finition brillante.',
      'Four ventilé : retirez 15 à 20 °C par rapport à une recette en chaleur statique.',
      'Refroidissement : jamais de crème encore tiède au réfrigérateur sans protection.',
    ],
  },
  {
    title: '4. Les huit erreurs les plus fréquentes',
    lines: [
      '1. Peser à l’oeil : les écarts de farine ou de beurre cassent la texture.',
      '2. Travailler une pâte trop chaude : le beurre fond et le feuilletage disparaît.',
      '3. Pétrir une pâte sablée : elle devient élastique au lieu de rester friable.',
      '4. Ouvrir le four trop tôt : un gâteau retombe et ne reprend jamais son volume.',
      '5. Incorporer les blancs trop vite : la mousse perd son air.',
      '6. Cuire une tarte sur une plaque froide : le fond reste humide.',
      '7. Négliger le repos : les pâtes se rétractent et se déforment à la cuisson.',
      '8. Goûter uniquement à la fin : corrigez le sucre et le sel en cours de préparation.',
    ],
  },
  {
    title: '5. Deux bases à maîtriser',
    lines: [
      'Pâte sablée : 250 g de farine, 125 g de beurre froid, 80 g de sucre glace, 1 oeuf, 1 pincée de sel.',
      'Sabler le beurre et la farine, ajouter le sucre et le sel, puis l’oeuf sans pétrir.',
      'Fraiser la pâte, former un disque, filmer et réserver 30 minutes au froid.',
      'Crème pâtissière : 500 ml de lait, 4 jaunes, 80 g de sucre, 40 g de maïzena, 1 gousse de vanille.',
      'Blanchir jaunes et sucre, ajouter la maïzena, verser le lait chaud puis cuire en fouettant.',
      'Filmer au contact et réserver au froid. Utilisez-la dans les 48 heures.',
    ],
  },
  {
    title: '6. Mémo et conversions',
    lines: [
      '1 cuillère à soupe rase de farine : environ 10 g. De sucre : environ 12 g.',
      '1 cuillère à café rase de levure chimique : environ 3 g. De sel : environ 5 g.',
      '1 verre à moutarde : environ 200 ml. 1 bol : environ 350 ml.',
      'Thermostat 5 : 150 °C. Thermostat 6 : 180 °C. Thermostat 7 : 210 °C.',
      'Conservation : les pâtes crues se congèlent 1 mois. Les crèmes se gardent 48 heures au froid.',
      'Le réflexe utile : notez la température, le temps et la marque de vos ingrédients.',
    ],
  },
];

function wrap(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

const blocks = [];
for (const section of sections) {
  blocks.push({ text: section.title, size: 15, bold: true, gap: 20 });
  for (const line of section.lines) {
    for (const wrapped of wrap(line, 88)) blocks.push({ text: wrapped, size: 11, bold: false, gap: 6 });
  }
}

const cover = [
  { text: 'SAVORA', size: 13, bold: true, gap: 18 },
  { text: 'Les bases de la pâtisserie', size: 28, bold: true, gap: 22 },
  { text: 'Le guide offert pour bien démarrer', size: 15, bold: false, gap: 30 },
  { text: 'Matériel, ingrédients, températures et erreurs à éviter.', size: 11, bold: false, gap: 8 },
  { text: 'Deux recettes de base et un mémo de conversions.', size: 11, bold: false, gap: 36 },
  { text: 'SAVORA · Cotonou, Bénin', size: 10, bold: false, gap: 6 },
  { text: 'Guide gratuit — reproduction et partage autorisés.', size: 9, bold: false, gap: 0 },
];

function paginate(items, startY) {
  const pages = [];
  let current = [];
  let y = startY;
  for (const item of items) {
    const height = item.size + item.gap;
    if (y - height < MIN_Y) {
      pages.push(current);
      current = [];
      y = MAX_Y;
    }
    current.push({ ...item, y });
    y -= height;
  }
  if (current.length) pages.push(current);
  return pages;
}

const coverPage = paginate(cover, 600);
const contentPages = paginate(blocks, MAX_Y);
const pageList = [coverPage[0], ...contentPages];

// PDF: une police standard Helvetica/WinAnsi suffit pour le français.
const escapePdf = value => value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

// Ramène les caractères typographiques vers WinAnsi (les polices standard
// n'embarquent pas les points de code Unicode supérieurs à 255).
const toWinAnsi = value => {
  const normalized = value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u0153/g, 'oe')
    .replace(/\u0152/g, 'OE');
  return Array.from(normalized)
    .map(char => (char.codePointAt(0) > 255 ? '?' : char))
    .join('');
};

const objects = [];
objects.push('<< /Type /Catalog /Pages 2 0 R >>');
const pageObjectIds = pageList.map((_, index) => 3 + index * 2);
objects.push(`<< /Type /Pages /Count ${pageList.length} /Kids [${pageObjectIds.map(id => `${id} 0 R`).join(' ')}] >>`);

for (const page of pageList) {
  const pageId = 3 + pageList.indexOf(page) * 2;
  const contentId = pageId + 1;
  objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${2 + pageList.length * 2 + 1} 0 R /F2 ${2 + pageList.length * 2 + 2} 0 R >> >> /Contents ${contentId} 0 R >>`);
  const stream = page.map(item => {
    const font = item.bold ? '/F2' : '/F1';
    return `BT ${font} ${item.size} Tf ${MARGIN} ${item.y} Td (${escapePdf(toWinAnsi(item.text))}) Tj ET`;
  }).join('\n');
  objects.push(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
}

objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

let pdf = '%PDF-1.4\n';
const offsets = [0];
objects.forEach((object, index) => {
  offsets.push(Buffer.byteLength(pdf, 'latin1'));
  pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
});
const xrefStart = Buffer.byteLength(pdf, 'latin1');
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (let index = 1; index <= objects.length; index += 1) {
  pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
}
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

const output = path.join(process.cwd(), 'supabase', 'seed-assets', 'ebooks', 'guide-bases-patisserie.pdf');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, Buffer.from(pdf, 'latin1'));
console.log(`Guide gratuit généré : ${output} (${pageList.length} pages, ${Buffer.byteLength(pdf, 'latin1')} octets).`);
