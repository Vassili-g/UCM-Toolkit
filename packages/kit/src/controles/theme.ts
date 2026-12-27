/** Contrôles des rôles peints et des alias de mode du thème UCM. */
import { formeDuChemin, formeReconnue, termeReconnu } from '../referentiel/reconnaissance.js';
import { CIBLES_ABSOLUES_DU_NEUTRE, cranDeLaVariable, type ModeDuTheme, type VariableDuTheme } from '../emplois/dossiers.js';
import { REGISTRE_COULEURS_ABSOLUES } from '../referentiel/architecture.js';
import { GARANTIES } from '../emplois/garanties.js';
import { modeDuThemeReconnu, variableDuThemeReconnue } from '../referentiel/theme.js';
import { cheminDansLaCollection, collectionParCle, variableParCle, type CatalogueDeReference, type VariableDuCatalogue } from './catalogue.js';
import type { Constat, Correction, Question } from './constat.js';
import { fondsPeintsSousParEtapes, type NiveauWcag } from './accessibilite.js';
import { gardeLeDessin } from './gardeDuDessin.js';
import { estDuComposant, estUnePieceInterne, tenueParLaDependance } from './nommage.js';
import { lesJumelles, lesPrefixes, lireLeSens, type ModeLu, type SensLu } from './integrite.js';
import { peintureVisible, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariantLu } from './releve.js';

/**
 * Détecte un texte lié à `surface/foreground` sans fond de surface dans un composant (Q-F3-9, Q-F3-10). La liaison est celle d'un token de
 * `components` : C59 suit son alias jusqu'au thème, et sa correction vise le token du même composant qui vise `page/foreground`, s'il est
 * unique. Une liaison directe à `theme` n'a que C80 ; une liaison que l'instance tient de son composant principal n'est pas jugée.
 * Les alias de mode sont dans `controlerLesModes`.
 *
 * Une pièce interne ne reçoit pas C59, avec ou sans hôte établi : le fond de surface d'une pièce neutre est celui de l'hôte, autour de
 * l'occurrence, et la pièce analysée seule n'en lit aucun. Tant que C59 ne lit pas le fond de l'hôte, il se tait sur elle (P41, E-2).
 */
export function controlerLeTheme(releve: ReleveDeComposant, catalogue: CatalogueDeReference, niveau: NiveauWcag = 'AA'): Constat[] {
  const calcul = controlerLeThemeParEtapes(releve, catalogue, niveau);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Cède dans les liaisons, les fonds ancêtres et les candidats ; C60 reste dans `controlerLesModes`. */
export function* controlerLeThemeParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference, niveau: NiveauWcag = 'AA'): Generator<void, Constat[]> {
  const resultats: Constat[] = [];
  if (estUnePieceInterne(releve)) return resultats;
  for (const variant of releve.variants) {
    yield;
    const vus = new Set<string>();
    for (const layer of variant.layers) {
      yield;
      for (const liaison of liaisonsDuLayer(layer)) {
        yield;
        if (!liaison || (liaison.surcharge?.type ?? layer.type) !== 'TEXT') continue;
        if (liaison.provenance === 'composant-principal' || liaison.provenance === 'style') continue;
        const variable = yield* trouverVariable(catalogue, liaison.variable.cle);
        if (!variable || collection(catalogue, variable)?.role !== 'components' || tenueParLaDependance(layer, liaison, variable.nom)) continue;
        const themeVise = vers(catalogue, variable);
        if (themeVise === 'inconnue' || !themeVise || variableDuThemeReconnue(themeVise.nom) !== 'surface/foreground') continue;
        if (yield* aUnFondDeSurface(variant, layer, catalogue)) continue;
        const id = `C59:${variant.id}:${layer.id}${liaison.surcharge ? `>${liaison.surcharge.id}` : ''}:${liaison.champ}:${liaison.indice ?? liaison.plage?.debut ?? ''}`;
        // Un texte uniforme porte sa liaison sur le layer et sur sa plage entière : un seul constat par identifiant, le premier lu.
        if (vus.has(id)) continue;
        vus.add(id);
        const constat: Constat = {
          id,
          code: 'C59', type: 'corriger', famille: 'liaisons', variants: [variant.id], layers: [layer.id],
          faits: {
            variable: variable.nom, champ: liaison.champ, calque: liaison.surcharge?.nom ?? layer.nom,
            ...(liaison.surcharge ? { surcharge: liaison.surcharge.id } : {}),
            ...(liaison.indice === undefined ? {} : { indice: liaison.indice }),
            ...(liaison.plage ? { plageDebut: liaison.plage.debut, plageFin: liaison.plage.fin } : {}),
          },
        };
        const cibleForme = formeDuNomRemplace(themeVise.nom, 'surface/foreground', 'page/foreground');
        const candidats: VariableDuCatalogue[] = [];
        let parcourues = 0;
        for (const entree of catalogue.variables) {
          parcourues += 1;
          if (parcourues % 256 === 0) yield;
          if (entree.collection !== variable.collection || entree.etat !== 'presente' || !estDuComposant(cheminDansLaCollection(entree, catalogue).join('/'), releve.jeu.nom)) continue;
          const vise = vers(catalogue, entree);
          if (vise && vise !== 'inconnue' && vise.collection === themeVise.collection && formeDuChemin(vise.nom) === cibleForme) candidats.push(entree);
        }
        // D19 : la proposition qui change la couleur du texte sans garder son contraste est une question.
        const garde = candidats.length === 1 && gardeLeDessin(catalogue, {
          variant, layer, champ: liaison.champ === 'strokes' ? 'strokes' : 'fills', ...(liaison.plage ? { plage: liaison.plage } : {}), ...(liaison.indice === undefined ? {} : { indice: liaison.indice }), liaison, candidat: candidats[0],
        }, niveau) === 'garde';
        if (garde) constat.correction = correctionDeLiaison(constat, layer, liaison, variable, candidats[0], 'Un texte lié à surface/foreground doit être posé sur un fond de surface visible.');
        else {
          const choix: { cle: string; nom: string }[] = [];
          for (const candidat of candidats) {
            yield;
            choix.push({ cle: candidat.cle, nom: candidat.nom });
          }
          constat.question = { id: constat.id, candidats: choix };
        }
        resultats.push(constat);
      }
    }
  }
  return resultats;
}

/**
 * Le layer lui-même ou un fond peint sous lui (`fondsPeintsSous`, la lecture que C49 partage) lie une surface, ou une liaison que C59 n'a pas pu lire.
 * Un fond que la preuve ne dit pas couvrir le layer (`partie`, `inconnue`) compte aussi : C59 ne dit pas qu'une surface manque quand il
 * ne peut pas l'exclure.
 */
function* aUnFondDeSurface(variant: VariantLu, layer: LayerLu, catalogue: CatalogueDeReference): Generator<void, boolean> {
  // Pas de `yield*` dans l'itérable d'un `for…of` : QuickJS, qui exécute le sandbox, le refuse.
  const dessous = yield* fondsPeintsSousParEtapes(variant, layer);
  for (const fond of [layer, ...dessous.map((peint) => peint.layer)]) {
    yield;
    for (const peinture of fond.peintures) {
      yield;
      if (peinture.champ !== 'fills' || !peintureVisible(peinture)) continue;
      for (const liaison of fond.liaisons) {
        yield;
        if (liaison.surcharge || liaison.champ !== 'fills' || liaison.indice !== peinture.indice) continue;
        if (yield* estFondDeSurface(liaison, catalogue)) return true;
      }
    }
  }
  return false;
}

/** Les fonds de `surface` que les garanties jugent, `subtle` compris : un texte de surface se pose sur eux (Q-F3-10). */
const FONDS_DE_SURFACE: ReadonlySet<string> = new Set(
  GARANTIES.flatMap((garantie) => garantie.fonds).flatMap((fond) => ('variable' in fond && fond.variable.startsWith('surface/') ? [fond.variable] : [])),
);

/**
 * Une liaison illisible, dont l'alias vise une variable que le catalogue ne porte pas, ou qui saute le token du composant (C80, C20),
 * peut être un fond de surface : C59 ne l'accuse pas sur ce qu'il n'a pas lu. Un fond lié par un token de `components` se juge sur le
 * thème que le token vise.
 */
function* estFondDeSurface(liaison: LiaisonLue, catalogue: CatalogueDeReference): Generator<void, boolean> {
  if (liaison.illisible) return true;
  const variable = yield* trouverVariable(catalogue, liaison.variable.cle);
  if (!variable) return false;
  if (collection(catalogue, variable)?.role !== 'components') return true;
  const vise = vers(catalogue, variable);
  if (vise === 'inconnue') return true;
  return !!vise && FONDS_DE_SURFACE.has(variableDuThemeReconnue(vise.nom) ?? '');
}

/**
 * La variable de `theme` qu'une variable vise : elle-même dans `theme`, pour un token de `components` la cible commune de ses alias,
 * suivie de token en token. `undefined` quand la variable porte une valeur directe ou que ses modes visent deux variables du thème ;
 * `inconnue` quand un alias mène hors du catalogue ou dans une collection que ni `theme` ni `components` ne couvrent (C20 en répond).
 */
function vers(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, vues: ReadonlySet<string> = new Set()): VariableDuCatalogue | 'inconnue' | undefined {
  const role = collection(catalogue, variable)?.role;
  if (role === 'theme') return variable;
  if (role !== 'components' || vues.has(variable.cle)) return undefined;
  let commune: VariableDuCatalogue | undefined;
  for (const valeur of Object.values(variable.valeurs ?? {})) {
    if (!('alias' in valeur)) return undefined;
    const cible = variableParCle(catalogue, valeur.alias);
    const roleCible = cible && collection(catalogue, cible)?.role;
    if (!cible || (roleCible !== 'theme' && roleCible !== 'components')) return 'inconnue';
    const vise = vers(catalogue, cible, new Set([...vues, variable.cle]));
    if (vise === 'inconnue' || !vise) return vise;
    if (commune && commune.cle !== vise.cle) return undefined;
    commune = vise;
  }
  return commune;
}

/**
 * Les alias de mode du thème, sans composant. La branche de mode d'une cible se lit dans son chemin (`primary/dark/300`, comme
 * l'écrit UCM Palettes), que les modes de la collection cible s'appellent Light et Dark ou portent des noms de marque. Une
 * cible qui vise la branche de l'autre mode reçoit une correction quand le sens de la palette et la table donnent une seule
 * variable dans la bonne branche, sinon une question qui porte le genre `branche-de-mode`. Le texte des boutons ne reçoit jamais de correction.
 */
export function controlerLesModes(catalogue: CatalogueDeReference): Constat[] {
  const resultats: Constat[] = [];
  for (const theme of catalogue.collections.filter((entree) => entree.role === 'theme' && entree.etat === 'lue')) {
    let lecture: ReturnType<typeof lesPrefixes> | undefined;
    // Deux modes de `theme` qui se lisent comme le même mode (`Light` en double) : aucune branche n'est la bonne, `mode-du-theme` le dit.
    const modesUcm = theme.modes.map((entree) => modeDuThemeReconnu(entree.nom));
    for (const variable of catalogue.variables.filter((entree) => entree.collection === theme.cle && entree.etat === 'presente')) {
      const cleTheme = variableDuThemeReconnue(variable.nom);
      if (!cleTheme) continue;
      for (const mode of theme.modes) {
        const valeur = variable.valeurs?.[mode.id];
        if (!valeur || !('alias' in valeur)) continue;
        const cible = variableParCle(catalogue, valeur.alias);
        if (!cible) continue;
        const collectionCible = collection(catalogue, cible);
        if (!collectionCible) continue;
        const segmentsCible = cible.nom.split('/');
        const branchesDeMarque = collectionCible.role === 'brands' || collectionCible.role === 'utility';
        const rangMode = segmentsCible.findIndex((segment) => modeDuThemeReconnu(segment) !== undefined
          && (branchesDeMarque || collectionCible.modes.some((modeCible) => formeReconnue(modeCible.nom) === formeReconnue(segment))));
        if (rangMode < 0) continue;
        const modeUcm = modeDuThemeReconnu(mode.nom);
        const modeActuel = modeDuThemeReconnu(segmentsCible[rangMode]);
        if (!modeUcm || !modeActuel || modeActuel === modeUcm || modesUcm.filter((reconnu) => reconnu === modeUcm).length > 1) continue;
        const id = `C60:${variable.cle}:${mode.id}`;
        const constat: Constat = { id, code: 'C60', type: 'corriger', famille: 'liaisons', variants: [], layers: [], faits: { variable: variable.nom, cle: variable.cle, mode: mode.nom, idDuMode: mode.id, cible: cible.nom } };
        const cycle = aliasEnBoucle(catalogue, cible.cle, segmentsCible[rangMode]);
        lecture ??= lesPrefixes(catalogue, theme);
        const sens = sensDeLaPalette(catalogue, lecture, variable, cleTheme, { id: mode.id, nom: mode.nom, ucm: modeUcm });
        const formesCibles = cycle ? [] : formesDeCiblesAttendues(cible, rangMode, modeActuel, modeUcm, cleTheme, sens);
        const candidats = catalogue.variables.filter((entree) => entree.collection === cible.collection && entree.etat === 'presente' && formesCibles.includes(formeDuChemin(entree.nom)));
        if (candidats.length === 1 && cleTheme !== 'solid/foreground' && !cycle && !aliasEnBoucle(catalogue, candidats[0].cle, mode.nom, variable.cle)) {
          constat.correction = {
            id, sorte: 'alias-de-mode', cible: { variable: variable.cle, mode: mode.id }, avant: valeur.alias,
            apres: { cle: candidats[0].cle, nom: candidats[0].nom },
            aRelire: { axes: { mode: mode.nom }, regle: `La cible de ${cleTheme} suit le mode ${mode.nom} et sa valeur dans TABLE_DES_DOSSIERS.`, avant: valeur.alias },
          };
        } else {
          constat.faits.genre = 'branche-de-mode';
          constat.question = question(constat, candidats);
        }
        resultats.push(constat);
      }
    }
  }
  return resultats;
}

/** Le sens que les autres variables du groupe établissent dans ce mode ; `null` pour une variable hors palette, dont la cible ne dépend pas du sens. */
function sensDeLaPalette(catalogue: CatalogueDeReference, lecture: ReturnType<typeof lesPrefixes>, variable: VariableDuCatalogue, role: VariableDuTheme, mode: ModeLu): SensLu | null {
  const chemin = cheminDansLaCollection(variable, catalogue);
  const groupe = chemin.slice(0, chemin.length - role.split('/').length);
  const prefixe = lecture.prefixes.get(formeDuChemin(groupe));
  return prefixe && groupe.length > 0 ? lireLeSens(mode.ucm, lesJumelles(catalogue, prefixe, mode).vise) : null;
}

/**
 * Les formes reconnues des noms attendus dans la bonne branche : comme la reconnaissance du fichier, elles ne dépendent ni de la casse
 * ni du séparateur. Un sens établi donne le cran de la table sans regarder le cran actuel, qui peut être celui de l'autre branche ou
 * celui du mode de la variable. Sans sens établi, un sens reste candidat quand sa table donne le cran actuel dans l'une des deux branches.
 */
function formesDeCiblesAttendues(
  cible: VariableDuCatalogue, rangMode: number, modeActuel: ModeDuTheme, modeVise: ModeDuTheme, role: VariableDuTheme, sens: SensLu | null,
): string[] {
  const segments = cible.nom.split('/').map(formeReconnue);
  const dernier = segments[segments.length - 1];
  if (rangMode === segments.length - 1) return [];
  const dansLaBonneBranche = (fin: string): string => {
    const copie = [...segments];
    copie[rangMode] = modeVise;
    copie[copie.length - 1] = fin;
    return copie.join('/');
  };
  if (role.startsWith('elevation/')) return [dansLaBonneBranche(dernier)];
  if (role in CIBLES_ABSOLUES_DU_NEUTRE) return [dansLaBonneBranche(CIBLES_ABSOLUES_DU_NEUTRE[role as keyof typeof CIBLES_ABSOLUES_DU_NEUTRE][modeVise])];
  if (role === 'solid/foreground') return termeReconnu(REGISTRE_COULEURS_ABSOLUES, dernier) ? ['white', 'black'].map(dansLaBonneBranche) : [];
  const cranActuel = Number(dernier);
  if (!Number.isFinite(cranActuel)) return [];
  const possibles = sens === 'normal' || sens === 'inverse' ? [sens] : (['normal', 'inverse'] as const).filter((candidat) =>
    cranDeLaVariable(role, modeActuel, candidat) === cranActuel || cranDeLaVariable(role, modeVise, candidat) === cranActuel);
  const formes = new Set<string>();
  for (const candidat of possibles) {
    const cran = cranDeLaVariable(role, modeVise, candidat);
    if (typeof cran === 'number') formes.add(dansLaBonneBranche(String(cran)));
  }
  return [...formes];
}

function aliasEnBoucle(catalogue: CatalogueDeReference, cle: string, nomMode: string, source?: string): boolean {
  const visitees = new Set<string>();
  let courante: string | undefined = cle;
  while (courante) {
    if (courante === source) return true;
    if (visitees.has(courante)) return true;
    visitees.add(courante);
    const variable = variableParCle(catalogue, courante);
    if (!variable?.valeurs) return false;
    const modes = collection(catalogue, variable)?.modes ?? [];
    const idMode = modes.find((mode) => formeReconnue(mode.nom) === formeReconnue(nomMode))?.id;
    const valeurs = idMode ? [variable.valeurs[idMode]] : Object.values(variable.valeurs);
    const alias = valeurs.find((entree): entree is { alias: string } => !!entree && 'alias' in entree);
    courante = alias?.alias;
  }
  return false;
}

/** Cède toutes les 256 variables parcourues : un parcours bref ne doit pas coûter une tranche par variable. */
function* trouverVariable(catalogue: CatalogueDeReference, cle: string): Generator<void, VariableDuCatalogue | undefined> {
  let parcourues = 0;
  for (const variable of catalogue.variables) {
    parcourues += 1;
    if (parcourues % 256 === 0) yield;
    if (variable.cle === cle) return variable;
  }
  return undefined;
}

/** Les liaisons du layer et de ses plages, chacune une seule fois : une liaison de plage figure parfois dans les deux listes (N-14). */
function* liaisonsDuLayer(layer: LayerLu): Generator<LiaisonLue | undefined> {
  const vues = new Set<string>();
  const nouvelle = (liaison: LiaisonLue): boolean => {
    const cle = [liaison.champ, liaison.indice ?? '', liaison.plage?.debut ?? '', liaison.plage?.fin ?? '', liaison.surcharge?.id ?? '', liaison.variable.cle].join('|');
    if (vues.has(cle)) return false;
    vues.add(cle);
    return true;
  };
  for (const liaison of layer.liaisons) {
    yield;
    if (nouvelle(liaison)) yield liaison;
  }
  for (const plage of layer.texte?.plages ?? []) {
    yield;
    for (const liaison of plage.liaisons) {
      yield;
      if (nouvelle(liaison)) yield liaison;
    }
  }
}
/** La forme de `nom` dont la fin `suffixe` devient `remplacement`. */
function formeDuNomRemplace(nom: string, suffixe: string, remplacement: string): string {
  const prefixe = nom.split('/').slice(0, -suffixe.split('/').length);
  return prefixe.length === 0 ? remplacement : `${formeDuChemin(prefixe)}/${remplacement}`;
}
function collection(catalogue: CatalogueDeReference, variable: VariableDuCatalogue) { return collectionParCle(catalogue, variable.collection); }
function question(constat: Constat, candidats: readonly VariableDuCatalogue[]): Question { return { id: constat.id, candidats: candidats.map(({ cle, nom }) => ({ cle, nom })) }; }
function correctionDeLiaison(constat: Constat, layer: LayerLu, liaison: LiaisonLue, avant: VariableDuCatalogue, apres: VariableDuCatalogue, regle: string): Correction {
  return {
    id: constat.id, sorte: 'liaison',
    cible: { layer: liaison.surcharge?.id ?? layer.id, champ: liaison.champ, ...(liaison.indice === undefined ? {} : { indice: liaison.indice }), ...(liaison.plage ? { plage: liaison.plage } : {}), variable: avant.cle },
    avant: avant.nom, apres: { cle: apres.cle, nom: apres.nom },
    aRelire: { regle, avant: avant.nom },
  };
}
