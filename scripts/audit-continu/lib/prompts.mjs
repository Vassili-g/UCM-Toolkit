// Remplit les gabarits de `prompts/` pour une tâche et nomme son dossier de sortie dans le clone.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { ETAT, CLONE, CODE_FOURNI_MAX, MODELES_DE_DEFAUTS } from './chemins.mjs';
import { constatsDe as constatsDeLaTache } from './choix.mjs';
import { dejaLus, passesUtiles } from './registre.mjs';

const PROMPTS = join(dirname(fileURLToPath(import.meta.url)), '..', 'prompts');
const MODELES = { passage: 'trouveur.md', jugement: 'juge.md', synthese: 'synthese.md' };
const OUVERTS = ['a-juger', 'a-valider', 'confirme', 'confirme-sans-test', 'question'];
const AUCUN = 'Aucun.';

export const nomDeTache = id => id.replaceAll(':', '__');
export const construireSortie = id => `_local/audit-sortie/${nomDeTache(id)}`;

const lireOu = (chemin, defaut) => {
  try { return JSON.parse(readFileSync(chemin, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return defaut; throw e; }
};
const puces = lignes => lignes.length ? lignes.map(l => `- ${l}`).join('\n') : AUCUN;
const lignesDe = (clone, chemin) => {
  try {
    const contenu = readFileSync(join(clone, chemin), 'utf8');
    return contenu === '' ? 0 : contenu.split('\n').length - Number(contenu.endsWith('\n'));
  } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
};
const passesDe = dossier => {
  try { return readFileSync(join(dossier, 'registre.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => JSON.parse(l)); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
};
const empreinteDe = (clone, chemin) => {
  try { return createHash('sha1').update(readFileSync(join(clone, chemin))).digest('hex'); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
};
const constatsDe = dossier => {
  let noms = [];
  try { noms = readdirSync(join(dossier, 'constats')).filter(n => n.endsWith('.json')).sort(); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  return noms.map(n => lireOu(join(dossier, 'constats', n)));
};

const numeroter = (texte, debut = 1) => texte.replace(/\r?\n$/, '').split(/\r?\n/).map((l, i) => `${debut + i}\t${l}`).join('\n');
const lireCode = (clone, f) => { try { return readFileSync(join(clone, f), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
/** Les fichiers entiers qui tiennent dans la borne, dans l'ordre de l'unité. */
function fournirLesFichiers(clone, fichiers) {
  const fournis = [], blocs = [];
  let reste = CODE_FOURNI_MAX;
  for (const f of fichiers) {
    const contenu = lireCode(clone, f);
    if (contenu === null || contenu.length > reste) continue;
    reste -= contenu.length; fournis.push(f);
    blocs.push(`<fichier chemin="${f}">\n${numeroter(contenu)}\n</fichier>`);
  }
  return { fournis, texte: blocs.join('\n') || AUCUN };
}
/** Le code autour de chaque lieu cité, les extraits voisins réunis. */
function fournirLesExtraits(clone, lieux, marge = 80) {
  const parFichier = new Map();
  for (const lieu of lieux) {
    const m = /^(.*?):(\d+)(?:-(\d+))?$/.exec(lieu);
    if (m) parFichier.set(m[1], [...(parFichier.get(m[1]) ?? []), [Math.max(1, m[2] - marge), Number(m[3] ?? m[2]) + marge]]);
  }
  const blocs = [];
  for (const [f, plages] of parFichier) {
    const contenu = lireCode(clone, f);
    if (contenu === null) continue;
    const lignes = contenu.split(/\r?\n/), reunies = [];
    for (const [d, a] of plages.sort((x, y) => x[0] - y[0])) {
      if (reunies.length && d <= reunies.at(-1)[1] + 1) reunies.at(-1)[1] = Math.max(reunies.at(-1)[1], a);
      else reunies.push([d, a]);
    }
    for (const [d, a] of reunies) blocs.push(`<extrait chemin="${f}" lignes="${d}-${Math.min(a, lignes.length)}">\n${numeroter(lignes.slice(d - 1, a).join('\n'), d)}\n</extrait>`);
  }
  return blocs.join('\n') || AUCUN;
}
const resume = c => { const j = c.jugements?.at(-1) ?? {}; return { id: c.id, unite: c.unite, categorie: c.categorie, statut: c.statut, lieu: c.lieu, gravite: j.gravite, effet: j.effet ?? c.effet, raison: j.raison?.slice(0, 500), question: c.question }; };

const PROUVES = ['perte-de-donnees', 'bug', 'faux-constat'];
/** Les défauts prouvés par un test dans les autres unités, les plus récents d'abord. */
const modelesDeDefauts = (constats, unite) => puces(constats.filter(c => c.unite !== unite && PROUVES.includes(c.categorie) && ['confirme', 'corrige'].includes(c.statut))
  .sort((a, b) => String(b.trouve?.date).localeCompare(String(a.trouve?.date))).slice(0, MODELES_DE_DEFAUTS)
  .map(c => `${c.lieu} : ${String(c.scenario?.observe ?? '').replace(/\s+/g, ' ').slice(0, 350)} Effet : ${c.effet}`));

// Un marqueur sans valeur lève une erreur : un prompt à trou ne part jamais.
export const construirePrompt = (tache, contexte) => preparerPrompt(tache, contexte).prompt;
/** Le prompt d'une tâche, et les fichiers qu'il fournit en entier : la session n'a pas à les ouvrir. */
export function preparerPrompt(tache, contexte = {}) {
  const { dossier = ETAT, clone = CLONE, maintenant = () => new Date() } = contexte;
  const modele = contexte.modeles?.[tache.type] ?? (MODELES[tache.type]
    ? readFileSync(join(PROMPTS, MODELES[tache.type]), 'utf8')
    : (() => { throw new Error(`Type de tâche inconnu : ${tache.type}`); })());
  const carte = lireOu(join(dossier, 'carte.json'), { unites: [] });
  const unite = carte.unites.find(u => u.id === tache.unite) ?? {};
  const constats = contexte.constats ?? constatsDe(dossier);
  const voulus = lireOu(join(dossier, 'comportements-voulus.json'), []).filter(c => !c.unite || c.unite === tache.unite);
  const progression = lireOu(join(dossier, 'progression', `${nomDeTache(tache.id)}.json`), null);
  const lentilles = lireOu(join(PROMPTS, 'lentilles.json'), {});
  const lot = tache.type === 'jugement' ? constatsDeLaTache(tache).map(id => constats.find(c => c.id === id) ?? (() => { throw new Error(`Constat inconnu : ${id}`); })()) : [];
  const pistes = contexte.pistes ?? lireOu(join(dossier, 'pistes.json'), []);
  const lus = tache.type === 'passage'
    ? dejaLus(passesUtiles(passesDe(dossier), tache), tache.unite, tache.lentille, Object.fromEntries((unite.fichiers ?? []).map(f => [f, empreinteDe(clone, f)])))
    : [];
  const aLire = tache.type === 'passage' ? (unite.fichiers ?? []).filter(f => !lus.includes(f)) : [];
  const { fournis, texte: codeDesFichiers } = fournirLesFichiers(clone, aLire);
  const valeurs = {
    tache: tache.id,
    sortie: construireSortie(tache.id),
    unite_id: tache.unite ?? '',
    promesse: unite.promesse ?? '',
    niveau: unite.niveau ?? '',
    fichiers: puces((unite.fichiers ?? []).map(f => {
      const n = lignesDe(clone, f);
      if (n === null) return `${f} (absent du clone)`;
      return `${f} (${n} lignes)${tache.type !== 'passage' ? '' : lus.includes(f) ? ', déjà lu' : fournis.includes(f) ? ', fourni' : ', à ouvrir'}`;
    })),
    tests: puces(unite.tests ?? []),
    references: puces(unite.references ?? []),
    lentille: tache.lentille ?? '',
    definition_lentille: (lentilles[tache.lentille] ?? '') + (tache.lentille === 'variantes' ? `\n\nDéfauts prouvés dans d'autres unités :\n${modelesDeDefauts(constats, tache.unite)}` : ''),
    consigne_approfondie: tache.approfondie ? readFileSync(join(PROMPTS, 'approfondie.md'), 'utf8').trim() : '',
    constats_ouverts: tache.croisee ? 'Liste absente : une autre session a déjà lu cette unité, et cette relecture se fait sans ses résultats. Relève chaque défaut trouvé, même s\'il est peut-être connu.' : puces(constats.filter(c => c.unite === tache.unite && OUVERTS.includes(c.statut))
      .map(c => `${c.id}, ${c.categorie}, ${c.lieu} : ${c.effet}`)),
    comportements_voulus: puces(voulus.map(c => `${c.description} (${c.source})`)),
    progression: progression
      ? `Une session précédente a été coupée. Reprends à partir de cet état :\n\n\`\`\`json\n${JSON.stringify(progression, null, 2)}\n\`\`\``
      : 'Aucune session précédente.',
    code: tache.type === 'jugement' ? fournirLesExtraits(clone, lot.map(c => c.lieu)) : codeDesFichiers,
    lot: JSON.stringify(lot.map(({ jugements = [], ...c }) => ({ ...c, jugements_precedents: jugements })), null, 1),
    constats: JSON.stringify(constats.filter(c => ['confirme', 'confirme-sans-test', 'question'].includes(c.statut)).map(resume), null, 1),
    pistes: JSON.stringify(pistes, null, 2),
    date: tache.type === 'synthese' ? tache.id.split(':')[1] : new Date(maintenant()).toISOString().slice(0, 10),
  };
  const prompt = modele.replace(/\{\{([a-z_]+)\}\}/g, (_, nom) => {
    if (!(nom in valeurs)) throw new Error(`Marqueur inconnu : {{${nom}}}`);
    return String(valeurs[nom]);
  });
  return { prompt, fournis };
}
