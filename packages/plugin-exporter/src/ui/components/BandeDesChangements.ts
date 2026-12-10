/**
 * La bande des changements du mode Tokens (6.2) : ce que le contenu construit change contre sa base, du message `changements` de
 * 6.1. Repliée, elle dit le nombre ; dépliée, des puces de nature, puis une ligne de 22 px par entrée, rangée par collection dans
 * l'ordre des cartes puis par chemin (Q10). Au-delà de cinq lignes, une collection se replie sur un lien. Sans changement, la bande
 * tenue le dit en vert ; sans publication précédente, rien ne se dessine. Pas de date de publication (M9).
 */
import { creerAlerte, creerIcone, libelleDuType } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerBande, creerBandeTenue, creerGroupeDePuces, creerPuce } from 'ucm-plugin-socle/src/ui/Bande';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerChemin, creerPastilleDeCouleur, creerSegmentAncien, creerSegmentNouveau } from 'ucm-plugin-socle/src/ui/Chemin';
import { creerFleche, creerJeton } from 'ucm-plugin-socle/src/ui/Jeton';
import { creerSigne, glypheDe } from 'ucm-plugin-socle/src/ui/Signe';
import type { ChangementsDuContenu } from '../../tokens/baseDesChangements';
import type { ChangementDeToken, FeuilleAplatie } from '../../tokens/changements';
import { TEXTES } from '../textes';

/** Les cinq puces de la bande : `tout`, puis une par nature. Une collection décochée compte comme retirée. */
export type FiltreDeNature = 'tout' | 'modifiee' | 'renommee' | 'nouvelle' | 'retiree';
const FILTRES: readonly FiltreDeNature[] = ['tout', 'modifiee', 'renommee', 'nouvelle', 'retiree'];

/** Au-delà, une collection se replie sur un lien (6.2). */
export const LIGNES_PAR_COLLECTION = 5;
/** Un nom de mode plus long s'abrège : quatre lettres et un point (« Desktop », « Desk. »). */
const LONGUEUR_D_UN_MODE = 5;

/** Une carte du choix : son préfixe de chemin, son nom, dans l'ordre où les cartes s'affichent. */
export interface CarteDuChoix { readonly prefixe: string; readonly nom: string }

export interface GroupeDeChangements {
  readonly nom: string;
  /** Le préfixe de chemin que la collection ôte du chemin de ses lignes ; son premier segment pour un groupe sans carte. */
  readonly prefixe: string;
  readonly lignes: ChangementDeToken[];
}

const natureDeFiltre = (entree: ChangementDeToken): Exclude<FiltreDeNature, 'tout'> => (entree.nature === 'collection-exclue' ? 'retiree' : entree.nature);
const poids = (entree: ChangementDeToken): number => (entree.nature === 'collection-exclue' ? entree.nombre ?? 0 : 1);
const cheminDe = (entree: ChangementDeToken): string => (entree.apres ?? entree.avant)?.p ?? '';
const enSegments = (chemin: string): string => chemin.split('.').join('/');
const sansPrefixe = (chemin: string, prefixe: string): string => (prefixe !== '' && chemin.startsWith(`${prefixe}.`) ? chemin.slice(prefixe.length + 1) : chemin);

/** Le nombre de variables que les entrées touchent ; une collection décochée compte ses variables retirées. */
export function nombreDeChangements(entrees: readonly ChangementDeToken[], filtre: FiltreDeNature = 'tout'): number {
  return entrees.filter((entree) => filtre === 'tout' || natureDeFiltre(entree) === filtre).reduce((somme, entree) => somme + poids(entree), 0);
}

/**
 * Les lignes rangées par collection, dans l'ordre des cartes, puis par chemin ; les collections décochées à part. Une ligne dont le
 * chemin n'a pas de carte (collection supprimée du fichier) forme un groupe nommé par son premier segment, après les cartes.
 */
export function rangerLesChangements(entrees: readonly ChangementDeToken[], cartes: readonly CarteDuChoix[]): { groupes: GroupeDeChangements[]; decochees: ChangementDeToken[] } {
  const parRang: GroupeDeChangements[] = cartes.map(({ prefixe, nom }) => ({ nom, prefixe, lignes: [] }));
  const autres = new Map<string, GroupeDeChangements>();
  const decochees: ChangementDeToken[] = [];
  const parPrefixeLePlusLong = [...parRang].sort((a, b) => b.prefixe.length - a.prefixe.length);
  for (const entree of entrees) {
    if (entree.nature === 'collection-exclue') {
      decochees.push(entree);
      continue;
    }
    const chemin = cheminDe(entree);
    const groupe = parPrefixeLePlusLong.find(({ prefixe }) => prefixe !== '' && chemin.startsWith(`${prefixe}.`))
      ?? parPrefixeLePlusLong.find(({ prefixe }) => prefixe === '');
    if (groupe) {
      groupe.lignes.push(entree);
      continue;
    }
    const nom = chemin.split('.')[0];
    if (!autres.has(nom)) autres.set(nom, { nom, prefixe: nom, lignes: [] });
    autres.get(nom)!.lignes.push(entree);
  }
  const parChemin = (a: ChangementDeToken, b: ChangementDeToken) => (cheminDe(a) < cheminDe(b) ? -1 : cheminDe(a) > cheminDe(b) ? 1 : 0);
  const groupes = [...parRang, ...[...autres.values()].sort((a, b) => (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0))].filter(({ lignes }) => lignes.length > 0);
  for (const groupe of groupes) groupe.lignes.sort(parChemin);
  return { groupes, decochees };
}

/** Un mode abrégé pour la cellule de mode ; le nom entier paraît au survol. */
export const abregerUnMode = (mode: string): string => (mode.length > LONGUEUR_D_UN_MODE ? `${mode.slice(0, LONGUEUR_D_UN_MODE - 1)}.` : mode);

/** Le mode que la ligne montre : celui qui change seul, sinon le premier qui change, sinon le premier. */
function modeDeLaLigne(entree: ChangementDeToken): string {
  if (entree.mode !== undefined) return entree.mode;
  const { avant, apres } = entree;
  const modes = Object.keys((apres ?? avant)?.v ?? {});
  if (avant && apres) return modes.find((mode) => avant.v[mode] !== apres.v[mode]) ?? modes[0] ?? '';
  return modes[0] ?? '';
}

/** Un hexadécimal à huit chiffres se lit sans son opacité pleine : « #aabbccff » devient « #aabbcc ». */
const hexaLisible = (hexa: string): string => (hexa.length === 9 && hexa.toUpperCase().endsWith('FF') ? hexa.slice(0, 7) : hexa);

function pastilleDe(hexa: string): HTMLElement {
  const pastille = creerPastilleDeCouleur(hexa);
  pastille.title = hexaLisible(hexa);
  return pastille;
}

/** Une valeur lue : une pastille pour une couleur, un jeton pour un alias, le texte sinon ; `null` quand l'aplati n'en garde rien. */
function lireLaValeur(feuille: FeuilleAplatie | undefined, mode: string): HTMLElement | null {
  if (!feuille) return null;
  const hexa = feuille.h?.[mode];
  const texte = feuille.a?.[mode];
  if (texte !== undefined && texte.startsWith('@')) {
    const jeton = creerJeton('', 'neutre');
    jeton.append(...(hexa === undefined ? [] : [pastilleDe(hexa)]), enSegments(texte.slice(1)));
    return jeton;
  }
  if (texte !== undefined) {
    const mot = document.createElement('span');
    mot.textContent = texte;
    return mot;
  }
  return hexa === undefined ? null : pastilleDe(hexa);
}

/** La valeur d'avant, estompée. */
function enveloppeDeLAvant(valeur: HTMLElement): HTMLElement {
  const element = document.createElement('span');
  element.className = 'avant';
  element.append(valeur);
  return element;
}

function celluleDesValeurs(entree: ChangementDeToken, mode: string): HTMLElement {
  const cellule = document.createElement('span');
  cellule.className = 'chg-val';
  const avant = lireLaValeur(entree.avant, mode);
  const apres = lireLaValeur(entree.apres, mode);
  if (entree.nature === 'retiree') {
    if (avant) cellule.append(enveloppeDeLAvant(avant));
  } else if (entree.nature === 'nouvelle') {
    if (apres) cellule.append(apres);
  } else if (entree.modifiee === true) {
    if (avant) cellule.append(enveloppeDeLAvant(avant));
    if (avant && apres) cellule.append(creerFleche());
    if (apres) cellule.append(apres);
  }
  return cellule;
}

/** Le chemin de la ligne : groupes gris, variable claire ; la variable d'une nouvelle est verte, celle d'une retirée barrée en rouge. */
function cheminDeLaLigne(chemin: string, variable: 'nouvelle' | 'retiree' | null): HTMLElement {
  const complet = enSegments(chemin);
  if (variable === null) return creerChemin(complet);
  // Les groupes forment un chemin du socle qui finit par « / » ; sans groupe, son seul segment est vide.
  const coupe = complet.lastIndexOf('/') + 1;
  const racine = creerChemin(complet.slice(0, coupe));
  racine.append((variable === 'nouvelle' ? creerSegmentNouveau : creerSegmentAncien)(complet.slice(coupe)));
  return racine;
}

/** Une variable renommée : le préfixe commun une fois, l'ancien segment barré, le nouveau en vert. */
function cheminRenomme(ancien: string, nouveau: string): HTMLElement {
  const a = enSegments(ancien).split('/');
  const b = enSegments(nouveau).split('/');
  let commun = 0;
  while (commun < Math.min(a.length, b.length) - 1 && a[commun] === b[commun]) commun += 1;
  // Le préfixe commun est un chemin du socle qui finit par « / » ; sans préfixe, son seul segment est vide.
  const racine = creerChemin(a.slice(0, commun).map((segment) => `${segment}/`).join(''));
  racine.append(creerSegmentAncien(a.slice(commun).join('/')), ' ', creerFleche(), ' ', creerSegmentNouveau(b.slice(commun).join('/')));
  return racine;
}

/** Le signe de chaque nature ; « • » pour une valeur modifiée, que le kit n'a pas en glyphe. */
const SIGNES_DE_NATURE = { modifiee: '•', nouvelle: glypheDe('ajouter'), retiree: glypheDe('retirer'), renommee: glypheDe('avant-apres') } as const;

function ligneDe(entree: ChangementDeToken, prefixe: string, contrats: ChangementsDuContenu['contrats']): HTMLElement {
  const nature = natureDeFiltre(entree);
  const ligne = document.createElement('div');
  ligne.className = 'chg-rang';
  if (nature === 'nouvelle') ligne.classList.add('chg-nouveau');
  if (nature === 'retiree') ligne.classList.add('chg-retire');
  ligne.setAttribute('data-nature', nature);
  const signe = document.createElement('span');
  signe.className = 'chg-signe';
  signe.textContent = SIGNES_DE_NATURE[nature as keyof typeof SIGNES_DE_NATURE];
  let chemin: HTMLElement;
  if (nature === 'renommee') chemin = cheminRenomme(sansPrefixe(entree.avant!.p, prefixe), sansPrefixe(entree.apres!.p, prefixe));
  else chemin = cheminDeLaLigne(sansPrefixe(cheminDe(entree), prefixe), nature === 'nouvelle' || nature === 'retiree' ? nature : null);
  const celluleDuMode = document.createElement('span');
  if (entree.mode !== undefined) {
    const mode = document.createElement('span');
    mode.className = 'chg-mode';
    mode.textContent = abregerUnMode(entree.mode);
    mode.title = TEXTES.changements.modeSeulement(entree.mode);
    celluleDuMode.append(mode);
  }
  const valeurs = celluleDesValeurs(entree, modeDeLaLigne(entree));
  ligne.append(signe, chemin, celluleDuMode, valeurs);
  const cites = contrats?.etat === 'lu' && (nature === 'retiree' || nature === 'renommee')
    ? contrats.parToken[entree.avant!.p] : undefined;
  if (cites?.length) {
    const icone = creerIcone('verifier');
    icone.setAttribute('data-contrats', '');
    icone.setAttribute('aria-hidden', 'false');
    icone.setAttribute('role', 'img');
    icone.setAttribute('aria-label', libelleDuType('verifier'));
    icone.title = TEXTES.changements.contratsCites(cites, nature === 'renommee' ? entree.apres!.p : undefined);
    valeurs.append(' ', icone);
  }
  return ligne;
}

function ligneDeCollectionDecochee(entree: ChangementDeToken, cartes: readonly CarteDuChoix[]): HTMLElement {
  const ligne = document.createElement('div');
  ligne.className = 'chg-rang chg-retire';
  ligne.setAttribute('data-nature', 'retiree');
  const signe = document.createElement('span');
  signe.className = 'chg-signe';
  signe.textContent = SIGNES_DE_NATURE.retiree;
  const chemin = cheminDeLaLigne(cartes.find(({ prefixe }) => prefixe === entree.prefixe)?.nom ?? entree.prefixe ?? '', 'retiree');
  const resume = document.createElement('span');
  resume.className = 'chg-resume';
  resume.textContent = TEXTES.changements.collectionDecochee(entree.nombre ?? 0);
  ligne.append(signe, chemin, document.createElement('span'), resume);
  return ligne;
}

export interface BandeDesChangementsUi {
  readonly element: HTMLElement;
  /** Redessine la bande ; `changements` à `null` l'efface. `cartes` : l'ordre des cartes du choix. */
  mettre(changements: ChangementsDuContenu | null, cartes: readonly CarteDuChoix[]): void;
  /** Referme la bande et oublie le filtre et les collections dépliées : le fichier ou le dépôt a changé. */
  reinitialiser(): void;
}

export function createBandeDesChangements({ onActualiser }: { onActualiser: () => void }): BandeDesChangementsUi {
  const element = document.createElement('div');
  element.className = 'chg-section';
  let changements: ChangementsDuContenu | null = null;
  let cartes: readonly CarteDuChoix[] = [];
  let ouverte = false;
  let filtre: FiltreDeNature = 'tout';
  const depliees = new Set<string>();

  function mentions(c: ChangementsDuContenu): HTMLElement[] {
    const liste: HTMLElement[] = [];
    if (c.historiqueNonLu) {
      liste.push(creerAlerte('info', {
        titre: TEXTES.changements.historiqueNonLu,
        actions: [createButton({ label: TEXTES.enTete.actualiser, variant: 'secondary', compact: true, onClick: onActualiser })],
      }));
    }
    if (c.posteTropGrand) liste.push(creerAlerte('info', { titre: TEXTES.changements.posteTropGrand }));
    if (c.contrats?.etat === 'arretee') liste.push(creerAlerte('info', { titre: TEXTES.changements.rechercheArretee[c.contrats.cause] }));
    return liste;
  }

  function bandeTenue(c: ChangementsDuContenu): HTMLElement {
    const titre = c.source === 'poste' ? TEXTES.changements.identique.poste : c.source === 'historique' ? TEXTES.changements.identique.historique : TEXTES.changements.aucun;
    // La maquette met la coche dans la tuile et ne répète pas celle de `creerBandeTenue` au bout de la bande.
    const signe = creerSigne('avant-apres', { taille: 24 });
    signe.replaceChildren(creerIcone('tenu'));
    const bande = creerBandeTenue(signe, titre, titre);
    bande.children[bande.children.length - 1].remove();
    return bande;
  }

  function lignesDuGroupe(groupe: GroupeDeChangements, lignes: ChangementDeToken[]): HTMLElement[] {
    const repliable = lignes.length > LIGNES_PAR_COLLECTION;
    const vues = repliable && !depliees.has(groupe.nom) ? lignes.slice(0, LIGNES_PAR_COLLECTION) : lignes;
    const sortie = vues.map((entree) => ligneDe(entree, groupe.prefixe, changements?.contrats));
    if (repliable) {
      const replie = !depliees.has(groupe.nom);
      sortie.push(createButton({
        label: replie ? TEXTES.changements.autres(lignes.length - LIGNES_PAR_COLLECTION) : TEXTES.changements.replier,
        variant: 'texte',
        onClick: () => {
          if (replie) depliees.add(groupe.nom);
          else depliees.delete(groupe.nom);
          rendre();
        },
      }));
    }
    return sortie;
  }

  function liste(c: ChangementsDuContenu): HTMLElement {
    const conteneur = document.createElement('div');
    conteneur.className = 'chg-liste';
    const puces = FILTRES.map((id) => creerPuce({
      id, libelle: TEXTES.changements.puces[id], nombre: nombreDeChangements(c.entrees, id),
      nomAccessible: TEXTES.changements.nomDUnePuce(TEXTES.changements.puces[id], nombreDeChangements(c.entrees, id)),
      signe: null, actif: id === filtre,
    }, (choisi) => {
      filtre = choisi as FiltreDeNature;
      rendre();
    }));
    conteneur.append(creerGroupeDePuces(TEXTES.changements.nomDesPuces, puces));
    const gardees = c.entrees.filter((entree) => filtre === 'tout' || natureDeFiltre(entree) === filtre);
    const { groupes, decochees } = rangerLesChangements(gardees, cartes);
    for (const groupe of groupes) {
      const titre = document.createElement('div');
      titre.className = 'chg-collection';
      titre.textContent = `${groupe.nom} · ${groupe.lignes.length}`;
      conteneur.append(titre, ...lignesDuGroupe(groupe, groupe.lignes));
    }
    conteneur.append(...decochees.map((entree) => ligneDeCollectionDecochee(entree, cartes)));
    return conteneur;
  }

  function rendre(): void {
    if (changements === null) {
      element.replaceChildren();
      return;
    }
    const c = changements;
    const contenu = mentions(c);
    const comparaison = c.source === 'demande' || c.source === 'base' || c.source === 'historique' || c.source === 'poste';
    if (comparaison && c.entrees.length === 0) contenu.push(bandeTenue(c));
    else if (comparaison) {
      if (filtre !== 'tout' && nombreDeChangements(c.entrees, filtre) === 0) filtre = 'tout';
      const bande = creerBande({
        signe: creerSigne('avant-apres', { taille: 24 }), libelle: TEXTES.changements.titre, nombre: nombreDeChangements(c.entrees),
        nomAccessible: TEXTES.changements.nomDeLaBande(nombreDeChangements(c.entrees)), ouverte,
      }, (valeur) => {
        ouverte = valeur;
        rendre();
      });
      bande.title = TEXTES.changements.source[c.source as 'demande' | 'base' | 'historique' | 'poste'];
      contenu.push(bande);
      if (c.source === 'poste' || c.source === 'historique') {
        const source = document.createElement('p');
        source.className = 'chg-source';
        source.textContent = TEXTES.changements.source[c.source];
        contenu.push(source);
      }
      if (ouverte) contenu.push(liste(c));
    }
    element.replaceChildren(...contenu);
  }

  return {
    element,
    mettre(valeur, ordre) {
      changements = valeur;
      cartes = ordre;
      rendre();
    },
    reinitialiser() {
      ouverte = false;
      filtre = 'tout';
      depliees.clear();
      changements = null;
      rendre();
    },
  };
}
