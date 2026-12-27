/**
 * La carte de composant : les défauts d'un composant réunis sous son nom, un point par carte. Le kit donne les données
 * (`CarteDeComposant`, `referentiel/carte.ts`) ; ce fichier les dessine avec les places de `CarteDeConstat.ts`, sans tête ni liseré
 * par point. Les classes `carte-composant-*` viennent de `langage.css`. Aucun mot n'est écrit ici.
 *
 * La carte garde sur place l'ouverture de ses points et la case de chacun : ni l'une ni l'autre ne redessine. Le corps d'un point fermé
 * reste dans le document, pour que ses cases restent lisibles.
 */
import type { CarteDeComposant, CarteDeConstat, PointDeComposant } from '@ucm-kit/core/referentiel';
import { poserTon } from './Alerte';
import { creerMeta, creerSigneDeTete, marquerLaCarteMontree, motDeLaTete, poserLaBascule, poserLeCorpsDeCarte, poserLExtinction, type GestesDeCarte, type TextesDeCarte } from './CarteDeConstat';
import { creerChevron } from './Chevron';
import { creerCaseDEnsemble } from './EncartDeCarte';
import { rendreLesMorceaux } from './Morceaux';
import { creerSigne } from './Signe';

/** Ce que le designer fait sur une carte de composant. */
export interface GestesDeComposant {
  /** Les gestes d'un point, par l'identifiant de sa carte. */
  readonly duPoint: (id: string) => GestesDeCarte;
  /** Un point s'ouvre ou se ferme : le plugin garde l'état et ne redessine pas. */
  readonly ouvert?: (id: string, ouvert: boolean) => void;
  /** La bascule de l'en-tête est pressée. */
  readonly bascule?: () => void;
}

let rangDePoint = 0;

function creerEnTete(carte: CarteDeComposant, gestes: GestesDeComposant): HTMLElement {
  const genre = document.createElement('span');
  genre.className = 'carte-composant-genre';
  genre.textContent = carte.genre;
  const nom = document.createElement('h4');
  nom.className = 'carte-composant-nom';
  nom.textContent = carte.nom;
  const bloc = document.createElement('div');
  bloc.className = 'carte-composant-identite';
  bloc.append(genre, nom);
  const tete = document.createElement('div');
  tete.className = 'carte-composant-tete';
  tete.append(creerSigne('component', { taille: 24, informe: true }), bloc);
  if (carte.bascule !== undefined) poserLaBascule(tete, carte.bascule, () => gestes.bascule?.());
  return tete;
}

/** Les objets à cases du point : ceux de `objets` ou de l'encart. */
const objetsACases = (carte: CarteDeConstat) => [carte.objets, carte.encart?.forme === 'objets' ? carte.encart : undefined].find((objets) => objets?.cases === true);

/** Le bouton d'un point : son titre et son résumé, le mot de sa tête, le chevron que `aria-expanded` tourne. */
function creerBouton({ carte, resume }: PointDeComposant, textes: TextesDeCarte, rang: number): { bouton: HTMLButtonElement; titre: HTMLElement } {
  const titre = document.createElement('span');
  titre.className = 'carte-composant-titre';
  titre.id = `carte-composant-titre-${rang}`;
  titre.append(...rendreLesMorceaux(carte.titre ?? []));
  if (resume !== undefined) {
    const petit = document.createElement('small');
    petit.className = 'carte-composant-resume';
    petit.textContent = resume;
    titre.append(petit);
  }
  const tete = motDeLaTete(carte, textes);
  const mot = document.createElement('span');
  mot.className = 'carte-composant-mot';
  mot.textContent = tete.mot;
  // La question se lit dans la couleur d'un point à vérifier ; une correction garde l'encre du texte.
  const ton = tete.ton ?? (tete.signe === 'question' ? 'verifier' : undefined);
  if (ton !== undefined) {
    mot.classList.add('carte-composant-mot-teinte');
    poserTon(mot, ton);
  }
  const droite = document.createElement('span');
  droite.className = 'carte-composant-droite';
  droite.append(mot);
  const meta = creerMeta(carte, textes);
  if (meta !== null) droite.append(meta);
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'carte-composant-bouton';
  bouton.append(titre, droite, creerChevron());
  return { bouton, titre };
}

function creerPoint(point: PointDeComposant, ouvert: boolean, gestes: GestesDeComposant, textes: TextesDeCarte): HTMLElement {
  rangDePoint += 1;
  const { carte } = point;
  const { bouton, titre } = creerBouton(point, textes, rangDePoint);
  const corps = document.createElement('div');
  corps.className = 'carte-composant-corps';
  corps.id = `carte-composant-corps-${rangDePoint}`;
  corps.hidden = !ouvert;
  bouton.setAttribute('aria-controls', corps.id);
  bouton.setAttribute('aria-expanded', String(ouvert));
  bouton.addEventListener('click', () => {
    const ouvrir = corps.hidden;
    corps.hidden = !ouvrir;
    bouton.setAttribute('aria-expanded', String(ouvrir));
    gestes.ouvert?.(carte.id, ouvrir);
  });

  const duPoint = gestes.duPoint(carte.id);
  const marque = document.createElement('span');
  marque.className = 'carte-composant-marque';
  const objets = objetsACases(carte);
  let gestesDuCorps = duPoint;
  let synchroniser: (() => void) | undefined;
  if (objets === undefined) marque.append(creerSigneDeTete(motDeLaTete(carte, textes)));
  else {
    const cases = (): HTMLInputElement[] => Array.from(corps.querySelectorAll<HTMLInputElement>('.carte-constat-objet-cochable input'));
    const ensemble = creerCaseDEnsemble(textes.toutCocher, cases, (cochee) => duPoint.toutesCochees?.(cochee));
    ensemble.element.disabled = objets.casesInactives === true;
    // « Tout cocher » seul ne dit pas de quel point il s'agit : le titre le complète.
    ensemble.element.setAttribute('aria-describedby', titre.id);
    marque.append(ensemble.element);
    synchroniser = ensemble.synchroniser;
    gestesDuCorps = {
      ...duPoint,
      ligneCochee: (idDeLigne, cochee) => {
        ensemble.synchroniser();
        duPoint.ligneCochee?.(idDeLigne, cochee);
      },
    };
  }

  poserLeCorpsDeCarte(corps, carte, gestesDuCorps, textes, { dansUnPoint: true });
  synchroniser?.();

  const tete = document.createElement('div');
  tete.className = 'carte-composant-point-tete';
  tete.append(marque, bouton);
  const racine = document.createElement('div');
  racine.className = 'carte-composant-point';
  poserLExtinction(racine, carte);
  racine.append(tete, corps);
  return racine;
}

/** `ouverts` porte les identifiants des points que le plugin veut ouverts ; plusieurs peuvent l'être. */
export function creerCarteDeComposant(carte: CarteDeComposant, ouverts: ReadonlySet<string>, gestes: GestesDeComposant, textes: TextesDeCarte): HTMLElement {
  const racine = document.createElement('div');
  racine.className = 'carte-composant';
  racine.append(creerEnTete(carte, gestes), ...carte.points.map((point) => creerPoint(point, ouverts.has(point.carte.id), gestes, textes)));
  if (carte.bascule?.enfoncee === true) marquerLaCarteMontree(racine, true);
  return racine;
}
