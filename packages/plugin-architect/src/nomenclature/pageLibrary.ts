/**
 * La page Library de la Configuration comme fonction pure d'une entrée sérialisable : les règles d'alias proposées et leurs comptes, les
 * dossiers hors règle, les dossiers des nuances, les paires de groupes et leurs différences, les styles par écran et les comptes. Le Worker de
 * l'interface l'exécute (`atelier.ts`) ; le sandbox l'exécute lui-même quand le Worker ne répond pas (`controlesDistants.ts`). Les deux voies
 * appellent `calculerLaPageLibrary`, donc elles rendent le même message.
 *
 * Le sandbox garde ce qui lit Figma : le catalogue, les noms des collections lues, les styles, les choix rangés et la dernière lecture libre.
 *
 * L'entrée et le message ne portent que des objets simples, sans fonction, `Map` ni `Set`. Le module n'importe ni `figma`, ni le journal, ni
 * le socle d'interface : il tient dans le bundle du Worker.
 */
import {
  compterLesChamps, compterLesEspaces, compterLesVariablesSignalees, controlerLesPairesDeGroupes, dossiersDeComposantsAProposer, dossiersDesQuestionsDAlias, dossiersHorsRegle,
  estUnEcartGarde, jeuxDeStyles, jeuxProposes, pairesDeGroupesAProposer, reglesDAliasProposees, regrouperLesReglesDAlias,
  type CatalogueDeReference, type ChoixDePaire, type ChoixDesJeux, type Constat, type DossierDeComposants, type PaireProposee, type RegleDAlias, type RegleProposee, type StyleLocalLu,
} from '@ucm-kit/core/controles';
import type { ExempleDeStyles, MessageDeConfiguration, PaireAVoir, VerificationDAlias } from '../messages/configuration';

export interface EntreeDeLaPageLibrary {
  /** Le catalogue du fichier ; `null` quand la lecture n'aboutit pas. */
  readonly catalogue: CatalogueDeReference | null;
  /** Les collections que Figma donne au fichier et à la library retenue. */
  readonly noms: readonly string[];
  readonly styles: readonly StyleLocalLu[];
  /** Figma a refusé les styles : la page dit qu'une lecture a échoué. */
  readonly stylesIllisibles: boolean;
  readonly rangees: readonly RegleDAlias[];
  readonly choixDePaires: readonly ChoixDePaire[];
  readonly choixDesJeux: ChoixDesJeux;
  /** Les dossiers de composants cochés ; `null` ou absents sans réponse. */
  readonly dossiersDeComposants?: readonly DossierDeComposants[] | null;
  /** La dernière lecture libre encore fraîche, quand elle porte des alias attendus : leurs candidats donnent les dossiers des nuances. */
  readonly derniere: { readonly catalogue: CatalogueDeReference; readonly aliasAttendus: readonly Constat[] } | null;
}

export type MessageDeLaPageLibrary = Extract<MessageDeConfiguration, { type: 'regles-d-alias' }>;

/** Le compte de chaque vérification proposée. Sa case range les cibles qui ont le plus d'alias ; décochée, le compte est celui de ces cibles. */
function verifierLesRegles(catalogue: CatalogueDeReference, proposees: readonly RegleProposee[], rangees: readonly RegleDAlias[]): VerificationDAlias[] {
  return regrouperLesReglesDAlias(proposees).map(({ source, type }) => {
    const duGroupe = proposees.filter((regle) => regle.source === source && regle.type === type);
    const maximum = Math.max(...duGroupe.map(({ alias }) => alias));
    const aCocher = duGroupe.filter(({ alias }) => alias === maximum).map(({ cible }): RegleDAlias => ({ source, cible, type }));
    const cochees = rangees.filter((regle) => regle.source === source && regle.type === type);
    return { source, type, variables: compterLesVariablesSignalees(catalogue, cochees.length > 0 ? cochees : aCocher), aCocher };
  });
}

/** Les différences de chaque paire, quel que soit son choix : le contrôle du kit la juge comme si elle était à « Comparer ». */
function differencesDesPaires(catalogue: CatalogueDeReference, paires: readonly PaireProposee[], rangees: readonly ChoixDePaire[]): PaireAVoir[] {
  return paires.map((paire) => {
    const { collection, a, b } = paire;
    const exceptions = rangees.find((rangee) => rangee.collection === collection && rangee.a === a && rangee.b === b)?.exceptions ?? [];
    const ecarts = controlerLesPairesDeGroupes(catalogue, [{ collection, a, b, choix: 'comparer', exceptions }], { gardes: true });
    return { ...paire, differences: ecarts.length, gardees: ecarts.filter(estUnEcartGarde).length };
  });
}

/** Le premier des noms de style présents dans le plus de dossiers. */
function exempleDeStyles(jeux: ReturnType<typeof jeuxDeStyles>): ExempleDeStyles | null {
  const exemple = jeux.reduce<(typeof jeux)[number] | null>((retenu, jeu) => (retenu === null || jeu.dossiers.length > retenu.dossiers.length ? jeu : retenu), null);
  return exemple === null ? null : { nom: exemple.nom, dossiers: exemple.dossiers, styles: exemple.styles.map(({ nom }) => nom) };
}

export function calculerLaPageLibrary({ catalogue, noms, styles, stylesIllisibles, rangees, choixDePaires, choixDesJeux, dossiersDeComposants = null, derniere }: EntreeDeLaPageLibrary): MessageDeLaPageLibrary {
  const jeux = jeuxDeStyles(styles);
  const lues = new Set(noms);
  const proposees = catalogue ? reglesDAliasProposees(catalogue, lues) : [];
  return {
    type: 'regles-d-alias', rangees, proposees,
    dossiersDesAlias: catalogue ? dossiersDesQuestionsDAlias(derniere?.catalogue ?? catalogue, rangees, derniere?.aliasAttendus ?? []) : [],
    verifications: catalogue ? verifierLesRegles(catalogue, proposees, rangees) : [],
    dossiersHorsRegle: catalogue ? dossiersHorsRegle(catalogue, rangees).map(({ source, type, dossier, nombre, ailleurs, ailleursSur, choix, avecAlias }) =>
      ({ source, type, dossier, nombre, ailleurs, ailleursSur, ...(choix ? { choix } : {}), ...(avecAlias ? { avecAlias } : {}) })) : [],
    collectionsDesModes: catalogue?.collections.filter((c) => c.etat === 'lue').map(({ cle, nom, modes }) => ({ cle, nom, modes })) ?? [],
    paires: catalogue ? differencesDesPaires(catalogue, pairesDeGroupesAProposer(catalogue, lues, choixDePaires), choixDePaires) : [], choixDePaires,
    jeux: jeuxProposes(jeux, choixDesJeux), champsDesJeux: compterLesChamps(jeux), exempleDeStyles: exempleDeStyles(jeux),
    dossiersDeComposants: { choisis: dossiersDeComposants, proposes: catalogue ? dossiersDeComposantsAProposer(catalogue) : [] },
    espaces: catalogue ? compterLesEspaces(catalogue) : 0, choixDesJeux,
    ...(catalogue === null || stylesIllisibles ? { lectureEchouee: true as const } : {}),
  };
}
