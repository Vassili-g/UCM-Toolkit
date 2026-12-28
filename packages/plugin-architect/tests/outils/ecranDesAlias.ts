/** Le mode Tokens d'un fichier en structure libre, monté sur le DOM de test : les cartes d'alias, ce que l'écran envoie, et le sandbox qui répond. */
import { controlerLesAliasAttendus, controlerLesModesCroises, controlerLesPairesDeGroupes, poserLesEffetsDAlias, type CatalogueDeReference, type ChoixDePaire, type Constat, type DossierDeComposants, type RegleDAlias } from '@ucm-kit/core/controles';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';

import { comme, type ElementDeTest } from '../../../plugin-socle/tests/aides/domDeTest';
import { lireLesIgnores } from '../../src/ecriture/ignores';
import { creerPortDeRegles } from '../../src/ecriture/noms';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure } from '../../src/ecriture/structure';
import type { PluginMessage } from '../../src/messages';
import type { DemandeDeStructure } from '../../src/messages/structure';
import type { Contexte } from '../../src/sandbox/contexte';
import { oublierLaLectureGardee, rangementDeFigma, traiterAvec, type Acces } from '../../src/sandbox/structure';
import { monterStructure } from '../../src/ui/structure';
import { indexer } from '../../src/indexation';
import { FORMAT_DU_RELEVE } from '../../src/modele';
import type { AccesAuTableau } from '../../src/ui/tokens/lienVersLeTableau';
import type { Noms } from '../../src/ui/structure/lecture';
import type { Coquille } from '../../src/ui/nomenclature/coquille';
import { SANS_RENOMMAGES } from '../../src/ui/tokens/cochage';
import { monterLePanneauDesTokens } from '../../src/ui/tokens/panneau';
import { atelierDEcriture } from '../figmaDeTest';
import { accesDeStructure } from './accesDeStructure';

/** Les constats d'alias du catalogue, avec ce que chaque correction change à l'écran, comme `controlerHorsUcm` les rend. */
export function constatsDAlias(catalogue: CatalogueDeReference, regles: readonly RegleDAlias[], paires: readonly ChoixDePaire[] = [], dossiers: readonly DossierDeComposants[] = []): Constat[] {
  const constats = [...controlerLesModesCroises(catalogue), ...controlerLesAliasAttendus(catalogue, regles), ...controlerLesPairesDeGroupes(catalogue, paires)];
  poserLesEffetsDAlias(catalogue, constats, dossiers, undefined, paires);
  return constats;
}

export const nomsDuCatalogue = (catalogue: CatalogueDeReference): Noms => {
  const collections = new Map(catalogue.collections.map(({ cle, nom }) => [cle, nom]));
  const nomDe = (variable: CatalogueDeReference['variables'][number]): string => `${collections.get(variable.collection)}/${variable.nom}`;
  return {
    nom: (cle) => { const lue = catalogue.variables.find((variable) => variable.cle === cle); return lue ? nomDe(lue) : null; },
    cle: (nom) => catalogue.variables.find((variable) => nomDe(variable) === nom)?.cle ?? null,
  };
};

/** Le tableau de l'explorateur sur les variables de ce catalogue : la carte y lit les variables à choisir. Aucune carte n'y ouvre de vue. */
const tableauDuCatalogue = ({ collections, variables }: CatalogueDeReference): AccesAuTableau => {
  const index = indexer({
    format: FORMAT_DU_RELEVE, revision: 1, fichier: '', luA: 0, manquees: [], capacites: {} as never,
    collections: collections.map(({ cle, nom, modes }) => ({ id: cle, nom, modes: modes.map((mode) => ({ id: mode.id, nom: mode.nom })), modeParDefaut: modes[0].id, variables: variables.filter(({ collection }) => collection === cle).map((variable) => variable.cle) })) as never,
    variables: variables.map(({ cle, nom, collection, type, valeurs }) => ({
      id: cle, cle, nom, collection, type, valeurs: Object.fromEntries(Object.entries(valeurs ?? {}).map(([mode, entree]) => [mode, 'alias' in entree ? { nature: 'alias', cible: entree.alias } : { nature: 'couleur', couleur: entree.valeur }])),
    })) as never,
  });
  return { index: () => index, lien: { action: () => null, basculer() {}, completer() {}, ouverte: () => null, surChangement: () => () => {}, surNouveauReleve: () => () => {} } };
};

export type MessageDeStructure = Extract<PluginMessage, { type: 'structure' }>;

export function ecranDesTokens(message: Pick<MessageDeStructure, 'constats'> & Partial<MessageDeStructure>, noms: Noms, envoyer: (demande: DemandeDeStructure) => void = () => {}, tableau?: AccesAuTableau) {
  const element = (): HTMLElement => document.createElement('div');
  const racine = element();
  const tokens = monterLePanneauDesTokens({ racine, nomenclature: { questions: element(), renommages: element(), remises: element() }, auChangement() {} });
  const envoyes: DemandeDeStructure[] = [];
  /** Faux pour la première demande : son message est déjà donné. */
  let relie = false;
  const structure = monterStructure({ pied: element(), tokens, renommages: () => SANS_RENOMMAGES } as unknown as Coquille,
    { envoyer: (demande) => { envoyes.push(demande); if (relie) envoyer(demande); }, noms, horsUcm: () => true, ...(tableau ? { tableau } : {}) });
  structure.demander();
  const recevoir = (suivant: Pick<MessageDeStructure, 'constats'> & Partial<MessageDeStructure>): void => structure.recevoir({
    type: 'structure', demande: 1, corrections: suivant.constats.flatMap(({ correction, corrections }) => [...(correction ? [correction] : []), ...(corrections ?? [])]),
    ignores: { constats: [], roles: [] }, ...suivant,
  });
  recevoir(message);
  envoyes.length = 0;
  relie = true;
  const hote = (categorie: Parameters<typeof tokens.hote>[0]): ElementDeTest => comme(tokens.hote(categorie));
  const bouton = (dans: ElementDeTest, texte: string): ElementDeTest => {
    const trouve = dans.querySelectorAll('button').find((candidat) => candidat.textContent === texte);
    if (!trouve) throw new Error(`Aucun bouton « ${texte} » parmi ${dans.querySelectorAll('button').map((candidat) => candidat.textContent).join(', ')}`);
    return trouve;
  };
  return {
    racine: comme(racine), tokens, structure, envoyes, recevoir, hote, bouton,
    cartes: (categorie: Parameters<typeof tokens.hote>[0] = 'alias'): ElementDeTest[] => hote(categorie).querySelectorAll('.carte-constat'),
    /** Choisit la réponse dont le texte est celui-ci. */
    repondre(carte: ElementDeTest, texte: string): void {
      const reponse = carte.querySelectorAll('.carte-constat-reponse').find((candidate) => candidate.textContent.includes(texte));
      const choix = reponse?.querySelector('input');
      if (!choix) throw new Error(`Aucune réponse « ${texte} »`);
      choix.checked = true;
      choix.dispatchEvent(new Event('change', { bubbles: true }));
    },
    appliquer: (): void => comme(tokens.pied).querySelectorAll('button').find((candidat) => candidat.classList.contains('btn-primary'))!.clic(),
  };
}

/** Le fichier Figma de ce catalogue : ses variables s'écrivent (`atelier`), et `relire` rend le catalogue après les écritures. Un mode y a l'identifiant du double de Figma, `collection:nom`. */
export function fichierDuCatalogue(recu: CatalogueDeReference, declaration = '') {
  const idDuMode = (collection: string, mode: string): string => `${collection}:${recu.collections.find(({ cle }) => cle === collection)!.modes.find(({ id }) => id === mode)!.nom}`;
  const catalogue: CatalogueDeReference = {
    ...recu, collections: recu.collections.map((collection) => ({ ...collection, modes: collection.modes.map(({ id, nom }) => ({ id: idDuMode(collection.cle, id), nom })) })),
    variables: recu.variables.map((variable) => ({ ...variable, valeurs: Object.fromEntries(Object.entries(variable.valeurs ?? {}).map(([mode, entree]) => [idDuMode(variable.collection, mode), entree])) })),
  };
  const atelier = atelierDEcriture({
    declaration, collections: catalogue.collections.map(({ cle, nom, modes }) => ({ id: cle, name: nom, modes: modes.map((mode) => mode.nom) })),
    locales: catalogue.variables.map((variable) => ({
      id: `V:${variable.cle}`, key: variable.cle, name: variable.nom, collection: variable.collection,
      valuesByMode: Object.fromEntries(Object.entries(variable.valeurs ?? {}).map(([mode, entree]) => [mode, 'alias' in entree ? { type: 'VARIABLE_ALIAS', id: `V:${entree.alias}` } : entree.valeur])),
    })),
  });
  const relire = (): CatalogueDeReference => ({
    ...catalogue,
    variables: catalogue.variables.map((variable) => ({
      ...variable, valeurs: Object.fromEntries(Object.entries(atelier.variable(`V:${variable.cle}`)!.valuesByMode ?? {}).map(([mode, valeur]) => {
        const lien = (valeur as { type?: string; id?: string }).type === 'VARIABLE_ALIAS' ? (valeur as { id: string }).id.slice(2) : undefined;
        return [mode, lien === undefined ? { valeur: valeur as { r: number; g: number; b: number; a: number } } : { alias: lien }];
      })),
    })),
  });
  return { atelier, relire };
}

/** L'écran relié au vrai domaine `structure` du sandbox, sur un fichier qui s'écrit. Chaque réponse du sandbox revient à l'écran. */
export async function modeTokensDuFichier(catalogue: CatalogueDeReference, options: { regles?: readonly RegleDAlias[]; paires?: readonly ChoixDePaire[]; dossiers?: readonly DossierDeComposants[]; acces?: Partial<Acces> } = {}) {
  oublierLaLectureGardee();
  const { atelier, relire } = fichierDuCatalogue(catalogue);
  const api = atelier.api as unknown as PluginAPI;
  if (options.regles) api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.reglesDAlias, JSON.stringify(options.regles));
  const ecriture = { api: atelier.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(api) };
  let paires = [...(options.paires ?? [])];
  let dossiers: readonly DossierDeComposants[] | null = options.dossiers ?? null;
  let lectures = 0;
  const acces = accesDeStructure({
    horsUcm: () => true, catalogueLibre: async () => { lectures += 1; return relire(); }, reglesDAlias: () => options.regles ?? [], choixDePaires: () => paires,
    garderUnEcart: (_contexte, { exception }) => { paires = paires.map((paire) => ({ ...paire, exceptions: [...paire.exceptions, exception] })); return true; },
    ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { ...ecriture, nomsLus }),
    dossiersDeComposants: () => dossiers, rangerLesDossiers: (_contexte, suivants) => { dossiers = suivants; return true; },
    rangement: () => rangementDeFigma(api as never), reglages: async () => ({ ecriture: null, cles: lireLesIgnores(api as never) }),
    ...options.acces,
  });
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma: api, envoyer: (message) => messages.push(message), surveillerLeDocument: () => {} };
  const traiter = traiterAvec(acces);
  const enCours: Promise<unknown>[] = [];
  const derniere = (): MessageDeStructure => messages.filter((message): message is MessageDeStructure => message.type === 'structure').at(-1)!;
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const ecran = ecranDesTokens(derniere(), nomsDuCatalogue(catalogue), (demande) => { enCours.push(traiter(demande, contexte)); }, tableauDuCatalogue(catalogue));
  let recus = messages.length;
  /** Attend le sandbox, puis rend à l'écran ses réponses dans l'ordre. */
  async function repartir(): Promise<void> {
    while (enCours.length > 0) await enCours.shift();
    for (; recus < messages.length; recus += 1) {
      const message = messages[recus];
      if (message.type === 'structure' || message.type === 'structure-appliquee') ecran.structure.recevoir(message as never);
    }
    if (enCours.length > 0) await repartir();
  }
  return {
    ...ecran, api, atelier, messages, derniere, repartir, traiter: (demande: DemandeDeStructure) => traiter(demande, contexte),
    exceptions: () => paires.flatMap((paire) => paire.exceptions), lectures: () => lectures,
    /** La variable que celle-ci cite dans le mode de ce nom ; `undefined` pour une valeur saisie. */
    lien: (cle: string, mode: string) => { const lue = atelier.variable(`V:${cle}`)!; return (lue.valuesByMode[`${catalogue.variables.find((variable) => variable.cle === cle)!.collection}:${mode}`] as { id?: string }).id?.slice(2); },
    annuler: () => annulerLeDernierLotDeStructure(ecriture),
  };
}
