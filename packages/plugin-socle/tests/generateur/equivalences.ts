/**
 * Les équivalences de projection : ce que le contrat dit autrement que le dessin, sans rien perdre. Le modèle de vérité (`verite.ts`)
 * décrit le dessin et la convention d'UCM ; il passe par cette liste chaque fois qu'il écrit une chose que le contrat projette
 * à sa façon. Une équivalence n'est pas une perte : le contrat porte la même information, sous une autre forme, et FORMAT.md la fonde.
 *
 * Chaque entrée de `EQUIVALENCES` nomme une fonction de `Projection` et cite la section de FORMAT.md qui la fonde. Une règle sans
 * section qui la fonde ne s'ajoute pas ici ; son écart reste visible au comparateur.
 *
 * Borne : l'équivalence `enveloppeDeTailleEnCadre` est tombée avec le contrat 15.0 (lot 5.9 du plan de P22, option E de la case 0.6) :
 * le wrapper de taille est une pièce interne comme une autre, un composant posé que le variant de l'hôte ne décrit pas en dedans.
 */
import { calqueDe } from './capacites';
import type { DocumentGenere, Noeud } from './types';
import type { Flux } from './rendu';

/** Les quatre décisions de projection que le modèle de vérité demande à cette liste. */
export interface Projection {
  /** Une instance entre dans la vue même sans information : le contrat la publie comme un slot facultatif. */
  instanceEnSlotFacultatif(n: Noeud): boolean;
  /** Le gap d'un conteneur se publie à partir de deux enfants ; celui de la racine se publie toujours. */
  gapDUnSeulEnfant(enfants: number, estRacine: boolean): boolean;
  /** La disposition obligatoire de la racine se replie sur une rangée sans auto layout. */
  dispositionSansAutoLayout(enfants: number, estRacine: boolean): Flux['disposition'];
  /** Une variante se nomme `Axe=Valeur` : le composant posé porte le nom de son jeu. */
  nomDuJeuPourUneVariante(doc: DocumentGenere, maitre: string): string;
}

export const PROJECTION: Projection = {
  instanceEnSlotFacultatif: (n) => n.type === 'INSTANCE',
  gapDUnSeulEnfant: (enfants, estRacine) => estRacine || enfants > 1,
  dispositionSansAutoLayout: (enfants, estRacine) => estRacine && enfants > 0 ? 'flex-row' : undefined,
  nomDuJeuPourUneVariante: (doc, maitre) => {
    const variante = calqueDe(doc, maitre);
    const jeu = variante.parent ? doc.noeuds.find((n) => n.id === variante.parent) : undefined;
    return jeu?.type === 'COMPONENT_SET' ? jeu.name : variante.name;
  },
};

export interface Equivalence {
  cle: keyof Projection;
  enonce: string;
  /** La section de FORMAT.md qui fonde l'équivalence, en chemin de titres. */
  fondement: string;
}

export const EQUIVALENCES: readonly Equivalence[] = [
  {
    cle: 'dispositionSansAutoLayout',
    enonce: 'La disposition obligatoire de la racine sans auto layout se replie sur flex-row.',
    fondement: 'docs/format/FORMAT.md, « Propriétés non portables » (« structure.layout reste obligatoire, et flex-row en est le repli »)',
  },
  {
    cle: 'instanceEnSlotFacultatif',
    enonce: 'Une instance sans information propre reste dans la vue : le contrat la publie comme un slot facultatif.',
    fondement: 'docs/format/FORMAT.md, « 6. Structure » (un calque graphique devient un slot `optional`) et « Composition et dépendances » (une instance déclarée n’est pas parcourue)',
  },
  {
    cle: 'gapDUnSeulEnfant',
    enonce: 'Un conteneur qui range un seul enfant ne publie pas de gap, la racine le publie toujours.',
    fondement: 'docs/format/FORMAT.md, « 6. Structure » (« gap n’est relevé qu’à partir de deux enfants ») et « Composition et dépendances » › « Cadre de dépendance »',
  },
  {
    cle: 'nomDuJeuPourUneVariante',
    enonce: 'Le composant qu’une instance pose porte le nom de son jeu de variantes, pas celui de la variante (`Axe=Valeur`).',
    fondement: 'docs/format/FORMAT.md, « Composition et dépendances » (« un variant interne d’un set reconnu prend le nom du set »)',
  },
];
