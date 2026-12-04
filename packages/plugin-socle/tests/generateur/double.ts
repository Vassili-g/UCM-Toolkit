/**
 * Le double de Figma d'un document généré, neutre : il ne connaît aucune analyse. Le raccord à l'analyse d'un plugin reste dans ce
 * plugin (`plugin-architect/tests/generateur/analyserDocument.ts`) et se passe au tirage et à la réduction comme fonction de jugement.
 *
 * Les calques sortent de `atelierDeCalques({ recherches: true, permises: ['getSharedPluginData', 'getSharedPluginDataKeys', 'loadAsync', 'on', 'off'] })` : les enfants, les parents, `findAll`, `findOne`, `findChildren` et
 * `findAllWithCriteria` viennent de l'atelier, et `'findAll' in calque` répond vrai pour un calque à enfants. Le double rend ce que le
 * document décrit : une lecture refusée lève à la lecture du champ, `defaultVariant` rend un calque, le maître d'une instance
 * se rend par `getMainComponentAsync`, et un maître absent du document donne `null`. Il le rend dans la forme de Figma
 * (`figmaParDefaut.ts`) : chaque champ que le modèle n'écrit pas prend la valeur que Figma rend, une liaison de rayon ou de contour se
 * lit coin par coin et côté par côté, `variantProperties` vaut `null` hors d'un jeu, et `componentPropertyDefinitions` lève sur un variant.
 *
 * Une prop du modèle qui contient une référence `{ ref: id }` (`ref` de `modele.ts`) se lit comme le ou les calques désignés, les mêmes
 * objets que `calque(id)` : `exposedInstances` s'écrit ainsi. La conversion est paresseuse, une référence peut viser un calque
 * qui n'est pas encore construit. `figma.skipInvisibleInstanceChildren` gouverne les recherches de l'atelier. Chaque `loadAsync` et
 * chaque `on` ou `off` se range dans `chargements` et `ecouteurs`, dans l'ordre des appels.
 * Le marqueur `mixte()` du modèle devient le même symbole `figma.mixed` dans les champs et les segments de texte.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les doubles de Figma dépassent les types du plugin */
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { atelierDeCalques, collectionFigma, enLectureSeule, portDeTest, variableFigma } from './atelierDeCalques';
import { champsDeFigma, liaisonsDeFigma, peintureDeFigma, STYLE_DE_TEXTE } from './figmaParDefaut';
import { estMixte } from './modele';
import type { DocumentGenere } from './types';

const estUneReference = (v: any): v is { ref: string } => !!v && typeof v === 'object' && !Array.isArray(v) && typeof v.ref === 'string' && Object.keys(v).length === 1;
const contientUneValeurFigma = (v: any): boolean => estUneReference(v) || estMixte(v) || (Array.isArray(v) ? v.some(contientUneValeurFigma) : !!v && typeof v === 'object' && Object.values(v).some(contientUneValeurFigma));

/**
 * Figma rend dans `boundVariables.fills` et `boundVariables.strokes` les alias des peintures liées d'un calque, en plus des liaisons de
 * champ. Le moteur décide de décrire les enfants d'un cadre sur ces alias (`carriesContractInformation`) : sans eux, un cadre qui ne
 * contient qu'un fond lié restait une feuille ici et ouvrait ses enfants dans Figma. Un calque sous style de peinture ne les porte pas.
 */
function avecLesPeinturesLiees(props: Record<string, any>): Record<string, any> {
  const liaisons: Record<string, any> = { ...(props.boundVariables ?? {}) };
  for (const [champ, style] of [['fills', 'fillStyleId'], ['strokes', 'strokeStyleId']] as const) {
    if (props[style] || liaisons[champ] !== undefined || !Array.isArray(props[champ])) continue;
    const alias = props[champ].map((p: any) => p?.boundVariables?.color).filter((a: any) => a?.type === 'VARIABLE_ALIAS');
    if (alias.length) liaisons[champ] = alias;
  }
  return liaisons;
}

export function doubleDuDocument(doc: DocumentGenere) {
  const mixed = Symbol('mixed');
  const atelier = atelierDeCalques({ recherches: true, permises: ['getSharedPluginData', 'getSharedPluginDataKeys', 'loadAsync', 'on', 'off'], ignorerLesInvisibles: () => figma.skipInvisibleInstanceChildren === true });
  const chargements: string[] = [];
  const ecouteurs: { noeud: string; evenement: string; action: 'on' | 'off' }[] = [];
  const actifs: { noeud: string; evenement: string; action: (...a: any[]) => void }[] = [];
  const donnees = new Map(doc.noeuds.map((n) => [n.id, n]));
  const construits = new Map<string, any>();
  const refusee = (id: string, champ: string) => doc.refus?.lectures?.some((x) => x.noeud === id && x.champ === champ) ?? false;
  const resoudre = (v: any): any => estMixte(v) ? mixed : estUneReference(v) ? calque(v.ref) : Array.isArray(v) ? v.map(resoudre) : !!v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resoudre(x)])) : v;
  /** Un calque sous un composant ou une instance, ou un composant lui-même. */
  const dansUnComposant = (n: { type: string; parent: string | null }): boolean => {
    for (let x: any = n; x; x = x.parent ? donnees.get(x.parent) : undefined) if (['COMPONENT', 'COMPONENT_SET', 'INSTANCE'].includes(x.type)) return true;
    return false;
  };
  const calque = (id: string): any => {
    const connu = construits.get(id);
    if (connu) return connu;
    const n = donnees.get(id);
    if (!n) throw new Error(`noeud absent ${id}`);
    const enfants = n.children.map(calque);
    const champs: Record<string, any> = { ...n.props, name: n.name };
    delete champs.segments;
    if (n.type === 'COMPONENT') delete champs.exposedInstances;
    champs.boundVariables = liaisonsDeFigma(n.type, avecLesPeinturesLiees(n.props));
    for (const champ of ['fills', 'strokes']) {
      if (Array.isArray(n.props[champ]) && !contientUneValeurFigma(n.props[champ])) champs[champ] = n.props[champ].map(peintureDeFigma);
    }
    for (const [cle, valeur] of Object.entries(champsDeFigma(n, dansUnComposant(n), mixed))) {
      Object.defineProperty(champs, cle, { enumerable: true, configurable: true, get: () => (valeur && typeof valeur === 'object' ? structuredClone(valeur) : valeur) });
    }
    const jeuDuMaitre = (id: string | undefined) => donnees.get(donnees.get(id ?? '')?.parent ?? '')?.type === 'COMPONENT_SET';
    if (n.type === 'COMPONENT' && !jeuDuMaitre(n.id)) champs.variantProperties = null;
    if (n.type === 'INSTANCE' && n.main && donnees.has(n.main) && !jeuDuMaitre(n.main)) champs.variantProperties = null;
    if (n.type === 'COMPONENT' && jeuDuMaitre(n.id)) {
      Object.defineProperty(champs, 'componentPropertyDefinitions', { enumerable: true, configurable: true, get: () => { throw new Error('in get_componentPropertyDefinitions: Can only get component property definitions of a component set or non-variant component'); } });
    }
    if (n.type === 'TEXT' || n.type === 'TEXT_PATH') {
      if (n.type === 'TEXT' && n.props.textAutoResize !== undefined) {
        const mode = n.props.textAutoResize;
        if (mode !== 'HEIGHT') Object.defineProperty(champs, 'layoutSizingHorizontal', { enumerable: true, configurable: true, value: mode === 'WIDTH_AND_HEIGHT' ? 'HUG' : 'FIXED' });
        Object.defineProperty(champs, 'layoutSizingVertical', { enumerable: true, configurable: true, value: mode === 'WIDTH_AND_HEIGHT' || mode === 'HEIGHT' ? 'HUG' : 'FIXED' });
      }
      champs.getStyledTextSegments = (demandes: string[]) => (n.props.segments ?? []).map((p: any) => Object.fromEntries(['start', 'end', ...demandes].map((k) => [k, resoudre(p[k])])));
    }
    if (n.main) champs.getMainComponentAsync = async () => (donnees.has(n.main!) ? calque(n.main!) : null);
    if (n.type === 'DOCUMENT') Object.assign(champs, { documentColorProfile: 'SRGB', fileKey: 'prototype' });
    Object.assign(champs, {
      getSharedPluginData: (espace: string, cle: string) => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(true) : ''),
      getSharedPluginDataKeys: () => [],
      loadAsync: async () => { chargements.push(id); },
      on: (evenement: string, action: (...a: any[]) => void) => { ecouteurs.push({ noeud: id, evenement, action: 'on' }); actifs.push({ noeud: id, evenement, action }); },
      off: (evenement: string, action: (...a: any[]) => void) => {
        ecouteurs.push({ noeud: id, evenement, action: 'off' });
        const rang = actifs.findIndex((x) => x.noeud === id && x.evenement === evenement && x.action === action);
        if (rang >= 0) actifs.splice(rang, 1);
      },
    });
    for (const [cle, valeur] of Object.entries(n.props)) {
      if (n.type === 'COMPONENT' && cle === 'exposedInstances') continue;
      if (!contientUneValeurFigma(valeur)) continue;
      let rendu: any;
      Object.defineProperty(champs, cle, { enumerable: true, configurable: true, get: () => (rendu ??= resoudre(valeur)) });
    }
    if (typeof n.props.defaultVariant === 'string') Object.defineProperty(champs, 'defaultVariant', { enumerable: true, configurable: true, get: () => calque(n.props.defaultVariant) });
    if (n.type === 'PAGE') Object.defineProperty(champs, 'selection', { enumerable: true, configurable: true, get: () => doc.selection.map(calque) });
    for (const champ of Object.keys(champs)) {
      if (refusee(id, champ)) Object.defineProperty(champs, champ, { enumerable: true, configurable: true, get: () => { throw new Error(`Lecture refusée ${id}.${champ}`); } });
    }
    const construit = atelier.calque(id, n.type, champs, enfants);
    construits.set(id, construit);
    return construit;
  };
  for (const n of doc.noeuds.filter((x) => x.parent === null)) calque(n.id);
  for (const s of doc.styles) atelier.styleDeTexte(s.id, s.name, s.props.boundVariables ?? {}, { ...(s.type === 'TEXT' ? STYLE_DE_TEXTE : {}), type: s.type, ...s.props });

  const collections = doc.collections.map((c) => ({ ...collectionFigma(c.id, c.name, [], c.variableIds, c.remote), ...c }));
  const variables = doc.variables.map((v) => ({ ...variableFigma(v.id, v.variableCollectionId, v.name, v.resolvedType, v.valuesByMode, v.remote), ...v }));
  const { port } = portDeTest(collections.filter((c) => !c.remote), variables.filter((v) => !v.remote), variables.filter((v) => v.remote), collections.filter((c) => c.remote), { refusees: new Set(doc.refus?.variables ?? []) });
  // Les délais artificiels du port de test ne font pas partie du coût d'Architect.
  const lecteurs = {
    ...port,
    getVariableByIdAsync: async (id: string) => {
      if (doc.refus?.variables?.includes(id)) throw new Error(`Variable refusée ${id}`);
      const v = variables.find((x) => x.id === id);
      return v ? enLectureSeule(v) : null;
    },
    getVariableCollectionByIdAsync: async (id: string) => {
      if (doc.refus?.collections?.includes(id)) throw new Error(`Collection refusée ${id}`);
      const c = collections.find((x) => x.id === id);
      return c ? enLectureSeule(c) : null;
    },
  };
  const p = atelier.port(lecteurs as any, doc.selection.map(calque));
  const figma: any = {
    root: calque(doc.noeuds.find((n) => n.type === 'DOCUMENT')!.id),
    currentPage: calque(doc.page),
    mixed,
    skipInvisibleInstanceChildren: false,
    variables: lecteurs,
    fileKey: 'prototype',
    getNodeByIdAsync: async (id: string) => {
      if (doc.refus?.recherches?.includes(id)) throw new Error(`Recherche refusée ${id}`);
      return donnees.has(id) ? calque(id) : null;
    },
    getStyleByIdAsync: p.getStyleByIdAsync,
    clientStorage: { getAsync: async () => undefined },
    teamLibrary: { getAvailableLibraryVariableCollectionsAsync: async () => [] },
  };
  /** Rend les écouteurs que le code a posés et pas retirés, comme Figma le ferait à un changement : `emettre('page', 'nodechange')`. */
  const emettre = (noeud: string, evenement: string) => { for (const x of [...actifs]) if (x.noeud === noeud && x.evenement === evenement) x.action({}); };
  return { figma, journal: atelier.journal, calque, chargements, ecouteurs, emettre };
}

export interface ResultatDAnalyse {
  statut: string;
  constats: any[];
  releve: any;
  catalogue: any;
  lecture: any;
  causes: any;
  dureeMs: number;
  journal: string[];
}

/** La fonction de jugement qu'un plugin fournit : l'analyse complète d'un document généré. */
export type Analyseur = (doc: DocumentGenere) => Promise<ResultatDAnalyse>;
