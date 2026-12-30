/**
 * Les valeurs d'un mode qui citent le dossier d'un autre mode (P58, 9.3), C63 `mode-croise`, hors UCM. Une collection à plusieurs modes a
 * des alias vers une autre collection qui range un dossier par mode, au même rang. Quand au moins 90 % de ces alias, et 10 au moins, citent le
 * dossier du mode de leur valeur, chaque valeur qui cite le dossier d'un autre mode reçoit un constat. La correction vise le même chemin dans
 * le dossier de son mode. Un dossier porte le mode quand leurs noms sont égaux sans la casse (`modeDuDossier.ts`).
 *
 * Une variable qu'un autre constat d'alias juge déjà dans ce mode ne reçoit pas celui-ci.
 */
import { cheminComplet, collectionParCle, variableParCle, type CatalogueDeReference, type CollectionDuCatalogue, type VariableDuCatalogue } from './catalogue.js';
import { ecrireLesNoms, type Constat, type Correction } from './constat.js';
import { modeDuDossier } from './modeDuDossier.js';
import { fermeraitUneBoucle, memeRenduDAlias, noterLAliasPropose, type AliasProposes } from './pairesDeGroupes.js';

/** La part des alias d'un rang qui citent le dossier de leur mode, et leur nombre, pour qu'un écart se juge. */
export const PART_DES_MODES_SUIVIS = 0.9;
export const ALIAS_MINIMUM_DU_MODE_SUIVI = 10;

const GENRES_D_ALIAS: readonly unknown[] = ['alias-attendu', 'alias-entre-groupes', 'alias-supprime'];
const TOUS_LES_MODES = '*';

interface Ecart {
  readonly variable: VariableDuCatalogue;
  readonly mode: CollectionDuCatalogue['modes'][number];
  readonly cible: VariableDuCatalogue;
  /** Le segment de la cible qui porte le nom d'un autre mode, et son rang. */
  readonly dossier: string;
  readonly rang: number;
}

interface Releve { suivent: number; total: number; ecarts: Ecart[] }

/** Les modes qu'un constat d'alias couvre déjà, par clé de variable ; tous quand il ne les dit pas. */
function modesDejaJuges(constats: readonly Constat[]): Map<string, Set<string>> {
  const juges = new Map<string, Set<string>>();
  for (const { faits, corrections } of constats) {
    if (!GENRES_D_ALIAS.includes(faits.genre) || typeof faits.cle !== 'string') continue;
    const dits = [faits.idDuMode, faits.idsDesModes].flatMap((fait) => (typeof fait === 'string' ? fait.split('\n') : []));
    const corriges = (corrections ?? []).flatMap(({ cible }) => cible.mode ?? []);
    const modes = dits.length > 0 ? dits : corriges.length > 0 ? corriges : [TOUS_LES_MODES];
    juges.set(faits.cle, new Set([...juges.get(faits.cle) ?? [], ...modes]));
  }
  return juges;
}

/** Les alias de chaque collection à plusieurs modes, par collection visée et rang du dossier de mode. */
function releverLesDossiersDeMode(catalogue: CatalogueDeReference): Releve[] {
  const releves = new Map<string, Releve>();
  for (const variable of catalogue.variables) {
    if (variable.etat !== 'presente') continue;
    const collection = collectionParCle(catalogue, variable.collection);
    if (!collection || collection.etat !== 'lue' || collection.modes.length < 2) continue;
    for (const mode of collection.modes) {
      const entree = variable.valeurs?.[mode.id];
      if (!entree || !('alias' in entree)) continue;
      const cible = variableParCle(catalogue, entree.alias);
      if (!cible || cible.etat !== 'presente' || cible.collection === variable.collection) continue;
      cible.nom.split('/').slice(0, -1).forEach((dossier, rang) => {
        const cite = modeDuDossier(collection.modes, dossier);
        if (!cite) return;
        const cle = JSON.stringify([collection.cle, cible.collection, rang]);
        const releve = releves.get(cle) ?? { suivent: 0, total: 0, ecarts: [] };
        releves.set(cle, releve);
        releve.total += 1;
        if (cite.id === mode.id) releve.suivent += 1;
        else releve.ecarts.push({ variable, mode, cible, dossier, rang });
      });
    }
  }
  return [...releves.values()].filter(({ suivent, total }) => suivent >= ALIAS_MINIMUM_DU_MODE_SUIVI && suivent / total >= PART_DES_MODES_SUIVIS);
}

/** La seule variable du même chemin dans le dossier du mode : seul le segment de rang `rang` change. */
function memeCheminDansLeDossierDuMode(catalogue: CatalogueDeReference, { cible, mode, rang }: Ecart): VariableDuCatalogue | undefined {
  const segments = cible.nom.split('/');
  const trouvees = catalogue.variables.filter((candidate) => {
    if (candidate.etat !== 'presente' || candidate.collection !== cible.collection || candidate.type !== cible.type) return false;
    const autres = candidate.nom.split('/');
    return autres.length === segments.length && autres.every((segment, i) => (i === rang ? modeDuDossier([mode], segment) !== undefined : segment === segments[i]));
  });
  return trouvees.length === 1 ? trouvees[0] : undefined;
}

export function controlerLesModesCroises(catalogue: CatalogueDeReference, dejaJuges: readonly Constat[] = []): Constat[] {
  if (catalogue.architecture !== 'libre') return [];
  const juges = modesDejaJuges(dejaJuges);
  const parVariable = new Map<string, { releve: Releve; ecarts: Ecart[] }>();
  for (const releve of releverLesDossiersDeMode(catalogue)) {
    for (const ecart of releve.ecarts) {
      const couverts = juges.get(ecart.variable.cle);
      if (couverts?.has(TOUS_LES_MODES) || couverts?.has(ecart.mode.id)) continue;
      const entree = parVariable.get(ecart.variable.cle) ?? { releve, ecarts: [] };
      parVariable.set(ecart.variable.cle, entree);
      if (!entree.ecarts.some(({ mode }) => mode.id === ecart.mode.id)) entree.ecarts.push(ecart);
    }
  }
  const proposes: AliasProposes = new Map();
  for (const { correction, corrections } of dejaJuges) for (const faite of corrections ?? (correction ? [correction] : [])) noterLAliasPropose(proposes, faite);
  return [...parVariable.values()].flatMap(({ releve, ecarts }) => constatsDUneVariable(catalogue, releve, ecarts, proposes));
}

/**
 * Un constat pour les modes qu'une correction relie, un autre pour ceux qui n'en ont pas : une seule réponse ne vaut pas pour les deux.
 * Seul, chacun garde l'identifiant de la variable.
 */
function constatsDUneVariable(catalogue: CatalogueDeReference, releve: Releve, ecarts: readonly Ecart[], proposes: AliasProposes): Constat[] {
  const { variable } = ecarts[0];
  const collection = collectionParCle(catalogue, variable.collection)!;
  const tries = [...ecarts].sort((a, b) => collection.modes.findIndex(({ id }) => id === a.mode.id) - collection.modes.findIndex(({ id }) => id === b.mode.id));
  const id = `C63:${variable.cle}:mode-croise`;
  const juges = tries.map((ecart): { ecart: Ecart; identique: boolean; correction?: Correction } => {
    const { mode, cible } = ecart;
    const attendue = memeCheminDansLeDossierDuMode(catalogue, ecart);
    if (!attendue || fermeraitUneBoucle(catalogue, variable, attendue, mode.id, proposes)) return { ecart, identique: false };
    const identique = memeRenduDAlias(catalogue, variable, mode.id, attendue);
    const visee = collectionParCle(catalogue, attendue.collection)!;
    const correction: Correction = {
      id: `${id}:${mode.id}`, sorte: 'alias-de-mode', cible: { variable: variable.cle, mode: mode.id }, avant: cible.cle,
      apres: { cle: attendue.cle, nom: cheminComplet(attendue.nom, visee), collection: visee.nom },
      aRelire: { axes: { mode: mode.nom }, regle: 'Citer le même chemin dans le dossier de son mode.', avant: cible.cle },
    };
    noterLAliasPropose(proposes, correction);
    return { ecart, identique, correction };
  });
  const relies = juges.filter(({ correction }) => correction !== undefined);
  const seuls = juges.filter(({ correction }) => correction === undefined);
  const constatDe = (id: string, membres: typeof juges): Constat => {
    const tries = membres.map(({ ecart }) => ecart);
    const corrections = membres.flatMap(({ correction }) => correction ?? []);
    return {
      id, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
      faits: {
        genre: 'mode-croise', sorte: variable.type === 'COLOR' ? 'couleur' : 'variable', variable: variable.nom, cle: variable.cle, collection: collection.nom,
        cibles: collectionParCle(catalogue, tries[0].cible.collection)!.nom,
        modes: ecrireLesNoms(tries.map(({ mode }) => mode.nom)), nombreDeModes: tries.length, idsDesModes: tries.map(({ mode }) => mode.id).join('\n'),
        dossiersAttendus: tries.map((ecart) => memeCheminDansLeDossierDuMode(catalogue, ecart)?.nom.split('/')[ecart.rang] ?? ecart.mode.nom).join('\n'),
        citations: tries.map(({ mode, dossier }) => `${mode.nom}\t${dossier}`).join('\n'),
        suivent: releve.suivent, sur: releve.total, renduIdentique: membres.every(({ identique }) => identique) ? 'oui' : 'non',
      },
      ...(corrections.length > 0 ? { corrections } : {}),
    };
  };
  return relies.length > 0 && seuls.length > 0 ? [constatDe(id, relies), constatDe(`${id}:sans-jumelle`, seuls)] : [constatDe(id, juges)];
}
