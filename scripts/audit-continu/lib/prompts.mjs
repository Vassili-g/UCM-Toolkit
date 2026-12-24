// Remplit les gabarits de `prompts/` pour une tâche et nomme son dossier de sortie dans le clone.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { ETAT, CLONE } from './chemins.mjs';
import { dejaLus } from './registre.mjs';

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

// Un marqueur sans valeur lève une erreur : un prompt à trou ne part jamais.
export function construirePrompt(tache, contexte = {}) {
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
  const cible = tache.type === 'jugement' ? constats.find(c => c.id === tache.constat) : null;
  if (tache.type === 'jugement' && !cible) throw new Error(`Constat inconnu : ${tache.constat}`);
  const { jugements = [], ...sansJugements } = cible ?? {};
  const pistes = contexte.pistes ?? lireOu(join(dossier, 'pistes.json'), []);
  const lus = tache.type === 'passage'
    ? dejaLus(passesDe(dossier), tache.unite, tache.lentille, Object.fromEntries((unite.fichiers ?? []).map(f => [f, empreinteDe(clone, f)])))
    : [];
  const valeurs = {
    tache: tache.id,
    sortie: construireSortie(tache.id),
    unite_id: tache.unite ?? '',
    promesse: unite.promesse ?? '',
    niveau: unite.niveau ?? '',
    fichiers: puces((unite.fichiers ?? []).map(f => {
      const n = lignesDe(clone, f);
      if (n === null) return `${f} (absent du clone)`;
      return `${f} (${n} lignes)${lus.includes(f) ? ', déjà lu' : ''}`;
    })),
    tests: puces(unite.tests ?? []),
    references: puces(unite.references ?? []),
    lentille: tache.lentille ?? '',
    definition_lentille: lentilles[tache.lentille] ?? '',
    constats_ouverts: puces(constats.filter(c => c.unite === tache.unite && OUVERTS.includes(c.statut))
      .map(c => `${c.id}, ${c.categorie}, ${c.lieu} : ${c.effet}`)),
    comportements_voulus: puces(voulus.map(c => `${c.description} (${c.source})`)),
    progression: progression
      ? `Une session précédente a été coupée. Reprends à partir de cet état :\n\n\`\`\`json\n${JSON.stringify(progression, null, 2)}\n\`\`\``
      : 'Aucune session précédente.',
    constat: JSON.stringify(sansJugements, null, 2),
    jugements_precedents: jugements.length ? JSON.stringify(jugements, null, 2) : AUCUN,
    constats: JSON.stringify(constats.filter(c => ['confirme', 'confirme-sans-test', 'question'].includes(c.statut)), null, 2),
    pistes: JSON.stringify(pistes, null, 2),
    date: tache.type === 'synthese' ? tache.id.split(':')[1] : new Date(maintenant()).toISOString().slice(0, 10),
  };
  return modele.replace(/\{\{([a-z_]+)\}\}/g, (_, nom) => {
    if (!(nom in valeurs)) throw new Error(`Marqueur inconnu : {{${nom}}}`);
    return String(valeurs[nom]);
  });
}
