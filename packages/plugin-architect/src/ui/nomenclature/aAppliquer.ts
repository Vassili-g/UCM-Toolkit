import { estHorsUcm } from '@ucm-kit/core/nommage';
/**
 * Les renommages de la section Noms : une carte par groupe de renommages sous
 * trois intertitres, la carte repliée des noms non renommés, la confirmation et
 * la ligne qui suit une application. Toutes les cases arrivent décochées ;
 * « Tout cocher » et « Tout décocher » se posent sous la bande de la section.
 * Ce que le designer a coché vit dans `selection.ts` ; ce module le reflète dans
 * les cases. Il n'a pas de pied : le pied commun de l'onglet (`tokens/cochage.ts`)
 * lit son compte par le pont `PontDesRenommages` et lui demande d'écrire.
 *
 * Au-delà de `SEUIL_DE_LISTE` cartes, les cartes vont dans une liste virtuelle (`virtualisation.ts`) et ne sont créées qu'à leur
 * première apparition à l'écran. Une carte créée est gardée avec ses noms chargés, sa case et son dépliage, jusqu'au prochain bilan ;
 * les boucles de ce module ne parcourent que les cartes créées, et une carte nouvelle prend l'état du modèle, du filtre et de la
 * carte ciblée à sa création. Le seuil de repli de la section Noms (`tokens/panneau.ts`) est une autre règle.
 *
 * Le bouton d'une carte vers le tableau (`tokens/lienVersLeTableau.ts`) désigne les noms que la carte compte : ceux dont son groupe
 * décide la case, et sous le filtre de l'arbre ceux qu'elle montre.
 */
import { CONVENTIONS, REGISTRE_CASSES, REGISTRE_SEPARATEURS, libelleDuTerme, termeRetenu, type Convention } from '@ucm-kit/core/referentiel';
import { creerAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerCarteCochable, creerCaseACocher, creerIntertitre } from 'ucm-plugin-socle/src/ui/CarteCochable';
import { creerChevron } from 'ucm-plugin-socle/src/ui/Chevron';
import { createFeuille } from 'ucm-plugin-socle/src/ui/Feuille';
import type { Bilan, BloqueVue, GroupeVue, LigneVue, MessageDeNomenclature, ProtectionVue, ResultatVue } from '../../messages/nomenclature';
import type { Coquille } from './coquille';
import {
  cocherGroupe,
  cocherLigne,
  cocherTout,
  compterLesNomsCoches,
  compterLesNomsCochesParSorte,
  creerSelection,
  etatDuGroupe,
  ligneCochee,
  nombreCocheDuGroupe,
  oublierLesInclus,
  principalDe,
  reconcilier,
  restreindre,
  versSelection,
  type IdentifiantsInterroges,
  type ModeleDeSelection,
} from './selection';
import { apresUnePage, creerLaFile, nomsRestants, prochainDebut, sectionsDansLOrdre, segmentsDeNom, type SorteDeRegle } from './lignes';
import { annonceApresUneErreur, annonceDUneApplication, annonceDUneAnnulation, lignesDUneAnnulationNonVerifiee, texteDUneAnnulationRefusee, type Annonce, type Attente } from './annonce';
import { lignesDeProtection, totauxDeProtection } from './protection';
import { creerLaReserve, type Reserve } from './renommages';
import { TEXTES } from '../textes/nomenclature';
import { creerLaSuiteDuPied } from './suiteDuPied';
import { creerLesGestesDeSection, type CompteDesRenommages, type IssueDesRenommages, type PontDesRenommages } from '../tokens/cochage';
import { creerHoteDeCartes, type CarteDeSection } from '../virtualisation';
import { glypheDe } from 'ucm-plugin-socle/src/ui/Signe';
import { designationDesRenommages } from '../tokens/designationDesNoms';
import { cleDeNom, creerBasculeDeCarte, type AccesAuTableau, type BasculeDeCarte } from '../tokens/lienVersLeTableau';

type Pastille = 'nouveau' | 'bloque' | 'protege' | 'non-verifie';

/** Un texte entre accents graves met ces mots en code (voir `textes.ts`). */
export function poserLeTexte(element: HTMLElement, texte: string): void {
  element.replaceChildren(
    ...texte.split('`').map((morceau, rang) => {
      if (rang % 2 === 0) return document.createTextNode(morceau);
      const code = document.createElement('code');
      code.textContent = morceau;
      return code;
    }),
  );
}

function libelleDeConvention(convention: Convention): string {
  const connue = CONVENTIONS.find(({ convention: autre }) => autre.casse === convention.casse && autre.separateur === convention.separateur);
  if (connue) return connue.libelle.fr;
  const casse = termeRetenu(REGISTRE_CASSES, convention.casse);
  const separateur = termeRetenu(REGISTRE_SEPARATEURS, convention.separateur);
  return `${casse ? libelleDuTerme(casse, 'fr') : convention.casse} · ${(separateur ? libelleDuTerme(separateur, 'fr') : convention.separateur).toLowerCase()}`;
}

/** L'écriture d'une convention dans la tête d'une carte : son spécimen du kit, ou son libellé quand la convention n'y figure pas. */
export function specimenDeConvention(convention: Convention): string {
  const connue = CONVENTIONS.find(({ convention: autre }) => autre.casse === convention.casse && autre.separateur === convention.separateur);
  return connue ? connue.specimen.fr : libelleDeConvention(convention);
}

/** Le détail d'une carte sous sa tête, d'après la règle du groupe. */
function detailDuGroupe(groupe: GroupeVue): string {
  const { regle } = groupe;
  switch (regle.sorte) {
    case 'terme':
      return regle.categorie === null
        ? TEXTES.detailDeTerme(groupe.variables, groupe.collections, groupe.aussiDEcriture)
        : TEXTES.detailDeTaille(regle.categorie, groupe.variables);
    case 'ecriture':
      return TEXTES.nombreDeNoms(groupe.variables, groupe.collections);
    case 'collection':
      return groupe.variables > 0 ? `${TEXTES.collectionUcm} · ${TEXTES.nombreDeNoms(groupe.variables, 0)}` : TEXTES.collectionUcm;
    case 'nom-publie':
      return TEXTES.detailDeNomsCompatibles(groupe.variables);
  }
}

function fabriquerChange(avant: string, apres: string, autres: number): HTMLElement {
  const change = document.createElement('span');
  change.className = 'change';
  const codeAvant = document.createElement('code');
  codeAvant.className = 'avant';
  codeAvant.textContent = avant;
  const fleche = document.createElement('span');
  fleche.className = 'fleche';
  fleche.textContent = glypheDe('avant-apres');
  const codeApres = document.createElement('code');
  codeApres.className = 'apres';
  codeApres.textContent = apres;
  change.append(codeAvant, fleche, codeApres);
  if (autres > 0) {
    const plus = document.createElement('span');
    plus.className = 'plus';
    plus.textContent = `${glypheDe('ajouter')}${autres}`;
    change.append(plus);
  }
  return change;
}

function fabriquerPastille(variante: Pastille): HTMLElement {
  const pastille = document.createElement('span');
  pastille.className = 'noms-pastille';
  switch (variante) {
    case 'nouveau':
      pastille.classList.add('pastille-nouveau');
      pastille.textContent = TEXTES.pastilleNouveau;
      break;
    case 'bloque':
      pastille.classList.add('pastille-bloque');
      pastille.textContent = TEXTES.pastilleBloque;
      break;
    case 'protege':
      pastille.classList.add('pastille-protege');
      pastille.textContent = TEXTES.pastilleProtege;
      break;
    case 'non-verifie':
      pastille.classList.add('pastille-non-verifie');
      pastille.textContent = TEXTES.pastilleNonVerifie;
      break;
  }
  return pastille;
}

/** L'origine d'une règle de terme : du texte gris, sans fond. */
function fabriquerOrigine(origine: 'ucm' | 'personnalise'): HTMLElement {
  const element = document.createElement('span');
  element.className = 'origine';
  element.textContent = origine === 'ucm' ? TEXTES.pastilleUcm : TEXTES.pastillePersonnalise;
  return element;
}

function fabriquerJeton(texte: string, variante: 'retire' | 'retenu' | 'neutre'): HTMLElement {
  const jeton = document.createElement('span');
  switch (variante) {
    case 'retire':
      jeton.className = 'jeton jeton-retire';
      break;
    case 'retenu':
      jeton.className = 'jeton jeton-retenu';
      break;
    case 'neutre':
      jeton.className = 'jeton jeton-neutre';
      break;
  }
  jeton.textContent = texte;
  return jeton;
}

/** Terme et collection : la forme qui disparaît, puis celle qui la remplace. Écriture : la phrase, puis le spécimen. */
function fabriquerLaTete(groupe: GroupeVue): HTMLElement {
  const tete = document.createElement('span');
  tete.className = 'regle-ligne';
  const { regle } = groupe;
  if (regle.sorte === 'ecriture') {
    const phrase = document.createElement('span');
    phrase.className = 'phrase-regle';
    phrase.textContent = TEXTES.ecrireEn[regle.categorie];
    tete.append(phrase, fabriquerJeton(specimenDeConvention(regle.convention), 'neutre'));
    return tete;
  }
  if (regle.sorte === 'nom-publie') {
    const phrase = document.createElement('span');
    phrase.className = 'phrase-regle';
    phrase.textContent = TEXTES.remplacerLesSignesParUnTiret;
    tete.append(phrase);
    return tete;
  }
  const fleche = document.createElement('span');
  fleche.className = 'fleche';
  fleche.textContent = glypheDe('avant-apres');
  tete.append(fabriquerJeton(groupe.avant, 'retire'), fleche, fabriquerJeton(groupe.apres, 'retenu'));
  return tete;
}

/** Un nom découpé en segments : seuls ceux de `marques` prennent la couleur de leur colonne. Le texte entre deux segments marqués reste un seul morceau. */
export function poserLesSegments(parent: HTMLElement, nom: string, marques: readonly number[], colonne: 'ancien' | 'nouveau'): void {
  let texte = '';
  segmentsDeNom(nom, marques).forEach((segment, rang) => {
    if (!segment.marque) {
      texte += `${rang > 0 ? '/' : ''}${segment.texte}`;
      return;
    }
    const devant = `${texte}${rang > 0 ? '/' : ''}`;
    if (devant !== '') parent.append(document.createTextNode(devant));
    texte = '';
    const marque = document.createElement('span');
    if (colonne === 'ancien') marque.className = 'seg-ancien';
    else marque.className = 'seg-nouveau';
    marque.textContent = segment.texte;
    parent.append(marque);
  });
  if (texte !== '') parent.append(document.createTextNode(texte));
}

/** La ligne d'un nom : le nom actuel, puis le nom après l'application. Sous 520 px, le second passe sous le premier, précédé de « → ». */
function fabriquerLaLigne(ligne: LigneVue, caseACocher: HTMLInputElement): HTMLElement {
  const diff = document.createElement('div');
  diff.className = 'diff';
  const avant = document.createElement('span');
  avant.className = 'chemin';
  poserLesSegments(avant, ligne.ancien, ligne.marques, 'ancien');
  const apres = document.createElement('span');
  apres.className = 'chemin-apres';
  const fleche = document.createElement('span');
  fleche.className = 'fleche-ligne';
  fleche.textContent = `${glypheDe('avant-apres')} `;
  apres.append(fleche);
  poserLesSegments(apres, ligne.nouveau, ligne.marques, 'nouveau');
  diff.append(caseACocher, avant, apres);
  return diff;
}

/** La légende des deux colonnes, une fois par carte dépliée. */
function fabriquerLaLegende(): HTMLElement {
  const legende = document.createElement('div');
  legende.className = 'colonnes-tete';
  const avant = document.createElement('span');
  avant.textContent = TEXTES.legendeAujourdhui;
  const apres = document.createElement('span');
  apres.textContent = TEXTES.legendeApres;
  legende.append(document.createElement('span'), avant, apres);
  return legende;
}

export interface DemandeDeConfirmation {
  readonly variables: number;
  readonly collections: number;
  /** Appelée après la fermeture de la feuille, quand le designer confirme. */
  readonly renommer: () => void;
  /** Appelée à chaque fermeture, confirmation comprise. */
  readonly auRetour?: () => void;
  /** Appelée après `auRetour` quand la feuille se ferme sans confirmation : Retour, croix, Échap ou clic sur le voile. */
  readonly abandonner?: () => void;
}

interface DemandeDeFeuille {
  readonly titre: string;
  readonly corps: HTMLElement;
  readonly libelleDuRetour: string;
  readonly libelleDeLaConfirmation: string;
  /** Appelée après la fermeture de la feuille, quand le designer confirme. */
  readonly confirmer: () => void;
  /** Appelée à chaque fermeture, confirmation comprise. */
  readonly auRetour?: () => void;
  /** Appelée après `auRetour` quand la feuille se ferme sans confirmation. */
  readonly abandonner?: () => void;
}

/**
 * La feuille de confirmation du socle, commune à l'application et à l'annulation
 * d'un renommage. Le focus arrive sur le bouton de retour et revient au bouton
 * qui a ouvert la feuille à sa fermeture.
 */
export function ouvrirUneFeuilleDeConfirmation({ titre, corps, libelleDuRetour, libelleDeLaConfirmation, confirmer, auRetour, abandonner }: DemandeDeFeuille): { fermer(): void } {
  let confirmee = false;
  const retour = createButton({ label: libelleDuRetour, variant: 'secondary', onClick: () => feuille.fermer() });
  const valider = createButton({
    label: libelleDeLaConfirmation,
    onClick: () => {
      confirmee = true;
      feuille.fermer();
      confirmer();
    },
  });
  const pied = document.createElement('div');
  pied.className = 'feuille-actions';
  const groupe = document.createElement('span');
  groupe.className = 'feuille-groupe';
  groupe.append(retour, valider);
  pied.append(document.createElement('span'), groupe);

  const feuille = createFeuille({
    titre,
    corps,
    pied,
    onFermer: () => {
      auRetour?.();
      if (!confirmee) abandonner?.();
    },
  });
  retour.focus();
  return { fermer: () => feuille.fermer() };
}

/** La confirmation qui précède chaque application. */
export function ouvrirConfirmation({ variables, collections, renommer, auRetour, abandonner }: DemandeDeConfirmation): { fermer(): void } {
  const faits = document.createElement('ul');
  faits.className = 'faits';
  const changement = TEXTES.nomsQuiChangent(variables, collections);
  const premier = document.createElement('li');
  const enGras = document.createElement('b');
  enGras.textContent = changement.noms;
  premier.append(enGras, changement.suite);
  const suivants = [TEXTES.liaisonsConservees, TEXTES.fichiersUtilisateurs, TEXTES.prochainExport].map((texte) => {
    const fait = document.createElement('li');
    fait.textContent = texte;
    return fait;
  });
  faits.append(premier, ...suivants);
  return ouvrirUneFeuilleDeConfirmation({
    titre: TEXTES.titreDeLaConfirmation(variables + collections),
    corps: faits,
    libelleDuRetour: TEXTES.retour,
    libelleDeLaConfirmation: TEXTES.renommer,
    confirmer: renommer,
    auRetour,
    abandonner,
  });
}

interface CarteDeGroupe {
  readonly groupe: GroupeVue;
  readonly element: HTMLElement;
  /** Le bouton de la carte vers le tableau des variables. */
  readonly bascule: BasculeDeCarte;
  /** Déplie la carte, la montre et y pose le focus ; sans effet quand elle n'a rien à déplier. */
  deplier(): void;
  /** Montre les seuls noms du filtre ; `null` rend les noms que la carte a chargés elle-même. */
  filtrer(lignes: readonly LigneVue[] | null): void;
  /** Remet les cases, le détail et le bouton des autres noms d'accord avec le modèle. */
  rafraichir(): void;
  recevoirLesLignes(message: Extract<MessageDeNomenclature, { type: 'lignes' }>): void;
  /** Rend la main au bouton des autres noms quand la lecture qu'il attendait a échoué. */
  recevoirUneErreur(demande: number): void;
}

export interface OptionsDeCorrections {
  /** Vrai quand le nom (une variable, ou une collection) fait partie de la collection de l'arbre. */
  readonly appartient: (identifiant: string, collection: string) => boolean;
  /** Absent : aucune carte n'a de bouton vers le tableau des variables. */
  readonly tableau?: AccesAuTableau | null;
}

/**
 * Monte les renommages dans `coquille.panneaux.aAppliquer.contenu` et suit les
 * messages de la coquille : un `bilan` reconstruit les cartes, une `application`
 * pose la ligne du résultat. Sous le filtre de l'arbre, les cartes et le compte du
 * pont ne comptent que les noms de la collection choisie, et l'application n'écrit
 * qu'eux. Le pont est rangé dans la coquille : le pied commun l'y lit.
 */
export function monterAAppliquer(coquille: Coquille, { appartient, tableau = null }: OptionsDeCorrections): Reserve {
  const { frontiere } = coquille;
  const reserve = creerLaReserve(frontiere);
  let bilan: Bilan | null = null;
  let modele: ModeleDeSelection = creerSelection([]);
  /** Les cartes créées : toutes dans une section courte, celles venues à l'écran dans une liste longue. */
  let cartes: CarteDeGroupe[] = [];
  const cartesParCle = new Map<string, CarteDeGroupe>();
  /** La carte des noms non renommés, créée avec le bilan. */
  let nonRenommes: HTMLElement | null = null;
  /** Les clés des éléments posés dans la liste : sans changement, la liste n'est pas reposée et le focus reste. */
  let clesPosees: string | null = null;
  let annonce: Annonce | null = null;
  /** Ce que le designer a demandé en dernier et dont la réponse n'est pas revenue. */
  let attente: Attente | null = null;
  /** La lecture `selection` envoyée après un bilan, avec les identifiants qu'elle interroge. Appliquer reste indisponible tant qu'elle est en vol. */
  let lectureDeLaSelection: { readonly demande: number; readonly interroges: IdentifiantsInterroges } | null = null;
  let confirmation: { fermer(): void } | null = null;
  const deplies = new Set<string>();
  let nonRenommesDeplie = false;
  let boutonAnnuler: HTMLButtonElement | null = null;
  /** La demande de renommage que le pied commun a lancée et dont il attend l'issue. */
  const suiteDuPied = creerLaSuiteDuPied();
  const rappels = new Set<() => void>();

  const ligneDuResultat = document.createElement('div');
  ligneDuResultat.className = 'resultat';
  ligneDuResultat.setAttribute('role', 'status');
  ligneDuResultat.hidden = true;
  const liste = document.createElement('div');
  liste.className = 'liste';
  coquille.panneaux.aAppliquer.contenu.append(ligneDuResultat, liste);
  const hote = creerHoteDeCartes(liste);
  const gestes = creerLesGestesDeSection(() => cocherToutes(true), () => cocherToutes(false));
  gestes.hidden = true;
  coquille.tokens.poserLesGestes('noms', gestes);

  /** Le filtre de l'arbre sur Corrections : la collection choisie, et le prédicat des noms qu'elle retient. */
  function leFiltre(): { readonly nom: string; readonly retient: (ligne: LigneVue) => boolean } | null {
    const filtre = coquille.filtre();
    return filtre ? { nom: filtre.nom, retient: (ligne) => appartient(ligne.id, filtre.id) } : null;
  }

  /** Les noms que le filtre retient et qui sont cochés, quand toutes les pages sont lues ; `null` sans filtre ou pendant la lecture. */
  function nomsDuFiltre(): { readonly variables: number; readonly collections: number; readonly identifiants: readonly string[] } | null {
    const filtre = leFiltre();
    if (!filtre || !reserve.toutEstCharge()) return null;
    const retenus = reserve.retenus(filtre.retient);
    const collections = retenus.filter((retenu) => retenu.collection).length;
    return { variables: retenus.length - collections, collections, identifiants: retenus.map((retenu) => retenu.ligne.id) };
  }

  /** Les noms que l'application écrirait : ceux des groupes cochés, ou sous un filtre ceux que la collection retient. */
  function compter(): CompteDesRenommages {
    if (bilan?.reglesFutures === true) return { etat: 'regles-futures' };
    const filtre = leFiltre();
    const sousFiltre = nomsDuFiltre();
    if (filtre && !sousFiltre) return { etat: 'chargement' };
    if (filtre && sousFiltre) return { etat: 'pret', variables: sousFiltre.variables, collections: sousFiltre.collections, filtre: filtre.nom };
    return { etat: 'pret', ...compterLesNomsCochesParSorte(modele), filtre: null };
  }

  /** Dit au pied commun qu'un compte ou une attente a changé, et grise Annuler tant qu'une demande est en vol. */
  function synchroniserLePied(): void {
    if (boutonAnnuler) boutonAnnuler.disabled = attente !== null;
    for (const rappel of [...rappels]) rappel();
  }

  function cocherToutes(coche: boolean): void {
    modele = cocherTout(modele, coche);
    synchroniser();
  }

  /** Les noms du filtre pour une carte : `null` sans filtre ou tant que ses pages ne sont pas toutes lues. */
  function nomsRetenusPar(cle: string): readonly LigneVue[] | null {
    const filtre = leFiltre();
    return filtre && reserve.complete(cle) ? reserve.lignesDuGroupe(cle).filter(filtre.retient) : null;
  }

  /** Montre dans la carte les noms du filtre et la cache quand aucun de ses noms n'est retenu. */
  function ajusterLaCarte(carte: CarteDeGroupe): void {
    const lignes = nomsRetenusPar(carte.groupe.cle);
    carte.filtrer(lignes);
    carte.element.hidden = lignes !== null && lignes.length === 0;
    carte.bascule.relier();
  }

  /** Marque la carte que « Voir dans Corrections » vient d'ouvrir : bordure et fond bleus. */
  function marquerLaCarteCiblee(carte: CarteDeGroupe): void {
    const { onglet, carteDemandee } = coquille.etat();
    carte.element.classList.toggle('carte-ciblee', onglet === 'a-appliquer' && carte.groupe.cle === carteDemandee);
  }

  /** La carte d'un groupe, créée à la première demande avec l'état du modèle, du filtre et de la carte ciblée. */
  function obtenirLaCarte(groupe: GroupeVue): CarteDeGroupe {
    let carte = cartesParCle.get(groupe.cle);
    if (!carte) {
      carte = creerCarte(groupe, bilan?.generation ?? 0);
      cartesParCle.set(groupe.cle, carte);
      cartes.push(carte);
      ajusterLaCarte(carte);
      carte.rafraichir();
      marquerLaCarteCiblee(carte);
      // La vue ouverte sur une carte que ce bilan recrée attend les pages de son groupe pour se compléter.
      if (tableau?.lien.ouverte() === cleDeNom(groupe.cle)) reserve.chargerLeGroupe(groupe.cle);
    }
    return carte;
  }

  /** Les intertitres, les cartes que le filtre garde et la carte des noms non renommés, dans l'ordre de la liste. */
  function lesElements(): CarteDeSection[] {
    const elements: CarteDeSection[] = [];
    const groupes = bilan?.groupes ?? [];
    // Le compte de l'onglet ignore le filtre : l'alerte dit combien de cartes il cache, pour qu'un compte sans carte ne trompe pas.
    const filtre = leFiltre();
    const caches = filtre ? groupes.filter((groupe) => nomsRetenusPar(groupe.cle)?.length === 0).length : 0;
    if (filtre && caches > 0) elements.push({ cle: `caches:${caches}:${filtre.nom}`, intertitre: true, creer: () => creerAlerte('info', {
      texte: TEXTES.constatsCachesParLeFiltre(caches, filtre.nom),
      actions: [createButton({ label: TEXTES.enleverLeFiltre, variant: 'texte', onClick: () => coquille.enleverLeFiltre() })],
    }) });
    for (const { sorte, groupes: dedans } of sectionsDansLOrdre(groupes.map((groupe) => ({ groupe, regle: groupe.regle })))) {
      const gardes = dedans.filter(({ groupe }) => nomsRetenusPar(groupe.cle)?.length !== 0);
      if (gardes.length === 0) continue;
      elements.push({ cle: `intertitre:${sorte}`, intertitre: true, creer: () => creerIntertitre(TITRES_DES_SECTIONS[sorte]) });
      for (const { groupe } of gardes) elements.push({ cle: groupe.cle, creer: () => obtenirLaCarte(groupe).element });
    }
    const noms = nonRenommes;
    if (noms) elements.push({ cle: 'non-renommes', intertitre: true, creer: () => noms });
    return elements;
  }

  function poserLesCartes(): void {
    const elements = lesElements();
    const cles = elements.map(({ cle }) => cle).join('\u0000');
    if (cles === clesPosees) return;
    clesPosees = cles;
    hote.poser(elements, true);
  }

  /** Montre dans chaque carte les noms du filtre, retire les cartes sans nom retenu, et pose le compte de l'onglet. */
  function appliquerLeFiltre(): void {
    const filtre = leFiltre();
    if (filtre) reserve.charger();
    for (const carte of cartes) ajusterLaCarte(carte);
    poserLesCartes();
    const sousFiltre = nomsDuFiltre();
    coquille.poserLeCompteDesCorrections(sousFiltre ? sousFiltre.variables + sousFiltre.collections : null);
    synchroniser();
  }

  function synchroniser(): void {
    for (const carte of cartes) carte.rafraichir();
    reserve.poserLaSelection(modele);
    gestes.hidden = modele.ordre.length === 0;
    synchroniserLePied();
  }

  function creerCarte(groupe: GroupeVue, generation: number): CarteDeGroupe {
    const { cle } = groupe;
    const total = groupe.variables + groupe.collections;
    const connues = new Set(groupe.apercu.map((ligne) => ligne.id));
    const rangs: { readonly ligne: LigneVue; readonly caseACocher: HTMLInputElement; readonly element: HTMLElement }[] = [];
    /** Les noms que la carte a chargés elle-même : ses trois premiers, puis les pages demandées. */
    const chargees: LigneVue[] = [];
    /** Les noms que le filtre de l'arbre fait montrer à la carte, `null` sans filtre. */
    let filtrees: readonly LigneVue[] | null = null;
    let file = creerLaFile(generation, total, groupe.apercu.length);
    /** Vrai tant que la file enchaîne les pages après le clic sur le bouton des autres noms. */
    let enChargement = false;
    let demandee: { readonly debut: number; readonly demande: number } | null = null;

    const peutSeDeplier = groupe.apercu.length > 0 || nomsRestants(file) > 0;
    const detail = document.createElement('span');
    detail.className = 'meta';
    const aDroite: HTMLElement[] = [];
    if (groupe.regle.sorte === 'terme') aDroite.push(fabriquerOrigine(groupe.regle.origine === 'ucm' ? 'ucm' : 'personnalise'));
    if (groupe.nouveau) aDroite.push(fabriquerPastille('nouveau'));
    const carteUi = creerCarteCochable({
      libelleDeLaCase: TEXTES.renommerUnGroupe(groupe.avant, groupe.apres),
      auChangement: () => {
        modele = cocherGroupe(modele, cle, etatDuGroupe(modele, cle) !== 'coche');
        synchroniser();
      },
      depliable: peutSeDeplier,
      deplie: deplies.has(cle),
      auDepliage: (deplie) => {
        if (deplie) deplies.add(cle);
        else deplies.delete(cle);
      },
      pile: [fabriquerLaTete(groupe), detail],
      droite: aDroite,
    });
    const { element, bouton, corps } = carteUi;
    /** Sous le filtre, les noms montrés. Sinon les noms lus dont ce groupe décide la case : un nom partagé appartient à une autre carte. */
    const nomsDesignes = (): readonly LigneVue[] => filtrees
      ?? [...new Map([...chargees, ...reserve.lignesDuGroupe(cle)].map((ligne) => [ligne.id, ligne])).values()]
        .filter((ligne) => principalDe(modele, ligne, cle) === cle);
    const bascule = creerBasculeDeCarte({
      tableau,
      cle: cleDeNom(cle),
      carte: element,
      tete: carteUi.tete,
      designer: (index) => designationDesRenommages(nomsDesignes(), index),
      total: () => (filtrees === null && groupe.variables > 0 && nomsDesignes().length < total ? groupe.variables : undefined),
      apresLOuverture: () => reserve.chargerLeGroupe(cle),
    });
    // Une carte qui ne se déplie plus (ses noms ont disparu) quitte la liste des cartes dépliées.
    if (!peutSeDeplier) deplies.delete(cle);
    const legende = fabriquerLaLegende();
    legende.hidden = groupe.apercu.length === 0;
    const ligneDesAutres = document.createElement('div');
    ligneDesAutres.className = 'rang';
    const boutonDesAutres = document.createElement('button');
    boutonDesAutres.type = 'button';
    boutonDesAutres.className = 'autres';
    const chargement = document.createElement('span');
    chargement.className = 'meta';
    chargement.textContent = TEXTES.chargementDesNoms;
    ligneDesAutres.append(document.createElement('span'), boutonDesAutres, chargement);
    corps.append(legende, ligneDesAutres);

    function ajouterUneLigne(ligne: LigneVue): void {
      const caseACocher = creerCaseACocher(ligne.ancien, (coche) => {
        modele = cocherLigne(modele, ligne, cle, coche);
        synchroniser();
      });
      const element = fabriquerLaLigne(ligne, caseACocher);
      rangs.push({ ligne, caseACocher, element });
      legende.hidden = false;
      ligneDesAutres.before(element);
    }
    for (const ligne of groupe.apercu) {
      chargees.push(ligne);
      ajouterUneLigne(ligne);
    }

    function rafraichirLesAutres(): void {
      const nombre = nomsRestants(file);
      ligneDesAutres.hidden = nombre === 0 || filtrees !== null;
      boutonDesAutres.hidden = enChargement;
      chargement.hidden = !enChargement;
      boutonDesAutres.textContent = TEXTES.afficherLesAutresNoms(nombre);
    }
    /** Rend la main au bouton : la file a fini, la génération a changé ou une lecture a échoué. */
    function arreterLaFile(): void {
      demandee = null;
      enChargement = false;
      rafraichirLesAutres();
    }
    function demanderLaPageSuivante(): void {
      const debut = prochainDebut(file, frontiere.generation());
      const demande = debut === null ? null : frontiere.lignes(cle, debut);
      if (debut === null || demande === null) {
        arreterLaFile();
        return;
      }
      demandee = { debut, demande };
      rafraichirLesAutres();
    }
    boutonDesAutres.addEventListener('click', () => {
      if (enChargement) return;
      enChargement = true;
      demanderLaPageSuivante();
    });

    function rafraichir(): void {
      const etat = etatDuGroupe(modele, cle);
      carteUi.poserLEtat(etat);
      const suites = [
        ...(etat === 'partiel' ? [TEXTES.nomsCochesDansLeGroupe(nombreCocheDuGroupe(modele, cle), total)] : []),
        ...(etat === 'vide' ? [TEXTES.nomsNonCoches(total)] : []),
      ];
      detail.textContent = [detailDuGroupe(groupe), ...suites].join(' · ');
      for (const { ligne, caseACocher } of rangs) caseACocher.checked = ligneCochee(modele, ligne, cle);
    }
    rafraichirLesAutres();

    return {
      groupe,
      element,
      bascule,
      deplier() {
        if (!peutSeDeplier) return;
        carteUi.deplier(true);
        element.scrollIntoView({ block: 'nearest' });
        bouton.focus();
      },
      filtrer(lignes) {
        const souhaite = lignes !== null;
        const memes = souhaite === (filtrees !== null) && (!souhaite || (lignes.length === rangs.length && lignes.every((ligne, rang) => ligne.id === rangs[rang].ligne.id)));
        filtrees = lignes;
        if (memes) return;
        rangs.length = 0;
        corps.replaceChildren(legende, ligneDesAutres);
        const montrees = lignes ?? chargees;
        legende.hidden = montrees.length === 0;
        for (const ligne of montrees) ajouterUneLigne(ligne);
        rafraichirLesAutres();
        rafraichir();
      },
      rafraichir,
      recevoirLesLignes(message) {
        if (message.groupe !== cle || !demandee || message.debut !== demandee.debut) return;
        demandee = null;
        const nouvelles: LigneVue[] = [];
        const vues = new Set(connues);
        for (const ligne of message.lignes) {
          if (vues.has(ligne.id)) continue;
          vues.add(ligne.id);
          nouvelles.push(ligne);
        }
        const suite = apresUnePage(file, { generation: message.generation, nouveaux: nouvelles.length });
        if (suite === null) {
          arreterLaFile();
          return;
        }
        file = suite;
        for (const ligne of nouvelles) {
          connues.add(ligne.id);
          chargees.push(ligne);
          if (filtrees === null) ajouterUneLigne(ligne);
        }
        rafraichir();
        bascule.relier();
        if (enChargement) demanderLaPageSuivante();
        else rafraichirLesAutres();
      },
      recevoirUneErreur(demande) {
        if (demandee?.demande !== demande) return;
        arreterLaFile();
      },
    };
  }

  function creerNonRenommes(bloques: readonly BloqueVue[], protections: readonly ProtectionVue[]): HTMLElement | null {
    if (bloques.length === 0 && protections.length === 0) return null;
    const { proteges, nonVerifiees } = totauxDeProtection(protections);
    const element = document.createElement('div');
    element.className = 'carte carte-muette';
    const tete = document.createElement('div');
    tete.className = 'tete tete-sans-coche';
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'tete-bouton';
    const titre = document.createElement('span');
    titre.textContent = TEXTES.nonRenommes(bloques.length, proteges, nonVerifiees);
    bouton.append(titre, creerChevron());
    tete.append(bouton);

    const corps = document.createElement('div');
    corps.className = 'noms-corps';
    for (const bloque of bloques) {
      const info = document.createElement('div');
      info.className = 'info';
      const pile = document.createElement('div');
      pile.className = 'pile';
      const explication = document.createElement('span');
      explication.className = 'meta';
      poserLeTexte(explication, bloque.chemin
        ? { 'meme-token': TEXTES.memeToken, 'token-et-groupe': TEXTES.tokenEtGroupe, 'meme-axe': TEXTES.memeAxe, 'axe-et-extensions': TEXTES.axeEtExtensions, 'meme-nom-css': TEXTES.memeNomCss }[bloque.chemin.motif](bloque.chemin.apres, bloque.chemin.autre)
        : TEXTES.nomBloque(bloque.collection, bloque.apres));
      pile.append(fabriquerChange(bloque.avant, bloque.apres, 0), explication);
      info.append(pile, fabriquerPastille('bloque'));
      corps.append(info);
    }
    for (const ligne of lignesDeProtection(protections)) {
      const info = document.createElement('div');
      info.className = 'info';
      const pile = document.createElement('div');
      pile.className = 'pile';
      const nombre = document.createElement('span');
      nombre.textContent = ligne.nombre;
      const explication = document.createElement('span');
      explication.className = 'meta';
      explication.textContent = ligne.explication;
      pile.append(nombre, explication);
      if (ligne.relancer) {
        pile.append(fabriquerAction(TEXTES.relancerLAnalyse, () => {
          frontiere.analyser();
        }));
      }
      info.append(pile, fabriquerPastille(ligne.pastille));
      corps.append(info);
    }

    function regler(deplie: boolean): void {
      nonRenommesDeplie = deplie;
      corps.hidden = !deplie;
      bouton.setAttribute('aria-expanded', String(deplie));
    }
    regler(nonRenommesDeplie);
    bouton.addEventListener('click', () => regler(corps.hidden));
    element.append(tete, corps);
    return element;
  }

  const TITRES_DES_SECTIONS: Readonly<Record<SorteDeRegle, string>> = {
    ecriture: TEXTES.intertitreConventions,
    terme: TEXTES.intertitreVocabulaire,
    collection: TEXTES.intertitreCollections,
    'nom-publie': TEXTES.intertitreNomsCompatibles,
  };

  /** Oublie les cartes du bilan précédent. La liste se pose au rappel de la réserve, que `reserve.reinitialiser` appelle. */
  function oublierLesCartes(): void {
    const groupes = bilan?.groupes ?? [];
    cartes = [];
    cartesParCle.clear();
    clesPosees = null;
    nonRenommes = bilan ? creerNonRenommes(bilan.bloques, bilan.protections) : null;
    // Un groupe disparu ne garde pas son état déplié.
    for (const cle of [...deplies]) if (!groupes.some((groupe) => groupe.cle === cle)) deplies.delete(cle);
  }

  function rendreLaLigneDuResultat(): void {
    boutonAnnuler = null;
    ligneDuResultat.hidden = annonce === null;
    ligneDuResultat.replaceChildren();
    if (!annonce) return;
    const succes = annonce.type === 'renomme';
    ligneDuResultat.classList.toggle('resultat-avertissement', !succes);
    const texte = document.createElement('div');
    texte.className = 'pile';
    const titre = document.createElement('span');
    const note = document.createElement('span');
    note.className = 'meta';
    let action: HTMLButtonElement | null = null;
    switch (annonce.type) {
      case 'renomme': {
        const coche = document.createElement('span');
        coche.setAttribute('aria-hidden', 'true');
        coche.textContent = '✓ ';
        titre.append(coche, TEXTES.nomsRenommes(annonce.renommes));
        note.textContent = [
          annonce.sautes > 0 ? TEXTES.nomsSautes(annonce.sautes) : '',
          annonce.nonVerifiees ? TEXTES.nonVerifieesNonRenommees(annonce.nonVerifiees) : '',
          annonce.bilanIllisible ? TEXTES.bilanIllisible : '',
        ].filter(Boolean).join(' ');
        if (annonce.annulable) {
          action = fabriquerAction(TEXTES.annuler, () => {
            const demande = frontiere.annulerLeDernier();
            attente = { sorte: 'annulation', demande };
            synchroniserLePied();
          });
          boutonAnnuler = action;
        }
        break;
      }
      case 'refuse':
      case 'refuse-non-verifiee':
      case 'annulation-refusee':
        if (annonce.type === 'refuse-non-verifiee') titre.textContent = TEXTES.rienNAEteRenommeNonVerifie;
        else if (annonce.type === 'refuse') {
          titre.textContent = annonce.cause === 'journal-impossible' ? TEXTES.journalImpossible : annonce.cause === 'regles-futures' ? TEXTES.reglesFutures : TEXTES.rienNAEteRenomme;
        } else titre.textContent = texteDUneAnnulationRefusee(annonce.cause, TEXTES.annulationRefusee);
        // Relire le fichier ne change pas la version qui a rangé les règles : seule la mise à jour du plugin le fait.
        if (!(annonce.type !== 'refuse-non-verifiee' && annonce.cause === 'regles-futures')) {
          action = fabriquerAction(TEXTES.relancerLAnalyse, () => {
            frontiere.analyser();
          });
        }
        break;
      case 'annulation-partielle':
        titre.textContent = TEXTES.nomsNonRetablis(annonce.sautes);
        break;
      case 'annulation-non-verifiee': {
        const [premiere, ...suite] = lignesDUneAnnulationNonVerifiee(annonce, 'renommages');
        titre.textContent = premiere;
        note.textContent = suite.join(' ');
        action = fabriquerAction(TEXTES.relancerLAnalyse, () => { frontiere.analyser(); });
        break;
      }
      case 'annulation-collection-exclue':
        titre.textContent = TEXTES.annulationDansUneCollectionExclue(annonce.retablis, annonce.exclues, 'renommages');
        if (annonce.autres > 0) note.textContent = TEXTES.annulationAutresNomsNonRetablis(annonce.autres);
        break;
    }
    texte.append(titre);
    if (note.textContent) texte.append(note);
    if (annonce.type === 'renomme' && annonce.annulable) {
      const gardes = document.createElement('span');
      gardes.className = 'meta';
      gardes.textContent = TEXTES.anciensNomsGardes;
      texte.append(gardes);
    }
    ligneDuResultat.append(texte);
    if (action) ligneDuResultat.append(action);
    synchroniserLePied();
  }

  function fabriquerAction(libelle: string, auClic: () => void): HTMLButtonElement {
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'resultat-action';
    action.textContent = libelle;
    action.addEventListener('click', auClic);
    return action;
  }

  /**
   * Ouvre la confirmation, puis envoie les renommages cochés. `suite` reçoit l'issue : `abandon` si le designer refuse, `echec` si
   * rien ne peut s'écrire ou si le sandbox refuse ou échoue, `ecrit` quand le fichier a été relu après l'écriture.
   */
  function appliquer(suite: (issue: IssueDesRenommages) => void): void {
    const sousFiltre = nomsDuFiltre();
    const nombre = sousFiltre ? sousFiltre.variables + sousFiltre.collections : compterLesNomsCoches(modele);
    if ((leFiltre() && !sousFiltre) || bilan?.reglesFutures === true || nombre === 0 || attente || lectureDeLaSelection || confirmation || suiteDuPied.enCours()) {
      suite('echec');
      return;
    }
    const { variables, collections } = sousFiltre ?? compterLesNomsCochesParSorte(modele);
    // Sous le filtre, seuls les noms affichés s'écrivent : aucun groupe n'est envoyé, chaque nom l'est par son identifiant.
    const selection = sousFiltre ? { groupes: [], exclus: [], inclus: sousFiltre.identifiants } : versSelection(modele);
    confirmation = ouvrirConfirmation({
      variables,
      collections,
      auRetour: () => {
        confirmation = null;
      },
      abandonner: () => suite('abandon'),
      renommer: () => {
        const demande = frontiere.appliquer(selection);
        if (demande === null) {
          suite('echec');
          return;
        }
        attente = { sorte: 'application', demande };
        suiteDuPied.attendre(demande, suite);
        synchroniserLePied();
      },
    });
  }

  function traiterLeBilan(nouveau: Bilan, demande: number | null): void {
    confirmation?.fermer();
    bilan = nouveau;
    modele = reconcilier(modele, nouveau.groupes, estHorsUcm(nouveau.architecture));
    attente = null;
    lectureDeLaSelection = null;
    oublierLesCartes();
    reserve.reinitialiser(nouveau);
    appliquerLeFiltre();
    rendreLaLigneDuResultat();
    verifierLaSelection();
    if (demande !== null) suiteDuPied.recevoirLeBilan(demande);
  }

  /** `reconcilier` ne connaît que les groupes : le sandbox dit quels exclus et quels inclus sont encore des renommages. */
  function verifierLaSelection(): void {
    if (modele.exclus.size === 0 && modele.inclus.size === 0) return;
    const interroges = { exclus: [...modele.exclus.keys()], inclus: [...modele.inclus.keys()] };
    const demande = frontiere.selection(interroges.exclus, interroges.inclus);
    if (demande === null) return;
    lectureDeLaSelection = { demande, interroges };
    synchroniserLePied();
  }

  function traiterLeResultat(resultat: ResultatVue, demande: number): void {
    if (resultat.sorte === 'annulation' && attente?.sorte !== 'annulation') return;
    if (resultat.sorte === 'application') {
      if (resultat.statut !== 'refuse') modele = oublierLesInclus(modele);
      annonce = annonceDUneApplication(resultat);
      // Les noms ont changé : une erreur de la relecture qui suit ne doit pas l'effacer.
      if (attente?.sorte === 'application' && attente.demande === demande) attente = { ...attente, recue: true };
    } else {
      annonce = annonceDUneAnnulation(resultat);
    }
    // Un refus n'est pas suivi d'un bilan : la main revient tout de suite.
    if (resultat.statut === 'refuse') attente = null;
    synchroniser();
    rendreLaLigneDuResultat();
    suiteDuPied.recevoirLeResultat(demande, resultat);
  }

  coquille.abonner((message) => {
    switch (message.type) {
      case 'initial':
      case 'analyse-demandee':
        annonce = null;
        attente = null;
        lectureDeLaSelection = null;
        confirmation?.fermer();
        // Une nouvelle lecture remet l'écran à zéro : l'application en cours n'a plus de suite.
        suiteDuPied.repartir();
        rendreLaLigneDuResultat();
        break;
      case 'bilan':
        traiterLeBilan(message.bilan, message.demande);
        break;
      case 'lignes':
        reserve.recevoir(message);
        for (const carte of cartes) carte.recevoirLesLignes(message);
        break;
      case 'noms-selection':
        if (lectureDeLaSelection?.demande !== message.demande) break;
        modele = restreindre(modele, lectureDeLaSelection.interroges, message.principaux);
        lectureDeLaSelection = null;
        synchroniser();
        break;
      case 'application':
        traiterLeResultat(message.resultat, message.demande);
        break;
      case 'erreur':
        reserve.echouer(message.demande);
        for (const carte of cartes) carte.recevoirUneErreur(message.demande);
        if (lectureDeLaSelection?.demande === message.demande) {
          lectureDeLaSelection = null;
          synchroniserLePied();
        }
        if (attente?.demande === message.demande) {
          annonce = annonceApresUneErreur(attente, annonce);
          attente = null;
          synchroniser();
          rendreLaLigneDuResultat();
        }
        suiteDuPied.recevoirUneErreur(message.demande);
        break;
      default:
        break;
    }
  });

  coquille.surCarteDemandee((cle) => {
    const groupe = bilan?.groupes.find((candidat) => candidat.cle === cle);
    if (!groupe) return;
    hote.montrer(cle);
    obtenirLaCarte(groupe).deplier();
  });
  coquille.lierLesRenommages({
    compte: compter,
    groupes: () => modele.ordre.length,
    occupe: () => attente !== null || lectureDeLaSelection !== null,
    toutCocher: () => cocherToutes(true),
    toutDecocher: () => cocherToutes(false),
    appliquer,
    abonner(rappel) {
      rappels.add(rappel);
      return () => {
        rappels.delete(rappel);
      };
    },
  });

  /** La carte qu'un clic dans la table ou « Voir dans Corrections » vient d'ouvrir prend la bordure et le fond bleus. */
  function cibler(): void {
    for (const carte of cartes) marquerLaCarteCiblee(carte);
  }

  let filtreMontre = coquille.filtre();
  coquille.surChangement(() => {
    cibler();
    const suivant = coquille.filtre();
    if (suivant?.id === filtreMontre?.id) return;
    filtreMontre = suivant;
    appliquerLeFiltre();
  });
  reserve.abonner(() => appliquerLeFiltre());

  tableau?.lien.surChangement(() => {
    for (const carte of cartes) carte.bascule.marquer();
  });
  tableau?.lien.surNouveauReleve(() => {
    for (const carte of cartes) carte.bascule.relier();
  });

  const dejaLu = coquille.etat().bilan;
  if (dejaLu) traiterLeBilan(dejaLu, null);
  else synchroniserLePied();
  return reserve;
}
