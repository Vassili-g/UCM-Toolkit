/**
 * Un fichier Figma pour la marque du sceau (P34, lots 3.5 et 3.7) : une page, le jeu de variants de `BaliseAction` (`jeu`) posé sous elle ou sous
 * une section ou un cadre, et de quoi créer le témoin (`createFrame`, `createText`, `createEllipse`, `createRectangle`,
 * `createNodeFromSvg`, `loadFontAsync`). Un nœud créé reste hors de la page jusqu'à son rattachement : `orphelins` rend ceux qu'une pose
 * abandonnée n'a ni rattachés ni retirés. La racine range la déclaration et les
 * clés d'Ignorer, comme `fichierDeTest`. Chaque écriture entre dans `journal` ; `evenements` garde ce que `nodechange` rapporterait : un
 * `CREATE` par nœud rattaché, un `DELETE` par nœud retiré de la page (et par descendant), un `PROPERTY_CHANGE` de `pluginData` par donnée
 * partagée écrite sur un nœud rattaché. Les doubles imitent
 * deux règles de Figma : un texte refuse `characters` tant que sa police n'est pas chargée, et la relaunch data ne produit aucun événement
 * (la doc n'en documente pas).
 */
import fs from 'node:fs';
import path from 'node:path';

import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';

import { CLE_DU_TEMOIN } from '../../src/ecriture/marque-du-sceau';
import type { Rangement } from '../../src/sandbox/sceau';
import { rangementDuSceauDeFigma } from '../../src/sandbox/sceau';
import { fichierDeTest, type OptionsDuFichier } from './sceauDeTest';

/** Le SVG que le build embarque : les tests le lisent au même endroit que `scripts/build-code.cjs`. */
export const SVG_DU_LOGO = fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '..', 'docs', 'marque', 'logos', 'ucm-token-explorer.svg'), 'utf8');
(globalThis as Record<string, unknown>).__SVG_DU_LOGO_DE_LA_MARQUE__ = SVG_DU_LOGO;

export interface OptionsDeLaMarque extends OptionsDuFichier {
  /** Le type de nœud dont la création lève : le cadre, un texte, l'ellipse, le rectangle ou le nœud du SVG. */
  readonly refuserLaCreationDe?: 'FRAME' | 'TEXT' | 'ELLIPSE' | 'RECTANGLE' | 'SVG';
  /** Le rattachement d'un témoin à son parent lève. */
  readonly refuserLeRattachement?: boolean;
  /** Toute écriture sur le composant lève. */
  readonly refuserLeSceau?: boolean;
  readonly refuserLaCreation?: boolean;
  readonly refuserLaRelance?: boolean;
  readonly refuserLaPolice?: boolean;
  /** Le parent du jeu : la page (défaut), une section, ou un cadre en mise en page automatique. */
  readonly parentDuJeu?: 'page' | 'section' | 'cadre-automatique';
}

export interface Peinture { readonly type: 'SOLID'; readonly color: { readonly r: number; readonly g: number; readonly b: number } }

export interface NoeudDouble {
  id: string;
  type: string;
  name: string;
  parent: NoeudDouble | null;
  children: NoeudDouble[];
  x: number;
  y: number;
  width: number;
  height: number;
  locked: boolean;
  removed: boolean;
  fills: Peinture[];
  [cle: string]: any;
}

const POLICES_CHARGEES = new Set<string>();

export function figmaDeLaMarque(options: OptionsDeLaMarque = {}) {
  const base = fichierDeTest(options);
  const journal: string[] = [];
  const evenements: any[] = [];
  const polices = new Set<string>();
  const crees: NoeudDouble[] = [];
  let compteur = 0;

  const donnees = (noeud: NoeudDouble): Map<string, string> => noeud.donnees as Map<string, string>;
  const rattache = (noeud: NoeudDouble): boolean => { for (let courant: NoeudDouble | null = noeud; courant; courant = courant.parent) if (courant.type === 'PAGE') return true; return false; };

  function nouveau(type: string, id: string, extra: Partial<NoeudDouble> = {}): NoeudDouble {
    const noeud: NoeudDouble = {
      id, type, name: type, parent: null, children: [], x: 0, y: 0, width: 100, height: 100, locked: false, removed: false, fills: [],
      donnees: new Map<string, string>(), relance: {} as Record<string, string>, ...extra,
    };
    if (type !== 'PAGE' && id !== 'jeu' && !id.startsWith('cadre-auto') && id !== 'section') crees.push(noeud);
    noeud.getSharedPluginData = (espace: string, cle: string) => donnees(noeud).get(`${espace}/${cle}`) ?? '';
    noeud.setSharedPluginData = (espace: string, cle: string, valeur: string) => {
      if (noeud === jeu && options.refuserLeSceau) throw new Error('Figma refuse');
      journal.push(`donnee:${noeud.id}:${espace}/${cle}`);
      donnees(noeud).set(`${espace}/${cle}`, valeur);
      if (rattache(noeud)) evenements.push({ type: 'PROPERTY_CHANGE', id: noeud.id, node: noeud, properties: ['pluginData'] });
    };
    noeud.setRelaunchData = (donneesDeRelance: Record<string, string>) => {
      if (options.refuserLaRelance) throw new Error('Figma refuse la relance');
      journal.push(`relance:${noeud.id}`);
      noeud.relance = { ...donneesDeRelance };
    };
    noeud.getRelaunchData = () => ({ ...noeud.relance });
    noeud.remove = () => {
      journal.push(`supprimer:${noeud.id}`);
      if (noeud.parent) noeud.parent.children = noeud.parent.children.filter((enfant) => enfant !== noeud);
      // Figma envoie un événement `DELETE` pour le nœud retiré et pour chacun de ses descendants, et seulement s'il était sur la page.
      const etaitRattache = rattache(noeud);
      const retirer = (courant: NoeudDouble): void => {
        courant.removed = true;
        if (etaitRattache) evenements.push({ type: 'DELETE', id: courant.id, node: { id: courant.id, removed: true } });
        courant.children.forEach(retirer);
      };
      retirer(noeud);
      noeud.parent = null;
    };
    noeud.appendChild = (enfant: NoeudDouble) => {
      if (noeud.type === 'COMPONENT_SET') throw new Error('Un jeu de variants ne reçoit pas de calque');
      if (options.refuserLeRattachement && enfant.getSharedPluginData?.(ESPACE_ARCHITECT, CLE_DU_TEMOIN)) throw new Error('Figma refuse de rattacher le témoin');
      enfant.parent = noeud;
      noeud.children.push(enfant);
      journal.push(`rattacher:${enfant.id}:${noeud.id}`);
      if (rattache(enfant)) {
        const annoncer = (courant: NoeudDouble): void => { evenements.push({ type: 'CREATE', id: courant.id, node: courant }); courant.children.forEach(annoncer); };
        annoncer(enfant);
      }
    };
    noeud.findAll = (filtre: (n: NoeudDouble) => boolean) => descendants(noeud).filter(filtre);
    noeud.findAllWithCriteria = (criteres: { types?: string[]; sharedPluginData?: { namespace: string; keys?: string[] } }) => descendants(noeud).filter((n) =>
      (!criteres.types || criteres.types.includes(n.type))
      && (!criteres.sharedPluginData || (criteres.sharedPluginData.keys ?? []).some((cle) => donnees(n).has(`${criteres.sharedPluginData!.namespace}/${cle}`))));
    noeud.resize = (largeur: number, hauteur: number) => { noeud.width = largeur; noeud.height = hauteur; };
    return noeud;
  }

  const descendants = (noeud: NoeudDouble): NoeudDouble[] => noeud.children.flatMap((enfant) => [enfant, ...descendants(enfant)]);

  const page = nouveau('PAGE', 'page', { name: 'Composants' });
  page.loadAsync = async () => {};
  let parentDuJeu: NoeudDouble = page;
  if (options.parentDuJeu === 'section') {
    parentDuJeu = nouveau('SECTION', 'section');
    parentDuJeu.parent = page; page.children.push(parentDuJeu);
  } else if (options.parentDuJeu === 'cadre-automatique') {
    parentDuJeu = nouveau('FRAME', 'cadre-auto', { layoutMode: 'VERTICAL' });
    parentDuJeu.parent = page; page.children.push(parentDuJeu);
  }
  // L'identifiant est celui du jeu de `BaliseAction` (`calqueDe(doc, 'jeu')`) : l'analyse le donne à la pose.
  const jeu = nouveau('COMPONENT_SET', 'jeu', { name: 'BaliseAction', x: 400, y: 300, width: 320, height: 120 });
  jeu.parent = parentDuJeu; parentDuJeu.children.push(jeu);

  const api = {
    root: base.api.root,
    async getNodeByIdAsync(id: string) {
      base.demandes.push(id);
      return options.introuvable || id !== jeu.id ? null : jeu;
    },
    createFrame() {
      if (options.refuserLaCreation || options.refuserLaCreationDe === 'FRAME') throw new Error('Figma refuse de créer un cadre');
      journal.push('creer:FRAME');
      return nouveau('FRAME', `temoin-${compteur++}`);
    },
    createEllipse() {
      if (options.refuserLaCreationDe === 'ELLIPSE') throw new Error('Figma refuse de créer une ellipse');
      journal.push('creer:ELLIPSE');
      return nouveau('ELLIPSE', `ellipse-${compteur++}`);
    },
    createRectangle() {
      if (options.refuserLaCreationDe === 'RECTANGLE') throw new Error('Figma refuse de créer un rectangle');
      journal.push('creer:RECTANGLE');
      return nouveau('RECTANGLE', `rectangle-${compteur++}`);
    },
    createNodeFromSvg(svg: string) {
      if (options.refuserLaCreationDe === 'SVG') throw new Error('Figma refuse le SVG');
      journal.push('creer:SVG');
      // Comme Figma : le cadre importé prend les attributs `width` et `height` de la balise racine.
      const racineSvg = /<svg\b[^>]*>/.exec(svg)?.[0] ?? '';
      const largeur = Number(/\swidth="([\d.]+)"/.exec(racineSvg)?.[1] ?? 100);
      const hauteur = Number(/\sheight="([\d.]+)"/.exec(racineSvg)?.[1] ?? 100);
      return nouveau('FRAME', `logo-${compteur++}`, { svg, width: largeur, height: hauteur, tailleALImport: { largeur, hauteur } });
    },
    createText() {
      if (options.refuserLaCreationDe === 'TEXT') throw new Error('Figma refuse de créer un texte');
      journal.push('creer:TEXT');
      const texte = nouveau('TEXT', `texte-${compteur++}`, { fontName: { family: 'Inter', style: 'Regular' }, fontSize: 12 });
      let caracteres = '';
      Object.defineProperty(texte, 'characters', {
        get: () => caracteres,
        set: (valeur: string) => {
          if (!polices.has(`${texte.fontName.family}/${texte.fontName.style}`)) throw new Error(`Police non chargée : ${texte.fontName.family} ${texte.fontName.style}`);
          journal.push(`texte:${texte.id}`);
          caracteres = valeur;
          texte.name = valeur;
        },
      });
      return texte;
    },
    async loadFontAsync(police: { family: string; style: string }) {
      if (options.refuserLaPolice) throw new Error('Police introuvable');
      polices.add(`${police.family}/${police.style}`);
      POLICES_CHARGEES.add(`${police.family}/${police.style}`);
    },
  };

  // Chaque lecture de l'horloge avance d'une seconde : une date réécrite se distingue de celle qui est gardée. Midi, heure de Greenwich : le même jour dans presque tous les fuseaux.
  let secondes = 0;
  const maintenant = () => new Date(Date.UTC(2026, 11, 8, 12, 0, secondes++)).toISOString();

  return {
    api,
    page,
    jeu,
    journal,
    evenements,
    /** Les cadres de la page qui portent la donnée du témoin, quel que soit leur nom. */
    temoins: () => descendants(page).filter((n) => n.type === 'FRAME' && donnees(n).has(`${ESPACE_ARCHITECT}/${CLE_DU_TEMOIN}`)),
    /** Les nœuds créés que ni la page ni un retrait n'ont repris : ce que Figma laisserait traîner sur la page. */
    orphelins: () => crees.filter((n) => !n.removed && !rattache(n)),
    /** Les écritures de la marque : tout ce que le journal garde sauf la donnée du sceau. */
    ecrituresDeLaMarque: () => journal.filter((ligne) => !ligne.startsWith(`donnee:jeu:${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.sceauValidation}`)),
    rangerLesIgnores: base.rangerLesIgnores,
    /** Le sceau écrit sur le jeu, ou `''`. */
    sceau: () => donnees(jeu).get(`${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.sceauValidation}`) ?? '',
    rangement: (): Rangement => rangementDuSceauDeFigma(api as never, maintenant),
    racineDuFichier: base,
  };
}

export type FigmaDeLaMarque = ReturnType<typeof figmaDeLaMarque>;
