/**
 * La carte de constat : la façon unique de montrer un constat, une correction ou une question. Le kit donne les données
 * (`CarteDeConstat`, `referentiel/carte.ts`) ; ce fichier les dessine, et aucun plugin ne pose lui-même une tête, une ligne Où, un
 * encart ou une rangée d'actions. Les classes `carte-constat-*` viennent de `langage.css`.
 *
 * Six places, dans cet ordre : la tête, la ligne Où (le contexte), le quoi et la conséquence, l'encart, le geste, les actions. Une place
 * sans donnée n'est pas posée et ne laisse aucun écart. Les écarts sont ceux du socle (`langage.css`). Une action qui porte `enfoncee`
 * est une bascule : elle se pose dans la tête.
 *
 * La carte n'a pas d'état à elle : une case, un choix ou une action rappellent le plugin par `GestesDeCarte`, qui range l'état et
 * redessine. Seul l'état d'affichage suit sur place : la case d'en-tête d'un encart, partielle quand les lignes diffèrent, et la
 * réponse mise en avant. Aucun mot n'est écrit ici : ceux de la carte sont des données, ceux du rendu arrivent par `TextesDeCarte`.
 */
import type { ActionDeCarte, CarteDeConstat, EtatDeCarte, GabaritDeCarte, TypeDAlerte } from '@ucm-kit/core/referentiel';
import { creerGravite, marquerDuTon, poserTon } from './Alerte';
import { createButton } from './Button';
import { creerEncartsDeCarte, tientEnColonnes, type MesureDeEncart } from './EncartDeCarte';
import { creerListeDeMention, creerMention, creerSigneDeMention } from './Mention';
import { rendreLesMorceaux } from './Morceaux';
import { creerSvgDuSigne, glypheDe } from './Signe';

/** Ce que le designer fait sur une carte. Chaque rappel est facultatif : une carte sans case n'appelle ni `ligneCochee` ni `toutesCochees`. */
export interface GestesDeCarte {
  /** La case d'une ligne de l'encart de valeurs a changé. */
  readonly ligneCochee?: (idDeLigne: string, cochee: boolean) => void;
  /** La case d'en-tête a changé : toutes les lignes ont pris cet état. */
  readonly toutesCochees?: (cochee: boolean) => void;
  /** Une réponse de l'encart de choix est choisie. */
  readonly reponseChoisie?: (idDeReponse: string) => void;
  /** Le texte d'un encart de saisie change ; le plugin le conserve sans redessiner le champ actif. */
  readonly saisieChangee?: (valeur: string) => void;
  /** Une action est pressée, visible ou rangée sous « ⋯ ». */
  readonly action?: (idDAction: string) => void;
}

/** Les mots du rendu que les données de la carte ne portent pas. Palettes est bilingue : le plugin les donne dans sa langue. */
export interface TextesDeCarte {
  /** Le mot de la tête de chaque gravité. Absent : le mot français du kit (`TYPES_D_ALERTE`). */
  readonly gravites?: Readonly<Record<TypeDAlerte, string>>;
  /** Le mot de la tête d'un gabarit (« Correction », « Correction par modèle », « Question »). */
  readonly gabarits: Readonly<Record<GabaritDeCarte, string>>;
  /** Le mot d'un état. Appliquée, annulée et plus tard remplacent le mot de la tête ; périmée et ignorée l'écrivent à droite quand `meta` est absent. */
  readonly etats: Readonly<Record<EtatDeCarte, string>>;
  /** Le nom du bouton « ⋯ », aussi son titre au survol. */
  readonly plusDActions: string;
  /** Le nom de la case d'en-tête d'un encart de valeurs. */
  readonly toutCocher: string;
  /** Le titre de l'état d'une ligne de mesure dont le contraste atteint le seuil, et de celle qui reste dessous. */
  readonly seuilTenu: string;
  readonly sousLeSeuil: string;
  /** Le mot posé sur le bouton d'aperçu d'une réponse à exemple. */
  readonly exempleDeBouton: string;
}

const SIGNE_DE_LETAT: Readonly<Record<'appliquee' | 'annulee' | 'plus-tard' | 'gardee', string>> = {
  appliquee: 'applique',
  gardee: 'applique',
  annulee: 'defait',
  'plus-tard': 'plus-tard',
};

const estUneBascule = (action: ActionDeCarte): boolean => action.enfoncee !== undefined;

/**
 * Pose la bascule d'une carte à droite de `tete`, avant la mention d'origine (`.origine`) quand la tête en porte une. L'appui ne change
 * pas l'état du bouton : le plugin le pose par `marquerLaCarteMontree`, ou redessine la carte.
 */
export function poserLaBascule(tete: HTMLElement, action: ActionDeCarte, surAppui: () => void): HTMLButtonElement {
  const bascule = document.createElement('button');
  bascule.type = 'button';
  bascule.className = 'carte-constat-bascule';
  bascule.setAttribute('aria-pressed', String(action.enfoncee === true));
  bascule.disabled = action.inactive === true;
  if (action.nomAccessible !== undefined) bascule.setAttribute('aria-label', action.nomAccessible);
  if (action.signe !== undefined) bascule.append(creerSvgDuSigne(action.signe, 14));
  bascule.append(action.libelle);
  bascule.addEventListener('click', surAppui);
  const origine = Array.from(tete.children).find((enfant) => enfant.classList.contains('origine'));
  if (origine) origine.before(bascule);
  else tete.append(bascule);
  return bascule;
}

/** Cerne la carte dont la vue est ouverte et enfonce sa bascule, ou retire les deux, sans redessiner la carte. */
export function marquerLaCarteMontree(carte: HTMLElement, montree: boolean): void {
  carte.classList.toggle('carte-constat-montree', montree);
  carte.querySelector('.carte-constat-bascule')?.setAttribute('aria-pressed', String(montree));
}

/** Le mot neutre de la tête : le signe, puis le mot, à l'encre du texte. */
function creerMotNeutre(signe: string, mot: string): HTMLElement {
  const element = document.createElement('span');
  element.className = 'gravite';
  element.classList.add('carte-constat-mot-neutre');
  const dessin = creerSigneDeMention(signe);
  dessin.setAttribute('aria-hidden', 'true');
  element.append(dessin, mot);
  return element;
}

function creerMeta(carte: CarteDeConstat, textes: TextesDeCarte): HTMLElement | null {
  const etat = carte.etat;
  const motDEtat = etat === 'perimee' || etat === 'ignoree' ? textes.etats[etat] : undefined;
  const mot = carte.meta ?? motDEtat;
  if (mot === undefined) return null;
  const meta = document.createElement('span');
  meta.className = 'carte-constat-meta';
  if (etat === 'perimee') {
    const dessin = creerSigneDeMention('perime');
    dessin.setAttribute('aria-hidden', 'true');
    meta.append(dessin);
  }
  meta.append(mot);
  return meta;
}

/** Le type d'alerte de la tête quand la carte n'a pas de gabarit ni d'état qui le remplace. */
function graviteDe(carte: CarteDeConstat): TypeDAlerte | null {
  return carte.tete.gravite ?? null;
}

function creerTete(carte: CarteDeConstat, gestes: GestesDeCarte, textes: TextesDeCarte): HTMLElement {
  const tete = document.createElement('div');
  tete.className = 'carte-constat-tete';
  const etat = carte.etat;
  if (etat === 'appliquee' || etat === 'gardee' || etat === 'annulee' || etat === 'plus-tard') {
    const mot = creerMotNeutre(SIGNE_DE_LETAT[etat], textes.etats[etat]);
    if (etat === 'appliquee' || etat === 'gardee') poserTon(mot, 'tenu');
    tete.append(mot);
  } else {
    const gravite = graviteDe(carte);
    tete.append(gravite !== null ? creerGravite(gravite, textes.gravites?.[gravite]) : creerMotNeutre(carte.tete.gabarit as GabaritDeCarte, textes.gabarits[carte.tete.gabarit as GabaritDeCarte]));
  }
  const meta = creerMeta(carte, textes);
  if (meta !== null) tete.append(meta);
  const bascule = carte.actions?.find(estUneBascule);
  if (bascule !== undefined) poserLaBascule(tete, bascule, () => gestes.action?.(bascule.id));
  return tete;
}

/** Le liseré de la carte : celui de sa gravité, `tenu` pour une carte appliquée ou gardée, gris pour un gabarit ou un état neutre. */
function poserLeLisere(racine: HTMLElement, carte: CarteDeConstat): void {
  const etat = carte.etat;
  if (etat === 'appliquee' || etat === 'gardee') marquerDuTon(racine, 'tenu');
  else if (etat === 'annulee' || etat === 'plus-tard') racine.classList.add('a-ton', 'ton-neutre');
  else if (carte.tete.gravite !== undefined) marquerDuTon(racine, carte.tete.gravite);
  else racine.classList.add('a-ton', 'ton-neutre');
}

/** La tête, puis la ligne Où et la liste que déplie une de ses mentions. */
function creerContexte(carte: CarteDeConstat, gestes: GestesDeCarte, textes: TextesDeCarte): HTMLElement {
  const contexte = document.createElement('div');
  contexte.className = 'carte-constat-contexte';
  contexte.append(creerTete(carte, gestes, textes));
  if (carte.ou.length === 0) return contexte;
  const ligne = document.createElement('div');
  ligne.className = 'carte-constat-ou';
  const listes: HTMLElement[] = [];
  carte.ou.forEach((mention, rang) => {
    if (rang > 0) {
      const chevron = document.createElement('span');
      chevron.className = 'carte-constat-chevron';
      chevron.textContent = glypheDe('separateur');
      ligne.append(chevron);
    }
    const noeud = creerMention(mention);
    ligne.append(noeud);
    const liste = creerListeDeMention(mention, noeud);
    if (liste !== null) listes.push(liste);
  });
  contexte.append(ligne, ...listes);
  return contexte;
}

function creerQuoi(carte: CarteDeConstat): HTMLElement | null {
  const aQuoi = carte.quoi !== undefined && carte.quoi.length > 0;
  const aConsequence = carte.consequence !== undefined && carte.consequence.length > 0;
  if (!aQuoi && !aConsequence) return null;
  const quoi = document.createElement('div');
  quoi.className = 'carte-constat-quoi';
  if (aQuoi) {
    const phrase = document.createElement('p');
    phrase.className = 'carte-constat-phrase';
    phrase.append(...rendreLesMorceaux(carte.quoi!));
    quoi.append(phrase);
  }
  if (aConsequence) {
    const consequence = document.createElement('p');
    consequence.className = 'carte-constat-consequence';
    consequence.append(...rendreLesMorceaux(carte.consequence!));
    quoi.append(consequence);
  }
  return quoi;
}

function creerGeste(carte: CarteDeConstat): HTMLElement | null {
  if (carte.geste === undefined || carte.geste.length === 0) return null;
  const fleche = document.createElement('span');
  fleche.className = 'carte-constat-geste-fleche';
  fleche.textContent = glypheDe('avant-apres');
  const phrase = document.createElement('span');
  phrase.append(...rendreLesMorceaux(carte.geste));
  const geste = document.createElement('div');
  geste.className = 'carte-constat-geste';
  geste.append(fleche, phrase);
  return geste;
}

/** « ⋯ » et le menu des actions rares : un bouton qui ouvre, Échap ou un focus qui part le referme. */
function creerMenuDesActions(rares: readonly ActionDeCarte[], gestes: GestesDeCarte, textes: TextesDeCarte): HTMLElement {
  const hote = document.createElement('span');
  hote.className = 'carte-constat-plus-hote';
  const plus = document.createElement('button');
  plus.type = 'button';
  plus.className = 'btn-texte carte-constat-plus';
  plus.textContent = glypheDe('menu');
  plus.setAttribute('aria-label', textes.plusDActions);
  plus.setAttribute('title', textes.plusDActions);
  plus.setAttribute('aria-haspopup', 'menu');
  plus.setAttribute('aria-expanded', 'false');
  const menu = document.createElement('div');
  menu.className = 'carte-constat-menu';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;

  const basculer = (ouvert: boolean): void => {
    menu.hidden = !ouvert;
    plus.setAttribute('aria-expanded', String(ouvert));
  };
  for (const action of rares) {
    const choix = document.createElement('button');
    choix.type = 'button';
    choix.setAttribute('role', 'menuitem');
    choix.textContent = action.libelle;
    choix.disabled = action.inactive === true;
    if (action.nomAccessible !== undefined) choix.setAttribute('aria-label', action.nomAccessible);
    choix.addEventListener('click', () => {
      basculer(false);
      gestes.action?.(action.id);
    });
    menu.append(choix);
  }
  plus.addEventListener('click', () => {
    const ouvrir = menu.hidden;
    basculer(ouvrir);
    if (ouvrir) (menu.children[0] as HTMLElement | undefined)?.focus();
  });
  hote.addEventListener('keydown', (evenement) => {
    if ((evenement as KeyboardEvent).key !== 'Escape' || menu.hidden) return;
    basculer(false);
    plus.focus();
  });
  hote.addEventListener('focusout', (evenement) => {
    if (!hote.contains((evenement as FocusEvent).relatedTarget as Node | null)) basculer(false);
  });
  hote.append(plus, menu);
  return hote;
}

/**
 * La rangée d'actions, toujours la dernière place : le bouton bordé qui agit, les boutons texte, puis « ⋯ » qui range les actions
 * rares. L'ordre des données fixe celui des boutons texte et du menu.
 */
function creerActions(carte: CarteDeConstat, gestes: GestesDeCarte, textes: TextesDeCarte): HTMLElement | null {
  const actions = (carte.actions ?? []).filter((a) => !estUneBascule(a));
  const rares = actions.filter((a) => a.rare === true && a.principale !== true);
  const visibles = [...actions.filter((a) => a.principale === true), ...actions.filter((a) => a.principale !== true && a.rare !== true)];
  if (visibles.length === 0 && rares.length === 0) return null;
  const rangee = document.createElement('div');
  rangee.className = 'carte-constat-actions';
  for (const action of visibles) {
    if (action.principale === true) {
      const principal = createButton({ label: action.libelle, variant: 'secondary', compact: true, disabled: action.inactive === true, onClick: () => gestes.action?.(action.id) });
      if (action.nomAccessible !== undefined) principal.setAttribute('aria-label', action.nomAccessible);
      principal.dataset.action = action.id;
      rangee.append(principal);
      continue;
    }
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'btn-texte';
    bouton.textContent = action.libelle;
    bouton.disabled = action.inactive === true;
    if (action.nomAccessible !== undefined) bouton.setAttribute('aria-label', action.nomAccessible);
    bouton.addEventListener('click', () => gestes.action?.(action.id));
    rangee.append(bouton);
  }
  if (rares.length > 0) rangee.append(creerMenuDesActions(rares, gestes, textes));
  return rangee;
}

/**
 * La carte d'un constat, d'une correction ou d'une question. `mesure` choisit la disposition de l'encart de valeurs ; la mesure du
 * navigateur est la valeur par défaut, un test sans mise en page en donne une autre.
 */
export function creerCarteDeConstat(carte: CarteDeConstat, gestes: GestesDeCarte, textes: TextesDeCarte, mesure: MesureDeEncart = tientEnColonnes): HTMLElement {
  const racine = document.createElement('div');
  const saisie = carte.encart?.forme === 'saisie' ? carte.encart : undefined;
  let valeurSaisie = saisie?.valeur ?? '';
  const saisieInvalide = (): boolean => saisie !== undefined && (saisie.inactive === true || valeurSaisie.trim() === '' || carte.actions?.find((action) => action.id === saisie.action)?.inactive === true);
  const poserLaValidite = (): void => {
    if (saisie === undefined) return;
    racine.querySelectorAll('button').forEach((bouton) => { if (bouton.dataset.action === saisie.action) bouton.disabled = saisieInvalide(); });
  };
  const gestesDuRendu: GestesDeCarte = saisie === undefined ? gestes : {
    ...gestes,
    saisieChangee(valeur) {
      valeurSaisie = valeur;
      poserLaValidite();
      gestes.saisieChangee?.(valeur);
    },
    action(id) {
      if (id === saisie.action && saisieInvalide()) return;
      gestes.action?.(id);
    },
  };
  racine.className = 'carte-constat';
  poserLeLisere(racine, carte);
  if (carte.etat === 'plus-tard' || carte.etat === 'ignoree') racine.classList.add('carte-constat-muette');
  if (carte.etat === 'perimee') racine.classList.add('carte-constat-perimee');

  racine.append(creerContexte(carte, gestesDuRendu, textes));
  const quoi = creerQuoi(carte);
  if (quoi !== null) racine.append(quoi);
  if (carte.encart !== undefined) racine.append(...creerEncartsDeCarte(carte.encart, gestesDuRendu, textes, mesure));
  const geste = creerGeste(carte);
  if (geste !== null) racine.append(geste);
  const actions = creerActions(carte, gestesDuRendu, textes);
  if (actions !== null) racine.append(actions);
  poserLaValidite();
  if (carte.actions?.some((action) => action.enfoncee === true)) marquerLaCarteMontree(racine, true);
  return racine;
}

/**
 * Les lectures qu'un plugin fait d'une carte dessinée, et la ligne de réponse qu'il y ajoute. Une carte circule comme `HTMLElement` d'un module à l'autre (Architect
 * l'enveloppe, Palettes en range plusieurs dans un conteneur) : ces lectures prennent donc l'élément, et seul ce fichier connaît les
 * classes `carte-constat-reponse` et `carte-constat-actions` (un test du socle refuse leur lecture ailleurs).
 */

/** Grise les entrées de l'encart de choix, ou les rend. Une carte sans réponse n'a rien à figer. */
export function figerLesReponses(carte: HTMLElement, figees: boolean): void {
  carte.querySelectorAll<HTMLInputElement>('.carte-constat-reponse input').forEach((entree) => { entree.disabled = figees; });
}

/** Les boutons visibles des rangées d'actions sous `racine` (une carte, ou un conteneur de cartes), dans l'ordre du document, sans « ⋯ » ni son menu. */
export function boutonsDAction(racine: ParentNode): HTMLButtonElement[] {
  return Array.from(racine.querySelectorAll<HTMLButtonElement>('.carte-constat-actions > button'));
}

/** Une ligne de réponse vide, que le plugin remplit puis pose par `poserAvantLesActions` ; `figerLesReponses` grise ses entrées. */
export function creerLigneDeReponse(): HTMLLabelElement {
  const ligne = document.createElement('label');
  ligne.className = 'carte-constat-reponse';
  return ligne;
}

/** Pose `noeud` juste avant la rangée d'actions de la carte, ou en dernier quand elle n'en a pas. */
export function poserAvantLesActions(carte: HTMLElement, noeud: Node): void {
  const actions = carte.querySelector('.carte-constat-actions');
  if (actions) actions.before(noeud);
  else carte.append(noeud);
}
