// Emplacements et réglages de l'audit continu. L'état vit dans `_local/audit-continu/` du dépôt, hors de Git.
// `reglages.json`, facultatif dans ce dossier, porte le clone et les heures ; AUDIT_ETAT et AUDIT_CLONE les remplacent.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEPOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const ETAT = process.env.AUDIT_ETAT || join(DEPOT, '_local', 'audit-continu');

export function lireReglages(dossier = ETAT) {
  const chemin = join(dossier, 'reglages.json');
  let texte;
  try { texte = readFileSync(chemin, 'utf8'); } catch (erreur) {
    if (erreur.code === 'ENOENT') return {};
    throw erreur;
  }
  try { return JSON.parse(texte.replace(/^\uFEFF/, '')); } catch (erreur) {
    throw new Error(`Corrigez ${chemin} : le JSON est illisible (${erreur.message}).`);
  }
}
const reglages = lireReglages();
/** L'heure d'un réglage, `null` quand la clé est absente. Une heure mal écrite s'arrête ici : ignorée, elle laisserait la journée sans fin. */
const heure = cle => {
  const v = reglages[cle];
  if (v === undefined || v === null) return null;
  if (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return v;
  throw new Error(`Corrigez ${join(ETAT, 'reglages.json')} : « ${cle} » vaut ${JSON.stringify(v)}. Écrivez une heure de 00:00 à 23:59, comme « 07:30 ».`);
};

// Le clone voisin du dépôt, sans URL de push : les agents y lisent et y lancent les tests sans toucher au dépôt de travail.
export const CLONE = process.env.AUDIT_CLONE || reglages.clone || resolve(DEPOT, '..', 'UCM-Audit');
export const SORTIE = join(CLONE, '_local', 'audit-sortie');
/** L'ordre des passes d'une unité : ce qui publie une valeur fausse, trompe par un constat ou perd une donnée, puis le reste. */
export const LENTILLES = Object.freeze(['parcours', 'anciens-fichiers', 'lecteurs-multiples', 'conformite', 'cas-limites', 'ecriture', 'controles-silencieux', 'securite', 'performance', 'regles-dupliquees', 'dette']);
/** Lentilles sans nouvelle passe : elles n'ont presque jamais donné de défaut grave. Le quota va aux autres. */
export const LENTILLES_EN_PAUSE = Object.freeze(['performance', 'regles-dupliquees', 'dette']);
/** Lentilles que Codex relit seul sur une unité critique déjà lue par Claude, dans l'ordre des priorités. */
export const LENTILLES_CROISEES = Object.freeze(['parcours', 'anciens-fichiers', 'lecteurs-multiples', 'ecriture', 'conformite', 'cas-limites']);
/** Méthodes d'une relecture approfondie par Opus, sur chaque unité critique ; `epreuve` et `variantes` n'existent que là. */
export const LENTILLES_APPROFONDIES = Object.freeze(['parcours', 'anciens-fichiers', 'lecteurs-multiples', 'ecriture', 'conformite', 'cas-limites', 'epreuve', 'variantes']);
/** Défauts prouvés ailleurs que la lentille `variantes` donne en modèles. */
export const MODELES_DE_DEFAUTS = 40;
/** Un constat d'une relecture croisée à cette distance d'un constat ouvert du même fichier est le même défaut. */
export const LIGNES_DU_MEME_DEFAUT = 15;
/** Une lentille citée ici ne passe que sur ces unités ; les autres passent partout. */
const LENTILLES_RESERVEES = {
  parcours: ['contrat-assemblage-publication', 'exporter-tokens-calcul', 'exporter-publication-forges', 'validation-du-contrat', 'ucm-check-et-controle-du-code', 'adaptateur-typescript', 'architect-ecriture', 'palettes-ecriture-variables',
    'contrat-liaisons-couleurs', 'contrat-proprietes-variants', 'contrat-pieces-et-echantillons', 'tokens-dtcg-du-kit', 'exporter-tokens-changements', 'exporter-orchestration', 'architect-gestes-sandbox', 'palettes-lecture-edition',
    'cli-init-et-sorties', 'cli-check-et-rapports', 'constats-d-alias-lisibles'],
  securite: ['exporter-publication-forges', 'exporter-orchestration', 'noms-et-protocoles', 'cli-init-et-sorties', 'cli-check-et-rapports', 'exporter-interface'],
  'anciens-fichiers': ['format-du-contrat', 'validation-du-contrat', 'tokens-dtcg-du-kit', 'noms-et-protocoles', 'exporter-tokens-changements', 'exporter-orchestration', 'palettes-ecriture-variables', 'palettes-lecture-edition',
    'architect-ecriture', 'architect-gestes-sandbox', 'architect-analyse-sandbox', 'architect-nomenclature', 'cli-init-et-sorties', 'ucm-check-et-controle-du-code',
    'contrat-assemblage-publication', 'exporter-tokens-calcul', 'exporter-publication-forges', 'cli-check-et-rapports', 'adaptateur-typescript'],
};
/** Vrai quand la lentille peut passer sur cette unité, une passe neuve comme une relecture. */
export const convientA = (lentille, id) => LENTILLES_RESERVEES[lentille]?.includes(id) ?? true;
export const lentillesDe = id => LENTILLES.filter(l => !LENTILLES_EN_PAUSE.includes(l) && convientA(l, id));
/** Jusqu'à ce niveau, une unité inchangée reçoit toutes ses lentilles. Au-delà, elle n'est relue que si son code change. */
export const NIVEAU_CRITIQUE = 2;
// Sans heure réglée, la journée ne s'arrête qu'à la fin des tâches ou par Ctrl+C.
export const HEURE_DERNIER_LANCEMENT = heure('heureDernierLancement');
export const HEURE_ARRET = heure('heureArret');
export const DUREE_SESSION_MS = 90 * 60_000;
export const EXPIRATION_RESERVATION_MS = 2 * 3600_000;
// Pendant une session, le clone ne bouge pas. Passé ce délai, un moteur libre attend la fin de l'autre pour que le clone rejoigne `main`.
export const RETARD_MAX_MS = 60 * 60_000;
export const ECHECS_MAX = 2;
export const CONSTATS_MAX = 5;
/** Constats d'une même unité qu'une session juge ensemble : elle ne lit le code qu'une fois. */
export const LOT_DE_JUGEMENTS = 5;
/** Caractères de code qu'un prompt fournit : un fichier ouvert pendant la session coûte un tour, et chaque tour relit tout le contexte. */
export const CODE_FOURNI_MAX = 500_000;
/** `relireInchange: true` relit aussi, lentille après lentille, une unité dont le code n'a pas changé. */
export const RELIRE_INCHANGE = reglages.relireInchange === true;
