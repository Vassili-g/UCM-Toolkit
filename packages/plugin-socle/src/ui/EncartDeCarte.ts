/**
 * L'encart de la carte de constat : la zone bordée des valeurs, des réponses, d'une mesure, d'une liste, d'une rampe ou des objets. Le kit
 * donne la forme (`EncartDeCarte`) ; ce fichier la dessine, avec les classes `carte-constat-*` de `langage.css`. `CarteDeConstat.ts` est
 * le seul appelant des encarts : aucune autre fonction n'en pose. `CarteDeComposant.ts` reprend la case d'ensemble.
 *
 * Les valeurs se posent en colonnes quand chacune tient sur sa ligne, sinon en pile (aujourd'hui, puis la flèche et après). Les lignes
 * sont toutes des enfants directs de la grille de l'encart (`display: contents`) : leurs colonnes s'alignent d'une ligne à l'autre sans
 * que le rendu mesure rien. La pile garde ces colonnes par `subgrid`. Un `ResizeObserver` choisit entre les deux à chaque largeur.
 *
 * La forme de l'encart se lit dans `data-forme`. Chaque classe s'écrit en toutes lettres, dans une affectation de `className` ou un `classList.add` : la loi des styles ne lit
 * que les classes littérales.
 */
import type { ChampDeCarte, EncartDeCarte, EncartDeChamps, EncartDeChoix, EncartDeListe, EncartDeMesure, EncartDeRampe, EncartDeSaisie, EncartDeValeurs, EncartDObjets, LigneDObjet, ReponseDeChoix, ValeurDeLigne } from '@ucm-kit/core/referentiel';
import { creerAlerte, texteDuType } from './Alerte';
import { creerCaseACocher } from './CarteCochable';
import { creerPastilleDeCouleur } from './Chemin';
import { creerChevron } from './Chevron';
import type { GestesDeCarte, TextesDeCarte } from './CarteDeConstat';
import { creerMention } from './Mention';
import { rendreLesMorceaux, sansListe, texteDesMorceaux } from './Morceaux';
import { glypheDe } from './Signe';

/** Dit si les valeurs de l'encart tiennent chacune sur leur ligne, l'encart étant en colonnes. */
export type MesureDeEncart = (encart: HTMLElement) => boolean;

/** Une cellule plus haute que cette valeur, en pixels, a passé à la ligne : une ligne de texte en fait 18. */
const HAUTEUR_D_UNE_LIGNE = 24;

/**
 * La mesure du navigateur : l'encart est en colonnes ; une cellule qui passe à la ligne, ou une grille plus large que l'encart, dit que
 * les valeurs ne tiennent pas.
 */
export const tientEnColonnes: MesureDeEncart = (encart) => {
  const cellules = Array.from(encart.querySelectorAll<HTMLElement>('.carte-constat-ligne'))
    .filter((ligne) => !ligne.classList.contains('carte-constat-titres'))
    .flatMap((ligne) => Array.from(ligne.querySelectorAll<HTMLElement>('.carte-constat-qui, .carte-constat-avant, .carte-constat-apres')));
  const coupe = cellules.some((cellule) => cellule.getBoundingClientRect().height > HAUTEUR_D_UNE_LIGNE) || encart.scrollWidth > encart.clientWidth + 1;
  return !coupe;
};

function disposer(encart: HTMLElement, mesure: MesureDeEncart): void {
  encart.classList.remove('carte-constat-empile');
  if (!mesure(encart)) encart.classList.add('carte-constat-empile');
}

/** La disposition suit la largeur de l'encart. Une largeur nulle, celle d'un panneau masqué, ne se mesure pas. */
function suivreLaLargeur(encart: HTMLElement, mesure: MesureDeEncart): void {
  if (typeof ResizeObserver === 'undefined') return;
  let derniere = -1;
  new ResizeObserver((entrees) => {
    const largeur = entrees[entrees.length - 1]?.contentRect.width ?? 0;
    if (largeur === 0 || largeur === derniere) return;
    derniere = largeur;
    disposer(encart, mesure);
  }).observe(encart);
}

/** Un élément et ses enfants ; sa classe se pose à part. */
function element<K extends keyof HTMLElementTagNameMap>(balise: K, ...contenu: (Node | string)[]): HTMLElementTagNameMap[K] {
  const noeud = document.createElement(balise);
  noeud.append(...contenu);
  return noeud;
}

function colonne(texte: string): HTMLElement {
  const titre = element('div', texte);
  titre.className = 'carte-constat-colonne';
  return titre;
}

/** La case qui coche toutes les lignes d'une liste : partielle quand elles diffèrent. `cases` est relu à chaque fois. */
export function creerCaseDEnsemble(libelle: string, cases: () => readonly HTMLInputElement[], auChangement: (cochee: boolean) => void): { element: HTMLInputElement; synchroniser: () => void } {
  const ensemble = creerCaseACocher(libelle, (cochee) => {
    ensemble.indeterminate = false;
    for (const c of cases()) c.checked = cochee;
    auChangement(cochee);
  });
  const synchroniser = (): void => {
    const toutes = cases();
    const cochees = toutes.filter((c) => c.checked).length;
    ensemble.checked = cochees === toutes.length;
    ensemble.indeterminate = cochees > 0 && cochees < toutes.length;
  };
  return { element: ensemble, synchroniser };
}

// ---------- Les valeurs : aujourd'hui, puis après ----------

function colonnesDesValeurs(avecCases: boolean, avecQui: boolean): { colonnes: string; pile: string } {
  const caseEnTete = avecCases ? '16px ' : '';
  return {
    colonnes: `${caseEnTete}${avecQui ? 'max-content ' : ''}max-content 14px minmax(0,1fr)`,
    pile: `${caseEnTete}${avecQui ? 'fit-content(45%) ' : '14px '}minmax(0,1fr)`,
  };
}

function creerEncartDeValeurs(encart: EncartDeValeurs, gestes: GestesDeCarte, textes: TextesDeCarte, mesure: MesureDeEncart): HTMLElement {
  const avecCases = encart.cases === true;
  const avecQui = encart.lignes.some((ligne) => ligne.qui !== undefined && ligne.qui.length > 0);
  const racine = element('div');
  racine.className = 'carte-constat-encart carte-constat-valeurs';
  racine.dataset.forme = 'valeurs';
  if (avecQui) racine.classList.add('carte-constat-avec-qui');
  const { colonnes, pile } = colonnesDesValeurs(avecCases, avecQui);
  racine.style.setProperty('--cols', colonnes);
  racine.style.setProperty('--cols-etroit', pile);

  const cases: HTMLInputElement[] = [];
  let ensemble: ReturnType<typeof creerCaseDEnsemble> | null = null;

  /** Une ligne : la case, le « qui » et la paire avant, flèche, après, dans les mêmes cellules que toutes les autres. */
  const ligne = (titres: boolean, caseDeLigne: Node | null, qui: Node[], avant: Node[], fleche: string, apres: Node[]): HTMLElement => {
    const noeud = element('div');
    noeud.className = 'carte-constat-ligne';
    if (titres) noeud.classList.add('carte-constat-titres');
    if (avecCases) {
      const cellule = element('span', ...(caseDeLigne ? [caseDeLigne] : []));
      cellule.className = 'carte-constat-case';
      noeud.append(cellule);
    }
    if (avecQui) {
      const cellule = element('span', ...qui);
      cellule.className = 'carte-constat-qui';
      noeud.append(cellule);
    }
    const paire = element('span');
    paire.className = 'carte-constat-paire';
    const avantCellule = element('span', ...avant);
    avantCellule.className = 'carte-constat-avant';
    const flecheCellule = element('span', fleche);
    flecheCellule.className = 'carte-constat-fleche';
    const apresCellule = element('span', ...apres);
    apresCellule.className = 'carte-constat-apres';
    paire.append(avantCellule, flecheCellule, apresCellule);
    noeud.append(paire);
    return noeud;
  };
  const texte = (valeur: string): Node[] => [document.createTextNode(valeur)];

  if (avecCases && encart.lignes.filter((donnee) => donnee.sansCase !== true).length > 1) {
    ensemble = creerCaseDEnsemble(textes.toutCocher, () => cases, (cochee) => gestes.toutesCochees?.(cochee));
    ensemble.element.disabled = encart.casesInactives === true;
  }
  racine.append(ligne(true, ensemble?.element ?? null, encart.titreQui === undefined ? [] : texte(encart.titreQui), texte(encart.titreAvant), '', texte(encart.titreApres)));

  for (const donnee of encart.lignes) {
    let caseDeLigne: HTMLInputElement | null = null;
    if (avecCases && donnee.sansCase !== true) {
      caseDeLigne = creerCaseACocher(texteDesMorceaux(donnee.qui ?? donnee.avant), (cochee) => {
        ensemble?.synchroniser();
        gestes.ligneCochee?.(donnee.id, cochee);
      });
      caseDeLigne.checked = donnee.cochee !== false;
      caseDeLigne.disabled = encart.casesInactives === true;
      cases.push(caseDeLigne);
    }
    racine.append(ligne(false, caseDeLigne, rendreLesMorceaux(donnee.qui ?? []), rendreLesMorceaux(donnee.avant), glypheDe('avant-apres'), rendreLesMorceaux(donnee.apres)));
  }
  ensemble?.synchroniser();
  suivreLaLargeur(racine, mesure);
  return racine;
}

// ---------- Les objets : les variables d'un défaut ----------

/** La valeur d'une colonne : la pastille puis le code d'une couleur, un texte, ou le mot posé sur son fond puis le contraste. */
function creerValeurDeLigne(valeur: ValeurDeLigne, textes: TextesDeCarte): HTMLElement {
  const racine = element('span');
  racine.className = 'carte-constat-valeur';
  if ('couleur' in valeur) racine.append(creerPastilleDeCouleur(valeur.couleur), valeur.couleur);
  else if ('texte' in valeur) racine.append(valeur.texte);
  else if ('paire' in valeur) racine.append(...valeur.paire.couleurs.map(c => creerPastilleDeCouleur(c)), valeur.paire.contraste);
  else {
    const exemple = element('i', textes.exempleDeTexte);
    exemple.className = 'carte-constat-exemple';
    exemple.style.color = valeur.exemple.encre;
    exemple.style.background = valeur.exemple.fond;
    racine.append(exemple, valeur.exemple.contraste);
  }
  return racine;
}

/** Le nom et son détail, puis avant, flèche et après. La feuille les range en colonnes, ou sous le nom quand l'encart est étroit. */
function creerContenuDObjet(donnee: LigneDObjet, textes: TextesDeCarte, gestes: GestesDeCarte): HTMLElement[] {
  const nom = element('span', ...rendreLesMorceaux(donnee.nom));
  nom.className = 'carte-constat-objet-nom';
  if (donnee.detail !== undefined) {
    const detail = element('small', donnee.detail);
    detail.className = 'carte-constat-objet-detail';
    nom.append(detail);
  }
  if (donnee.raison) { const raison = element('small', donnee.raison); raison.className = 'carte-constat-objet-detail'; nom.append(raison); }
  if (donnee.action !== undefined) {
    const action = donnee.action;
    const bouton = element('button', action.libelle) as HTMLButtonElement;
    bouton.type = 'button';
    bouton.className = 'btn-texte';
    bouton.disabled = action.inactive === true;
    if (action.nomAccessible !== undefined) bouton.setAttribute('aria-label', action.nomAccessible);
    bouton.addEventListener('click', evenement => {
      evenement.preventDefault();
      evenement.stopPropagation();
      gestes.action?.(action.id);
    });
    nom.append(bouton);
  }
  if (donnee.avant === undefined && donnee.apres === undefined) return [nom];
  const avant = element('span', ...(donnee.avant === undefined ? [] : [creerValeurDeLigne(donnee.avant, textes)]));
  avant.className = 'carte-constat-avant';
  const valeurs = element('span', avant);
  valeurs.className = 'carte-constat-objet-valeurs';
  if (donnee.apres !== undefined) {
    const fleche = element('span', glypheDe('avant-apres'));
    fleche.className = 'carte-constat-fleche';
    const apres = element('span', creerValeurDeLigne(donnee.apres, textes));
    apres.className = 'carte-constat-apres';
    valeurs.append(fleche, apres);
  }
  return [nom, valeurs];
}

/** La case d'une ligne d'objet et ses deux classes : la ligne est un `label`, un clic n'importe où coche. */
function celluleDeCase(...caseACocher: HTMLInputElement[]): HTMLElement {
  const cellule = element('span', ...caseACocher);
  cellule.className = 'carte-constat-case';
  return cellule;
}

/** `caseDEnsemble` faux : la liste est dans un point d'une carte de composant, dont la case coche toutes les lignes. */
function creerEncartDObjets(encart: EncartDObjets, gestes: GestesDeCarte, textes: TextesDeCarte, caseDEnsemble: boolean): HTMLElement {
  const avecCases = encart.cases === true;
  const inactives = encart.casesInactives === true;
  const racine = element('div');
  racine.className = 'carte-constat-encart carte-constat-objets';
  racine.dataset.forme = 'objets';
  if (!encart.lignes.some((ligne) => ligne.apres !== undefined)) racine.classList.add('carte-constat-objets-sans-apres');
  if (encart.titreAvant !== undefined) {
    const avant = element('span', encart.titreAvant);
    avant.className = 'carte-constat-avant';
    const valeurs = element('span', avant);
    valeurs.className = 'carte-constat-objet-valeurs';
    if (encart.titreApres !== undefined) {
      const apres = element('span', encart.titreApres);
      apres.className = 'carte-constat-apres';
      valeurs.append(element('span'), apres);
    }
    const titres = element('div', element('span'), valeurs);
    titres.className = 'carte-constat-objet carte-constat-titres';
    racine.append(titres);
  }

  const cases: HTMLInputElement[] = [];
  let ensemble: ReturnType<typeof creerCaseDEnsemble> | null = null;
  if (avecCases && caseDEnsemble && encart.lignes.filter((donnee) => donnee.sansCase !== true).length > 1) {
    ensemble = creerCaseDEnsemble(textes.toutCocher, () => cases, (cochee) => gestes.toutesCochees?.(cochee));
    ensemble.element.disabled = inactives;
    const mot = element('span', textes.toutCocher);
    const tete = element('label', celluleDeCase(ensemble.element), mot);
    tete.className = 'carte-constat-objet carte-constat-objet-cochable carte-constat-objets-ensemble';
    racine.append(tete);
  }

  const cachees: HTMLElement[] = [];
  encart.lignes.forEach((donnee, rang) => {
    const aUneCase = avecCases && donnee.sansCase !== true;
    const ligne = element(aUneCase ? 'label' : 'div');
    ligne.className = 'carte-constat-objet';
    if (aUneCase) {
      const caseDeLigne = creerCaseACocher(donnee.nomAccessible, (cochee) => {
        ensemble?.synchroniser();
        gestes.ligneCochee?.(donnee.id, cochee);
      });
      caseDeLigne.checked = donnee.cochee !== false;
      caseDeLigne.disabled = inactives;
      cases.push(caseDeLigne);
      ligne.classList.add('carte-constat-objet-cochable');
      ligne.append(celluleDeCase(caseDeLigne));
    } else if (avecCases) {
      // La cellule vide garde le nom sous celui des lignes à case.
      ligne.classList.add('carte-constat-objet-cochable');
      ligne.append(celluleDeCase());
    }
    ligne.append(...creerContenuDObjet(donnee, textes, gestes));
    if (encart.visibles !== undefined && rang >= encart.visibles) {
      ligne.hidden = true;
      cachees.push(ligne);
    }
    racine.append(ligne);
  });
  ensemble?.synchroniser();

  if (cachees.length > 0 && encart.suite !== undefined) racine.append(creerSuite(encart.suite, cachees));
  return racine;
}

/** Le bouton qui découvre sur place les lignes au-delà des premières. */
function creerSuite(libelle: string, cachees: readonly HTMLElement[]): HTMLElement {
  const suite = element('button', libelle);
  suite.type = 'button';
  suite.className = 'btn-texte carte-constat-objets-suite';
  suite.addEventListener('click', () => {
    for (const ligne of cachees) ligne.hidden = false;
    suite.remove();
    // Le bouton disparaît avec le focus : la première ligne découverte le reprend quand elle a une case.
    cachees[0]!.querySelector('input')?.focus();
  });
  return suite;
}

// ---------- Les réponses d'une question ----------

let rangDeGroupe = 0;

/** Une rampe de couleurs. Le rang manquant n'a pas de couleur ; le rang visé est cerné. */
function creerRampe(couleurs: readonly string[], manque?: number, cible?: number): HTMLElement {
  const rampe = element('span');
  rampe.className = 'carte-constat-rampe';
  couleurs.forEach((couleur, rang) => {
    const cellule = element('span');
    if (rang === manque) cellule.classList.add('carte-constat-manque');
    else {
      if (rang === cible) cellule.classList.add('carte-constat-cible');
      cellule.style.background = couleur;
    }
    rampe.append(cellule);
  });
  return rampe;
}

/** Le texte d'une réponse, puis sa mesure à droite : les réponses d'une question et les variables de même valeur d'un champ les posent de la même façon. */
function ajouterLeTexteEtLaMeta(ligne: HTMLElement, reponse: Pick<ReponseDeChoix, 'texte' | 'meta'>): void {
  const texte = element('span', ...rendreLesMorceaux(reponse.texte));
  texte.className = 'carte-constat-reponse-texte';
  ligne.append(texte);
  if (reponse.meta !== undefined) {
    const meta = element('span', reponse.meta);
    meta.className = 'carte-constat-reponse-meta';
    ligne.append(meta);
  }
}

const pourChercher = (texte: string): string => texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Le champ, la liste qui défile et la phrase d'une recherche vide. Le filtre se fait sur place : le champ garde son curseur. Une réponse choisie reste visible. */
function creerRechercheDeReponses(recherche: NonNullable<EncartDeChoix['recherche']>, liste: HTMLElement, lignes: readonly { radio: HTMLInputElement; ligne: HTMLElement }[], gestes: GestesDeCarte): HTMLElement[] {
  const champ = element('input');
  champ.type = 'search';
  champ.className = 'input carte-constat-saisie';
  champ.value = recherche.valeur;
  champ.placeholder = recherche.nomAccessible;
  champ.setAttribute('aria-label', recherche.nomAccessible);
  const vide = element('p', recherche.vide);
  vide.className = 'carte-constat-recherche-vide';
  vide.setAttribute('role', 'status');
  const textes = lignes.map(({ ligne }) => pourChercher(ligne.textContent ?? ''));
  const filtrer = (): void => {
    const mots = pourChercher(champ.value).split(/\s+/).filter(Boolean);
    let trouvees = 0;
    lignes.forEach(({ radio, ligne }, rang) => {
      const trouvee = mots.every((mot) => textes[rang]!.includes(mot));
      if (trouvee) trouvees += 1;
      ligne.hidden = !trouvee && !radio.checked;
    });
    vide.hidden = trouvees > 0;
  };
  champ.addEventListener('input', () => { filtrer(); gestes.saisieChangee?.(champ.value); });
  filtrer();
  return [champ, liste, vide];
}

function creerEncartDeChoix(encart: EncartDeChoix, gestes: GestesDeCarte, textes: TextesDeCarte): HTMLElement {
  rangDeGroupe += 1;
  const nom = `carte-constat-groupe-${rangDeGroupe}`;
  const racine = element('div');
  racine.className = 'carte-constat-encart';
  racine.dataset.forme = 'choix';
  if (encart.actuel !== undefined) {
    const titre = element('span', encart.actuel.titre);
    titre.className = 'carte-constat-colonne';
    const actuel = element('div', titre, element('span', ...rendreLesMorceaux(encart.actuel.valeur)));
    actuel.className = 'carte-constat-actuel';
    racine.append(actuel);
  }
  racine.append(colonne(encart.titre));
  const lignes: { radio: HTMLInputElement; ligne: HTMLElement }[] = [];
  const hote = encart.recherche === undefined ? racine : element('div');
  for (const reponse of encart.reponses) {
    const radio = element('input');
    radio.type = 'radio';
    radio.setAttribute('name', nom);
    radio.checked = reponse.id === encart.propose;
    const ligne = element('label');
    ligne.className = 'carte-constat-reponse';
    ligne.classList.toggle('carte-constat-choisi', radio.checked);
    ligne.append(radio);
    if (reponse.apercu !== undefined) {
      ligne.classList.add('carte-constat-avec-apercu');
      if (reponse.apercu.forme === 'rampe') ligne.append(creerRampe(reponse.apercu.couleurs));
      else {
        const exemple = element('span', textes.exempleDeBouton);
        exemple.className = 'carte-constat-apercu-bouton';
        exemple.style.background = reponse.apercu.fond;
        exemple.style.color = reponse.apercu.encre;
        ligne.append(exemple);
      }
    }
    ajouterLeTexteEtLaMeta(ligne, reponse);
    radio.addEventListener('change', () => {
      for (const suivie of lignes) suivie.ligne.classList.toggle('carte-constat-choisi', suivie.radio.checked);
      if (radio.checked) gestes.reponseChoisie?.(reponse.id);
    });
    lignes.push({ radio, ligne });
    ligne.hidden = encart.suite !== undefined && encart.visibles !== undefined && lignes.length > encart.visibles && !radio.checked && !reponse.toujoursVisible;
    hote.append(ligne);
  }
  if (encart.recherche !== undefined) {
    hote.className = 'carte-constat-reponses';
    racine.append(...creerRechercheDeReponses(encart.recherche, hote, lignes, gestes));
    return racine;
  }
  const cachees = lignes.flatMap(({ ligne }) => (ligne.hidden ? [ligne] : []));
  if (cachees.length > 0) racine.append(creerSuite(encart.suite!, cachees));
  return racine;
}

// ---------- La mesure, la liste, la rampe ----------

/** Le glyphe d'un contraste sous le seuil. Celui d'un contraste tenu est le repli texte du type `tenu`, dans le kit. */
const GLYPHE_SOUS_LE_SEUIL = '✕';

function creerEncartDeMesure(encart: EncartDeMesure, textes: TextesDeCarte): HTMLElement {
  const racine = element('div');
  racine.className = 'carte-constat-encart';
  racine.dataset.forme = 'mesure';
  const { gauche, apercu, contraste, seuil } = encart.titres;
  const titres = element('div', colonne(gauche), colonne(apercu), colonne(contraste), colonne(seuil), element('span'));
  titres.className = 'carte-constat-mesure-ligne carte-constat-titres';
  // Les titres sont des `div` de colonne ; le contraste se cale à droite, comme ses chiffres.
  titres.children[2]!.classList.add('carte-constat-droite');
  racine.append(titres);
  for (const donnee of encart.lignes) {
    const ligne = element('div');
    ligne.className = 'carte-constat-mesure-ligne';
    if (donnee.courante === true) ligne.classList.add('carte-constat-courante');
    // Sans les couleurs de la mesure, la cellule de l'aperçu reste vide : aucun carré inventé.
    const echantillon = element('span', donnee.encre === undefined || donnee.fond === undefined ? '' : 'Aa');
    if (donnee.encre !== undefined && donnee.fond !== undefined) {
      echantillon.className = 'carte-constat-echantillon';
      echantillon.style.color = donnee.encre;
      echantillon.style.background = donnee.fond;
    }
    const ratio = element('span', donnee.ratio);
    ratio.className = 'carte-constat-ratio';
    const seuilDeLaLigne = element('span', encart.seuil);
    seuilDeLaLigne.className = 'carte-constat-seuil';
    const etat = element('span', donnee.tenu ? texteDuType('tenu') : GLYPHE_SOUS_LE_SEUIL);
    etat.className = 'carte-constat-etat';
    etat.classList.add(donnee.tenu ? 'carte-constat-tenu' : 'carte-constat-sous-le-seuil');
    etat.setAttribute('title', donnee.tenu ? textes.seuilTenu : textes.sousLeSeuil);
    ligne.append(creerMention(sansListe(donnee.gauche)), echantillon, ratio, seuilDeLaLigne, etat);
    racine.append(ligne);
  }
  return racine;
}

function creerEncartDeListe(encart: EncartDeListe): HTMLElement {
  const racine = element('div');
  racine.className = 'carte-constat-encart';
  racine.dataset.forme = 'liste';
  if (encart.titre !== undefined) racine.append(colonne(encart.titre));
  for (const morceaux of encart.lignes) {
    const ligne = element('div', ...rendreLesMorceaux(morceaux));
    ligne.className = 'carte-constat-liste-ligne';
    racine.append(ligne);
  }
  return racine;
}

function creerEncartDeRampe(encart: EncartDeRampe): HTMLElement {
  const legende = element('span', ...rendreLesMorceaux(encart.legende));
  legende.className = 'carte-constat-legende';
  const rangee = element('div', creerRampe(encart.couleurs, encart.manque, encart.cible), legende);
  rangee.className = 'carte-constat-rangee';
  const racine = element('div', rangee);
  racine.className = 'carte-constat-encart';
  racine.dataset.forme = 'rampe';
  return racine;
}

function creerEncartDeSaisie(encart: EncartDeSaisie, gestes: GestesDeCarte): HTMLElement {
  rangDeGroupe += 1;
  const id = `carte-constat-saisie-${rangDeGroupe}`;
  const racine = element('div');
  racine.className = 'carte-constat-encart';
  racine.dataset.forme = 'saisie';
  const titre = element('label', encart.titre);
  titre.className = 'carte-constat-colonne';
  titre.setAttribute('for', id);
  const champ = element('input');
  champ.className = 'input carte-constat-saisie';
  champ.type = 'text';
  champ.id = id;
  champ.value = encart.valeur;
  champ.placeholder = encart.titre;
  champ.disabled = encart.inactive === true;
  champ.setAttribute('aria-label', encart.nomAccessible);
  champ.addEventListener('input', () => {
    if (!champ.disabled) gestes.saisieChangee?.(champ.value);
  });
  champ.addEventListener('keydown', (evenement) => {
    if ((evenement as KeyboardEvent).key !== 'Enter' || champ.disabled || champ.value.trim() === '' || (evenement as KeyboardEvent).isComposing) return;
    evenement.preventDefault();
    gestes.action?.(encart.action);
  });
  racine.append(titre, champ);
  if (encart.refus !== undefined) {
    const refus = creerAlerte('corriger', { texte: encart.refus });
    refus.id = `${id}-refus`;
    champ.setAttribute('aria-invalid', 'true');
    champ.setAttribute('aria-describedby', refus.id);
    racine.append(refus);
  }
  return racine;
}

// ---------- Les champs en dur d'un style et leurs variables de même valeur ----------

/** Une variable de même valeur : une ligne à lire, sans case ni bouton. La première cellule garde la place de la case des réponses. */
function creerLigneDeCandidate(reponse: ChampDeCarte['candidates'][number]): HTMLElement {
  const ligne = element('div', element('span'));
  ligne.className = 'carte-constat-reponse';
  ajouterLeTexteEtLaMeta(ligne, reponse);
  return ligne;
}

function creerUnChamp(champ: ChampDeCarte): HTMLElement {
  const racine = element('div');
  racine.className = 'page-stack';
  const ligne = element('div', element('span', ...rendreLesMorceaux(champ.ligne)));
  ligne.className = 'carte-constat-ligne';
  const encart = element('div', colonne(champ.titre));
  encart.className = 'carte-constat-encart carte-constat-champ';
  if (champ.vide !== undefined && champ.candidates.length === 0) {
    const vide = element('div', champ.vide);
    vide.className = 'carte-constat-liste-ligne';
    encart.append(vide);
  }
  for (const reponse of champ.candidates) encart.append(creerLigneDeCandidate(reponse));
  if (champ.suite !== undefined && champ.suite.candidates.length > 0) {
    const suite = element('details');
    suite.className = 'carte-constat-suite';
    const resume = element('summary', creerChevron('replie'), champ.suite.titre);
    resume.className = 'carte-constat-colonne';
    suite.append(resume);
    for (const reponse of champ.suite.candidates) suite.append(creerLigneDeCandidate(reponse));
    encart.append(suite);
  }
  racine.append(ligne, encart);
  return racine;
}

function creerEncartDeChamps(encart: EncartDeChamps): HTMLElement {
  const racine = element('div', ...encart.champs.map(creerUnChamp));
  racine.className = 'page-stack';
  racine.dataset.forme = 'champs';
  return racine;
}

/**
 * Les encarts d'une carte : celui de sa forme, puis l'effet d'une réponse tirée (`effet`), l'encart de valeurs d'une correction sous les
 * réponses ou sous le champ.
 */
export function creerEncartsDeCarte(encart: EncartDeCarte, gestes: GestesDeCarte, textes: TextesDeCarte, mesure: MesureDeEncart, caseDEnsemble = true): HTMLElement[] {
  const effet = encart.forme === 'choix' || encart.forme === 'saisie' ? encart.effet : undefined;
  return [creerEncartDeForme(encart, gestes, textes, mesure, caseDEnsemble), ...(effet === undefined ? [] : [creerEncartDeValeurs(effet, gestes, textes, mesure)])];
}

function creerEncartDeForme(encart: EncartDeCarte, gestes: GestesDeCarte, textes: TextesDeCarte, mesure: MesureDeEncart, caseDEnsemble: boolean): HTMLElement {
  switch (encart.forme) {
    case 'objets': return creerEncartDObjets(encart, gestes, textes, caseDEnsemble);
    case 'valeurs': return creerEncartDeValeurs(encart, gestes, textes, mesure);
    case 'choix': return creerEncartDeChoix(encart, gestes, textes);
    case 'saisie': return creerEncartDeSaisie(encart, gestes);
    case 'mesure': return creerEncartDeMesure(encart, textes);
    case 'liste': return creerEncartDeListe(encart);
    case 'champs': return creerEncartDeChamps(encart);
    case 'rampe': return creerEncartDeRampe(encart);
  }
}
