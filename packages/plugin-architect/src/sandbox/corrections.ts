/**
 * Le domaine `corrections` : écrire un lot de corrections de l'analyse courante,
 * et sélectionner les layers d'un constat.
 *
 * `appliquer-corrections` retrouve chaque identifiant dans l'analyse courante.
 * Une identité qui n'est plus la courante, ou une analyse périmée, n'écrit rien
 * et saute tout (`analyse-perimee`). Une correction de sorte `liaison` ou
 * `regles`, `nom-de-valeur`, `nom-de-calque` ou `delier` s'écrit (`ecriture/liaisons.ts`, `ecriture/noms-de-valeurs.ts`, `ecriture/noms-de-calques.ts`), ou `texte-modifiable` (`ecriture/textes-modifiables.ts`, C104 : crée une propriété de texte et la relie). Un `alias-de-mode` s'écrit seulement
 * quand son constat est un C63 (`ecriture/structure.ts`, avec le journal de structure que l'Historique défait) ; les autres sortes
 * sont sautées (`non-pris-en-charge`). Une seule opération court à la
 * fois, analyse comprise : une demande reçue pendant ce temps rend `occupe`. Le
 * lot écrit, `corrections-appliquees` part, puis l'analyse est périmée.
 *
 * Un clic sur Appliquer pose un seul point d'annulation, après toutes les écritures : celui du lot de liaisons, de règles et de noms
 * (`ecrireLeLot`), ou, quand le lot n'en pose pas (rien écrit, ou lot sans écriture après des alias de structure), celui de
 * l'orchestrateur (`Ecritures.pointDAnnulation`). L'écriture de structure ne pose pas le sien (`sansPointDAnnulation`).
 *
 * `servir-de-modele` rend `modele-propose` : les constats C24 de `proposerLaPropagation`
 * du kit, dont les corrections sont retenues dans l'analyse courante pour
 * `appliquer-corrections`, et `retires`, les C81 de ce modèle. Le variant vient
 * de la section Variants ou des faits d'un C81. Analyse périmée : aucun constat. Rien ne s'écrit.
 *
 * `selectionner` et `servir-de-modele` ignorent une identité qui n'est pas celle de l'analyse courante ; montrer un bloc de règles la
 * passe outre, car ce geste suit une écriture qu'une relecture a pu remplacer.
 */
import { proposerLaPropagation, type Correction } from '@ucm-kit/core/controles';

import { ecrireLeLot, poserLePointDAnnulation, type ApiDeLiaisons, type MotifDeLiaisonSaute, type ResultatDUnLot } from '../ecriture/liaisons';
import type { MotifDeReglesSaute } from '../ecriture/regles';
import { selectionnerLesLayers } from '../ecriture/selection';
import { ecrireLaStructure, type MotifDeStructureSaute, type OptionsDeStructure, type ResultatDEcritureDeStructure } from '../ecriture/structure';
import { estEcrite, SORTES_ECRITES, type DemandeDeCorrections, type SorteEcrite } from '../messages/corrections';
import {
  analyseCourante, catalogueDeLAnalyse, constatDeLAnalyse, correctionsDeLAnalyse, perimerApresUneEcriture, prendreLaPlaceDUneEcriture, releveDeLAnalyse, retenirLaPropagation,
} from './analyse';
import { retenirLaSelectionDuPlugin } from './commun';
import { NOM_DU_PRODUIT } from '../ui/textes/commun';
import { blocsDeReglesDe, type BlocDeReglesEcrit } from '../ecriture/regles';
import type { Contexte, Traiter } from './contexte';

export const TYPES: readonly DemandeDeCorrections['type'][] = ['appliquer-corrections', 'selectionner', 'servir-de-modele'];

/** Les écritures du domaine : le sandbox donne celles de Figma, les tests des doubles. */
export interface Ecritures {
  lot(corrections: readonly Correction[]): Promise<ResultatDUnLot>;
  /** Les alias de mode : `nomsLus` donne le nom que l'analyse a lu sur la variable de chaque correction. Absent, ils sont sautés `non-pris-en-charge`. */
  structure?(corrections: readonly Correction[], nomsLus: ReadonlyMap<string, string>): Promise<ResultatDEcritureDeStructure>;
  /** Pose le point d'annulation du clic, quand les écritures de structure en laissent le soin à l'orchestrateur. Absent, aucun point n'est posé. */
  pointDAnnulation?(): void;
  selectionner(layers: readonly string[]): Promise<unknown>;
  /** Mène au bloc de règles de ces composants, sur sa page. Absent d'un double de test : rien à montrer. */
  montrerLesRegles?(composants: readonly string[]): Promise<unknown>;
}

/** Ce que les tests remplacent dans les écritures de Figma : l'API des liaisons, qui porte aussi le point d'annulation, et celle de la structure. */
export interface PortsDesEcritures {
  readonly liaisons?: ApiDeLiaisons;
  readonly structure?: Pick<OptionsDeStructure, 'api' | 'stockage' | 'heure' | 'lot'>;
}

/** Les écritures de Figma du domaine. La structure laisse son point d'annulation à l'orchestrateur : un clic, un point. */
export function ecrituresDeFigma(ports: PortsDesEcritures = {}): Ecritures {
  return {
    lot: (corrections) => ecrireLeLot(corrections, {}, ports.liaisons),
    structure: (corrections, nomsLus) => ecrireLaStructure(corrections, { ...ports.structure, nomsLus, sansPointDAnnulation: true }),
    pointDAnnulation: () => poserLePointDAnnulation(ports.liaisons),
    selectionner: (layers) => selectionnerLesLayers(layers, retenirLaSelectionDuPlugin),
    montrerLesRegles: async (composants) => selectionnerLesLayers(await blocsDeReglesDe(composants), (ids) => retenirLaSelectionDuPlugin(ids, true), undefined, { changerDePage: true }),
  };
}

const ECRITURES_DE_FIGMA: Ecritures = ecrituresDeFigma();

/** Tout motif qu'une correction sautée peut porter, sauf `conteneur-reste`, que `resumeDuLot` dit à part. Un motif ajouté sans raison ne compile plus. */
type MotifAvecRaison = Exclude<MotifDeLiaisonSaute | MotifDeReglesSaute | MotifDeStructureSaute, 'conteneur-reste'> | 'analyse-perimee' | 'correction-inconnue' | 'non-pris-en-charge';

/** Pourquoi une correction est sautée, au bout de « car ». Les trois derniers motifs de structure sont des textes provisoires. */
const RAISONS: Readonly<Record<MotifAvecRaison, string>> = {
  'analyse-perimee': 'l’analyse est périmée',
  'correction-inconnue': 'l’analyse ne la contient plus',
  'non-pris-en-charge': 'ce genre de correction n’est pas encore pris en charge',
  'objet-change': 'le composant a changé depuis l’analyse',
  'fait-faux': 'ce que l’analyse avait lu n’est plus vrai',
  'cible-introuvable': 'la variable cible est introuvable',
  'non-ucm': 'le fichier ne déclare plus UCM',
  'sous-instance': 'le layer est dans une instance',
  'maitre-distant': 'le composant vient d’une library',
  'instance-remplie': 'l’instance de règles contient déjà des règles',
  erreur: 'Figma a refusé l’écriture',
  'journal-impossible': 'l’Historique ne peut pas garder de quoi annuler ce changement',
  'deja-la': 'la variable existe déjà',
  'propriete-existante': 'une propriété du composant porte déjà ce nom',
  'existe-divergente': 'une variable de même nom existe avec d’autres valeurs',
  'regles-futures': `une version plus récente d’${NOM_DU_PRODUIT} a rangé des règles dans ce fichier`,
};

const pluriel = (nombre: number): string => (nombre > 1 ? 's' : '');

/** « A », « A et B », « A, B et C ». */
const enumerer = (noms: readonly string[]): string => (noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}`);

/** Ce que le lot a fait aux blocs de règles, une partie par opération : le nombre est celui des blocs, ou des règles réellement écrites. */
function resumeDesRegles(blocs: readonly BlocDeReglesEcrit[]): string[] {
  const deSorte = (sorte: BlocDeReglesEcrit['sorte']): readonly BlocDeReglesEcrit[] => blocs.filter((bloc) => bloc.sorte === sorte);
  const [crees, remplis, ajouts] = [deSorte('cree').length, deSorte('rempli').length, deSorte('ajoute')];
  const remplies = deSorte('regle-remplie').reduce((somme, bloc) => somme + bloc.regles, 0);
  const regles = ajouts.reduce((somme, bloc) => somme + bloc.regles, 0);
  return [
    remplies > 0 ? `${remplies} règle${pluriel(remplies)} remplie${pluriel(remplies)}` : '',
    crees > 0 ? `${crees} bloc${pluriel(crees)} de règles créé${pluriel(crees)}` : '',
    remplis > 0 ? `${remplis} bloc${pluriel(remplis)} de règles rempli${pluriel(remplis)}` : '',
    regles > 0 ? `${regles} règle${pluriel(regles)} ajoutée${pluriel(regles)} ${ajouts.length > 1 ? 'aux blocs' : 'au bloc'} de règles de ${enumerer(ajouts.map(({ nom }) => nom))}` : '',
  ];
}

/**
 * La ligne de réussite : ce qui est écrit, puis les corrections sautées et
 * pourquoi. `8 layers liés, 1 bloc de règles créé` quand rien n'est sauté.
 */
export function resumeDuLot(liaisons: number, blocs: readonly BlocDeReglesEcrit[], sautees: readonly { motif: string; instancesRestantes?: number; cause?: string }[], noms = 0, alias = 0, deliees = 0, calques = 0, expositions = 0, mots = 0, textes = 0): string {
  const ecrit = [
    expositions > 0 ? `${expositions} icône${pluriel(expositions)} exposée${pluriel(expositions)}` : '',
    liaisons > 0 ? `${liaisons} layer${pluriel(liaisons)} lié${pluriel(liaisons)}` : '',
    ...resumeDesRegles(blocs),
    noms > 0 ? `${noms} valeur${pluriel(noms)} de variante renommée${pluriel(noms)}` : '',
    alias > 0 ? `${alias} correction${pluriel(alias)} de structure` : '',
    deliees > 0 ? `${deliees} liaison${pluriel(deliees)} sans effet retirée${pluriel(deliees)}` : '',
    calques > 0 ? `${calques} layer${pluriel(calques)} renommé${pluriel(calques)}` : '',
    mots > 0 ? `${mots} mot${pluriel(mots)} de nom retenu${pluriel(mots)}` : '',
    textes > 0 ? `${textes} propriété${pluriel(textes)} de texte créée${pluriel(textes)}` : '',
  ].filter((morceau) => morceau !== '').join(', ');
  if (sautees.length === 0) return ecrit === '' ? 'Aucune correction écrite' : ecrit;
  const parMotif = new Map<string, number>();
  for (const { motif } of sautees) if (motif !== 'conteneur-reste') parMotif.set(motif, (parMotif.get(motif) ?? 0) + 1);
  const raisons = [...parMotif].map(([motif, nombre]) => `${nombre} car ${RAISONS[motif as MotifAvecRaison] ?? motif}`).join(', ');
  const restes = sautees.filter(({ motif }) => motif === 'conteneur-reste');
  const nombre = restes.reduce((somme, reste) => somme + (reste.instancesRestantes ?? 1), 0);
  const interruption = nombre === 0 ? '' : nombre === 1
    ? ' La création s’est interrompue. Une instance de règles créée pendant la tentative est restée : supprimez-la, puis recommencez.'
    : ` La création s’est interrompue. ${nombre} instances de règles créées pendant la tentative sont restées : supprimez-les, puis recommencez.`;
  // Le message d'une écriture qui a levé suit la raison : sans lui, « Figma a refusé l'écriture » ne dit pas quoi faire.
  const causes = [...new Set(sautees.flatMap(({ cause }) => (cause === undefined ? [] : [cause])))].map((cause) => ` ${cause}`).join('');
  return `${ecrit === '' ? 'Aucune correction écrite' : ecrit}. ${sautees.length} correction${pluriel(sautees.length)} sautée${pluriel(sautees.length)}${raisons ? ` : ${raisons}` : ''}.${causes}${interruption}`;
}

/** Le traitement du domaine sur des écritures données. */
export function traiterAvec(ecritures: Ecritures): Traiter<DemandeDeCorrections> {
  return async (demande, contexte) => {
    if (demande.type === 'selectionner') {
      // Un bloc de règles ne dépend pas de l'analyse affichée.
      if (demande.blocsDeRegles !== undefined) { await ecritures.montrerLesRegles?.(demande.blocsDeRegles); return; }
      const courante = analyseCourante();
      if (courante && courante.sujet === demande.analyse.sujet && courante.generation === demande.analyse.generation) await ecritures.selectionner(demande.layers);
      return;
    }
    if (demande.type === 'servir-de-modele') {
      await servirDeModele(demande, contexte);
      return;
    }
    await appliquer(demande, ecritures, contexte);
  };
}

async function servirDeModele(demande: Extract<DemandeDeCorrections, { type: 'servir-de-modele' }>, contexte: Contexte): Promise<void> {
  const courante = analyseCourante();
  if (!courante || courante.sujet !== demande.analyse.sujet || courante.generation !== demande.analyse.generation) return;
  const place = await prendreLaPlaceDUneEcriture(demande.analyse);
  if ('occupe' in place) {
    contexte.envoyer({ type: 'occupe', analyse: await place.occupe });
    return;
  }
  try {
    const releve = releveDeLAnalyse(demande.analyse);
    const catalogue = catalogueDeLAnalyse(demande.analyse);
    const constats = releve && catalogue ? proposerLaPropagation(releve, catalogue, demande.variant) : [];
    const retenu = retenirLaPropagation(demande.analyse, constats);
    // Les deux C81 qu'un modèle peut porter, couleurs et tailles : la propagation les remplace tous deux.
    const retires = retenu
      ? ['couleurs', 'tailles'].map((sorte) => `C81:${sorte}:${demande.variant}`).filter((id) => constatDeLAnalyse(demande.analyse, id) !== null)
      : [];
    contexte.envoyer({ type: 'modele-propose', analyse: demande.analyse, variant: demande.variant, constats: retenu ? constats : [], retires });
  } finally {
    place.liberer();
  }
}

async function appliquer(demande: Extract<DemandeDeCorrections, { type: 'appliquer-corrections' }>, ecritures: Ecritures, contexte: Contexte): Promise<void> {
  const place = await prendreLaPlaceDUneEcriture(demande.analyse);
  if ('occupe' in place) {
    contexte.envoyer({ type: 'occupe', analyse: await place.occupe });
    return;
  }
  const ids = [...new Set(demande.ids)];
  const sautees: { id: string; motif: string; instancesRestantes?: number }[] = [];
  const compte = Object.fromEntries(SORTES_ECRITES.map((sorte) => [sorte, 0])) as Record<SorteEcrite, number>;
  let calquesRenommes = 0;
  let blocs: readonly BlocDeReglesEcrit[] = [];
  let ecrit = false;
  // Des écritures de structure sont faites et aucun point ne les ferme encore : le lot de liaisons le posera, sinon l'orchestrateur.
  let pointAPoser = false;
  try {
    const connues = correctionsDeLAnalyse(demande.analyse);
    if (connues === null) {
      sautees.push(...ids.map((id) => ({ id, motif: 'analyse-perimee' })));
    } else {
      const aEcrire: Correction[] = [];
      const alias: Correction[] = [];
      const nomsLus = new Map<string, string>();
      for (const id of ids) {
        const correction = connues.get(id);
        const constat = correction?.sorte === 'alias-de-mode' ? constatDeLAnalyse(demande.analyse, id) : null;
        if (!correction) sautees.push({ id, motif: 'correction-inconnue' });
        else if (correction.sorte !== 'alias-de-mode' && estEcrite(correction.sorte)) aEcrire.push(correction);
        // Le C63 d'un token qui vise `brands` par un segment de mode : la correction est exacte (une cible, un sens établi) ; aucun autre alias ne s'écrit d'ici.
        else if (ecritures.structure && correction.sorte === 'alias-de-mode' && constat?.code === 'C63' && typeof constat.faits.variable === 'string') {
          alias.push(correction);
          nomsLus.set(id, constat.faits.variable);
        } else sautees.push({ id, motif: 'non-pris-en-charge' });
      }
      if (alias.length > 0 && ecritures.structure) {
        try {
          const lot = await ecritures.structure(alias, nomsLus);
          compte['alias-de-mode'] += lot.ecrites.length;
          ecrit = lot.ecrites.length > 0;
          pointAPoser = ecrit;
          sautees.push(...lot.sautees);
        } catch {
          // Le lot a pu écrire avant de lever : l'analyse se périme dans tous les cas.
          ecrit = true;
          pointAPoser = true;
          sautees.push(...alias.map(({ id }) => ({ id, motif: 'erreur' })));
        }
      }
      if (aEcrire.length > 0) {
        try {
          const lot = await ecritures.lot(aEcrire);
          for (const id of lot.ecrites) {
            const sorte = connues.get(id)?.sorte;
            if (sorte !== undefined && estEcrite(sorte)) compte[sorte] += 1;
          }
          calquesRenommes += lot.calques ?? 0;
          blocs = lot.blocs ?? [];
          const lotAFerme = lot.ecrites.length > 0 || lot.peutAvoirEcrit === true;
          ecrit = ecrit || lotAFerme;
          // `ecrireLeLot` pose son point dans ces deux cas, après les alias déjà écrits : un seul Ctrl+Z défait tout.
          if (lotAFerme) pointAPoser = false;
          sautees.push(...lot.sautees);
        } catch {
          // Le lot a pu écrire avant de lever : l'analyse se périme dans tous les cas, et son point n'est pas posé.
          ecrit = true;
          pointAPoser = true;
          sautees.push(...aEcrire.map(({ id }) => ({ id, motif: 'erreur' })));
        }
      }
      if (pointAPoser) {
        try {
          ecritures.pointDAnnulation?.();
        } catch {
          // Les écritures sont faites : un point d'annulation refusé ne les retire pas.
        }
      }
    }
    contexte.envoyer({
      type: 'corrections-appliquees',
      analyse: demande.analyse,
      ecrites: compte.liaison + compte.delier + compte.regles + compte['nom-de-valeur'] + compte['nom-de-calque'] + compte['alias-de-mode'] + compte['exposition-instance'] + compte['mot-de-variante'] + compte['texte-modifiable'],
      sautees,
      ...(blocs.length > 0 ? { blocs: blocs.map(({ composant }) => composant) } : {}),
      resume: resumeDuLot(compte.liaison, blocs, sautees, compte['nom-de-valeur'], compte['alias-de-mode'], compte.delier, calquesRenommes, compte['exposition-instance'], compte['mot-de-variante'], compte['texte-modifiable']),
    });
    if (ecrit) perimerApresUneEcriture(contexte);
  } finally {
    place.liberer();
  }
}

export const traiter = traiterAvec(ECRITURES_DE_FIGMA);
