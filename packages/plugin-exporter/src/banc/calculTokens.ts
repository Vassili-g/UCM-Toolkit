/** Les mêmes calculs pour le banc Figma et les deux moteurs locaux. Aucun résultat du fichier ne sort du bilan. */
import { cocherUneCollection, cocherUnDossier, rapprocherLeChoix, type EtatDuChoix } from '../tokens/choix';
import { releverLesCollections } from '../tokens/collections';
import { construireLeContenu, verifierLExport, type ContenuConstruit } from '../tokens/contenuConstruit';
import { aliasCites, cheminRelatif, type LectureDesVariables } from '../tokens/exportTokens';
import { vueDuChoix } from '../tokens/vueDuChoix';
import { CHAMPS_VARIABLE, CHAMPS_COLLECTION, CHAMPS_EXTENSION } from '../tokens/instantane';
import { empreinteDuTexte } from 'ucm-plugin-socle/src/composant/contract/mesure';

/** Aucun nom de collection ne devient une clé du bilan. L'ordre des comptes suit celui de la lecture. */
export function compterLeFichier(lecture: LectureDesVariables) {
  const collections = [...lecture.collections, ...lecture.collectionsDistantes];
  const variables = [...lecture.variables, ...lecture.variablesDistantes];
  let alias = 0;
  for (const v of variables) for (const valeur of Object.values(v.valuesByMode)) alias += aliasCites(valeur).length;
  for (const c of collections) {
    if (c.isExtension !== true) continue;
    for (const valeurs of Object.values((c as unknown as ExtendedVariableCollection).variableOverrides)) {
      for (const valeur of Object.values(valeurs)) alias += aliasCites(valeur).length;
    }
  }
  return { collections: lecture.collections.length, collectionsDistantes: lecture.collectionsDistantes.length,
    modesParCollection: collections.map((c) => c.modes.length), variables: lecture.variables.length,
    variablesDistantes: lecture.variablesDistantes.length, alias };
}

/** Parcourt les propriétés sans construire d'export. Le même parcours sert aux objets hôtes et à leur copie. */
export function parcourirLesChamps(lecture: LectureDesVariables): number {
  let lectures = 0;
  const lire = (objet: object, champs: readonly string[]) => {
    let extension = false;
    for (const champ of champs) {
      const valeur = (objet as Record<string, unknown>)[champ];
      if (champ === 'isExtension') extension = valeur === true;
      lectures++;
    }
    return extension;
  };
  for (const v of [...lecture.variables, ...lecture.variablesDistantes]) lire(v, CHAMPS_VARIABLE);
  for (const c of [...lecture.collections, ...lecture.collectionsDistantes]) {
    if (lire(c, CHAMPS_COLLECTION)) lire(c, CHAMPS_EXTENSION);
  }
  return lectures;
}

type Calcul = { etape: string; calculer: () => unknown; retenir: (valeur: unknown) => void };

/**
 * Le relevé est mesuré avant de préparer les trois choix. Chaque sortie ne garde que l'empreinte de son premier
 * passage, pour les égalités : garder les textes entiers épuisait la mémoire du sandbox sur le fichier du client.
 */
export function creerCalculsTokens(lecture: LectureDesVariables, supplementaires: readonly EtatDuChoix[] = []) {
  let choix: EtatDuChoix[] = [];
  const contenus: ({ empreinte: string | null; longueur: number } | undefined)[] = [];
  const sorties: (string | undefined)[] = [];
  const calculs: Calcul[] = [];
  function ajouter(etape: string, calculer: () => unknown, apres?: (valeur: unknown) => void): void {
    const rang = calculs.length;
    calculs.push({ etape, calculer, retenir(valeur) {
      if (sorties[rang] === undefined) sorties[rang] = empreinteDuTexte(JSON.stringify(valeur));
      apres?.(valeur);
    } });
  }
  ajouter('releverLesCollections', () => releverLesCollections(lecture), (valeur) => {
    const initial = rapprocherLeChoix(valeur as ReturnType<typeof releverLesCollections>, null);
    const collection = initial.collections[0];
    const variable = lecture.variables.find((v) => initial.collections.some((c) => c.id === v.variableCollectionId));
    const proprietaire = variable && lecture.collections.find((c) => c.id === variable.variableCollectionId);
    choix = [initial, collection ? cocherUneCollection(initial, collection.id, false) : initial,
      variable && proprietaire ? cocherUnDossier(initial, proprietaire.id, cheminRelatif(variable, proprietaire), false) : initial,
      ...supplementaires];
  });
  const obtenir = (rang: number): EtatDuChoix => {
    if (!choix[rang]) throw new Error();
    return choix[rang];
  };
  for (let rang = 0; rang < 3 + supplementaires.length; rang++) {
    ajouter(`vueDuChoix.${rang}`, () => vueDuChoix(lecture, obtenir(rang)));
    ajouter(`construireLeContenu.${rang}`, () => construireLeContenu(lecture, obtenir(rang), { etat: 'non-lu', raison: '' }),
      (valeur) => {
        const { empreinte, contenu } = valeur as ContenuConstruit;
        contenus[rang] = { empreinte, longueur: contenu?.length ?? 0 };
      });
  }
  for (const rang of [0, ...supplementaires.map((_, i) => i + 3)]) {
    ajouter(`verifierLExport.${rang}`, () => verifierLExport(lecture, obtenir(rang), contenus[rang]?.empreinte ?? null));
  }
  return { calculs,
    longueurs: () => contenus.map((c) => c?.longueur ?? 0),
    comparer(autre: { sorties: () => readonly (string | undefined)[] }) {
      return calculs.map(({ etape }, rang) => ({ etape, egaux: sorties[rang] !== undefined && autre.sorties()[rang] !== undefined ? sorties[rang] === autre.sorties()[rang] : null }));
    },
    sorties: () => sorties,
  };
}
