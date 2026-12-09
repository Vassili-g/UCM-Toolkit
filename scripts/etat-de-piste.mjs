/**
 * `npm run piste -- P22` : les cases ouvertes du plan d'une piste, rangées comme la page d'inventaire les range. Un agent répond à
 * « où en est P22 ? » depuis cette sortie, jamais de mémoire : le plan est la seule source de l'avancement.
 *
 * Rangs : en cours (marque « (en cours : qui) », avec qui porte le lot), prête (sans marque, ses dépendances faites), mainteneur, attend une piste, attend une case du plan. Une case parente en
 * désaccord avec ses sous-cases est signalée en tête : `tests/plansDeRecherche.test.ts` la refuse.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import 'tsx';

// `UCM_RACINE` désigne un autre dépôt (les tests y posent un plan fabriqué) ; sans elle, le dépôt du script.
const racine = process.env.UCM_RACINE ?? join(dirname(fileURLToPath(import.meta.url)), '..');
const { casesParentesIncoherentes, etatDuPlan, lireLePlan, lotEstPret } = await import('../docs/inventaire/plans.ts');

const id = (process.argv[2] ?? '').toUpperCase();
const pistes = JSON.parse(readFileSync(join(racine, 'docs/notes/Recherches/Evolutions globales/pistes.json'), 'utf8')).pistes;
const piste = pistes.find((p) => p.id === id);
if (!piste) {
  console.error(`Piste inconnue : « ${process.argv[2] ?? ''} ». Exemple : npm run piste -- P22`);
  process.exit(1);
}
if (!piste.plan || piste.archive) {
  console.log(`${piste.id} n'a pas de plan ouvert${piste.archive ? ` (archivée sur ${piste.archive})` : ''}.`);
  process.exit(0);
}

const lots = lireLePlan(readFileSync(join(racine, piste.plan), 'utf8').replace(/\r\n/g, '\n'));
const { faits, total } = etatDuPlan(lots);
const sous = lots.flatMap((lot) => lot.sousLots);
console.log(`${piste.id}, ${piste.titreCourt} : ${faits}/${total} cases, ${sous.filter((s) => s.fait).length}/${sous.length} sous-cases (${piste.plan}).`);

for (const { numero, fait } of casesParentesIncoherentes(lots)) {
  console.log(`Incohérent : la case ${numero} est ${fait ? 'cochée avec une sous-case ouverte' : 'ouverte avec toutes ses sous-cases cochées'}.`);
}

const rang = (lot) => {
  if (lot.lance !== null) return 'En cours';
  if (lotEstPret(lot, lots)) return 'Prêtes';
  if (lot.marque === 'mainteneur') return 'Au mainteneur';
  if (lot.marque !== null) return `Attendent ${lot.marque.attend}`;
  return 'Attendent une case du plan';
};
const rangs = new Map();
for (const lot of lots.filter((l) => !l.fait)) {
  const nom = rang(lot);
  if (!rangs.has(nom)) rangs.set(nom, []);
  const sousOuvertes = lot.sousLots.filter((s) => !s.fait).map((s) => s.numero);
  const porteur = lot.lance ? ` (en cours : ${lot.lance})` : '';
  const attend = lot.marque === null && lot.lance === null && !lotEstPret(lot, lots) ? ` (attend ${lot.dependances.filter((n) => lots.find((l) => l.numero === n)?.fait === false).join(', ')})` : '';
  rangs.get(nom).push(`  ${lot.numero}${porteur}${attend} ${lot.texte}${sousOuvertes.length ? ` [sous-cases ouvertes : ${sousOuvertes.join(', ')}]` : ''}`);
}
for (const nom of ['En cours', 'Prêtes', 'Au mainteneur', ...[...rangs.keys()].filter((n) => n.startsWith('Attendent P')).sort(), 'Attendent une case du plan']) {
  if (!rangs.has(nom)) continue;
  console.log(`\n${nom} :`);
  for (const ligne of rangs.get(nom)) console.log(ligne);
}
