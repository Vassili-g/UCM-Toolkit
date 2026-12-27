/**
 * La galerie de la carte de constat : les archétypes A1 à A18, les têtes, les états et les épreuves à 340 px, rendus par
 * `creerCarteDeConstat`, puis les cartes enrichies et la carte de composant, sur les mêmes cadres que la maquette v2 de P43. Les mots de la galerie (têtes de gabarit, états, menu) sont
 * ceux de la maquette. Un plugin donne les siens, dans sa langue.
 */
import { creerCarteDeComposant } from '../../src/ui/CarteDeComposant';
import { creerCarteDeConstat, marquerLaCarteMontree, type TextesDeCarte } from '../../src/ui/CarteDeConstat';
import { ARCHETYPES, BASCULES, COMPOSANT, ENRICHIES, EPREUVES, ETATS, TETES, type CarteDeGalerie } from './archetypes';

export const TEXTES_DE_LA_GALERIE: TextesDeCarte = {
  gabarits: { correction: 'Correction', modele: 'Correction par modèle', question: 'Question' },
  etats: { appliquee: 'Appliquée', annulee: 'Annulée dans Figma', 'plus-tard': 'Plus tard', perimee: 'à relire', ignoree: 'Ignoré dans ce fichier', gardee: 'Gardé tel quel' },
  plusDActions: 'Plus d’actions',
  toutCocher: 'Tout cocher',
  seuilTenu: 'seuil tenu',
  sousLeSeuil: 'sous le seuil',
  exempleDeBouton: 'Bouton',
  exempleDeTexte: 'Texte',
};

function balise<K extends keyof HTMLElementTagNameMap>(nom: K, texte?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(nom);
  if (texte !== undefined) element.textContent = texte;
  return element;
}

/** Les cartes dont la liste de variantes est dépliée, pour montrer le panneau sous la ligne Où. */
const AVEC_LISTE_DEPLIEE: ReadonlySet<string> = new Set(['e-douze-variantes']);

/** Une carte dans son cadre : la largeur du panneau, le fond de la page. */
function cadre(carte: CarteDeGalerie, etroit: boolean): HTMLElement {
  const noeud = balise('div');
  noeud.className = etroit ? 'planche-cadre planche-cadre-etroit' : 'planche-cadre';
  // Le seul geste que la galerie rejoue : la bascule montre ou quitte sa carte.
  const rendue: HTMLElement = creerCarteDeConstat(carte.carte, {
    action: (id) => { if (id === 'voir') marquerLaCarteMontree(rendue, !rendue.classList.contains('carte-constat-montree')); },
  }, TEXTES_DE_LA_GALERIE);
  if (AVEC_LISTE_DEPLIEE.has(carte.id)) rendue.querySelector<HTMLElement>('.carte-constat-ou button')?.click();
  noeud.append(rendue);
  return noeud;
}

function legende(titre: string, source?: string): HTMLElement {
  const noeud = balise('div');
  noeud.className = 'planche-legende';
  const mot = balise('strong', titre);
  noeud.append(mot);
  if (source !== undefined) noeud.append(balise('span', source));
  return noeud;
}

function section(titre: string, grille: string, cartes: readonly CarteDeGalerie[], etroit: boolean): HTMLElement[] {
  const entete = balise('div');
  entete.className = 'intertitre';
  entete.append(balise('h2', titre));
  const conteneur = balise('div');
  conteneur.className = grille;
  for (const carte of cartes) {
    const bloc = balise('div');
    bloc.className = 'planche-carte';
    bloc.append(legende(/^A\d+$/.test(carte.id) ? `${carte.id}. ${carte.titre}` : carte.titre, carte.source), cadre(carte, etroit));
    conteneur.append(bloc);
  }
  return [entete, conteneur];
}

/** La carte de composant à deux largeurs, son premier point ouvert. */
function sectionDeComposant(): HTMLElement[] {
  const entete = balise('div');
  entete.className = 'intertitre';
  entete.append(balise('h2', 'La carte de composant'));
  const conteneur = balise('div');
  conteneur.className = 'planche-composants';
  for (const etroit of [false, true]) {
    const rendue: HTMLElement = creerCarteDeComposant(COMPOSANT, new Set([COMPOSANT.points[0]!.carte.id]), {
      duPoint: () => ({}),
      bascule: () => marquerLaCarteMontree(rendue, !rendue.classList.contains('carte-constat-montree')),
    }, TEXTES_DE_LA_GALERIE);
    const noeud = balise('div');
    noeud.className = etroit ? 'planche-cadre planche-cadre-etroit' : 'planche-cadre';
    noeud.append(rendue);
    const bloc = balise('div');
    bloc.className = 'planche-carte';
    bloc.append(legende(etroit ? 'À 340 px' : 'À 520 px', 'P58, lot 11.7'), noeud);
    conteneur.append(bloc);
  }
  return [entete, conteneur];
}

/** Pose la galerie des cartes dans `hote`. */
export function montrerLesCartes(hote: HTMLElement): void {
  hote.replaceChildren(
    ...section('Les têtes', 'planche-tetes', TETES, true),
    ...section('Les archétypes d’UCM Architect, de l’Exporter et de Palettes', 'planche-cartes', ARCHETYPES, false),
    ...section('Les états d’une carte', 'planche-cartes', ETATS, false),
    ...section('La bascule de la tête', 'planche-cartes', BASCULES, false),
    ...section('Épreuves à 340 px', 'planche-epreuves', EPREUVES, true),
    ...section('Les cartes enrichies', 'planche-cartes', ENRICHIES, false),
    ...section('Les cartes enrichies à 340 px', 'planche-epreuves', ENRICHIES, true),
    ...sectionDeComposant(),
  );
}
