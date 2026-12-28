/**
 * La carte de constat : la façon unique de montrer un constat, une correction ou une question. Le kit donne les données
 * (`CarteDeConstat`, `referentiel/carte.ts`) ; ce fichier les dessine, et aucun plugin ne pose lui-même une tête, une ligne Où, un
 * encart ou une rangée d'actions. Les classes `carte-constat-*` viennent de `langage.css`.
 *
 * Sept places, dans cet ordre : la tête, la ligne Où (le contexte), le quoi et la conséquence (sous le titre), les objets, l'encart, le
 * geste, les actions ; une note précède les actions. Une place sans donnée n'est pas posée et ne laisse aucun écart. Les écarts sont ceux
 * du socle (`langage.css`). Une action qui porte `enfoncee` est une bascule : elle se pose dans la tête. `CarteDeComposant.ts` reprend
 * la tête et les places sous la ligne Où pour chacun de ses points.
 *
 * La carte n'a pas d'état à elle : une case, un choix ou une action rappellent le plugin par `GestesDeCarte`, qui range l'état et
 * redessine. Seul l'état d'affichage suit sur place : la case d'en-tête d'un encart, partielle quand les lignes diffèrent, et la
 * réponse mise en avant. Aucun mot n'est écrit ici : ceux de la carte sont des données, ceux du rendu arrivent par `TextesDeCarte`.
 */
import type { ActionDeCarte, CarteDeConstat, EtatDeCarte, GabaritDeCarte, TypeDAlerte } from '@ucm-kit/core/referentiel';
import { creerGravite, creerIcone, libelleDuType, marquerDuTon, poserTon } from './Alerte';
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
  /** Le mot posé sur son fond dans une ligne d'objet à exemple. */
  readonly exempleDeTexte: string;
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

/** Ce que la tête d'une carte dit : un mot, et soit une gravité du kit (icône et couleur), soit un signe neutre (gabarit ou état). */
export type MotDeTete = { readonly mot: string; readonly ton?: TypeDAlerte } & ({ readonly gravite: TypeDAlerte; readonly signe?: never } | { readonly signe: string; readonly gravite?: never });

/** Un état remplace la gravité ou le gabarit. Sa couleur est `tenu` pour une carte appliquée ou gardée. */
export function motDeLaTete(carte: CarteDeConstat, textes: TextesDeCarte): MotDeTete {
  const etat = carte.etat;
  if (etat === 'appliquee' || etat === 'gardee' || etat === 'annulee' || etat === 'plus-tard') {
    return { mot: textes.etats[etat], signe: SIGNE_DE_LETAT[etat], ton: etat === 'appliquee' || etat === 'gardee' ? 'tenu' : undefined };
  }
  const { gravite, gabarit } = carte.tete;
  if (gravite !== undefined) return { mot: textes.gravites?.[gravite] ?? libelleDuType(gravite), gravite, ton: gravite };
  return { mot: textes.gabarits[gabarit!], signe: gabarit! };
}

/** Le signe de la tête, décoratif : le mot qui l'accompagne porte le sens. */
export function creerSigneDeTete(tete: MotDeTete): HTMLElement {
  if (tete.gravite !== undefined) return creerIcone(tete.gravite);
  const dessin = creerSigneDeMention(tete.signe);
  dessin.setAttribute('aria-hidden', 'true');
  return dessin;
}

/** Le mot neutre de la tête : le signe, puis le mot, à l'encre du texte. */
function creerMotNeutre(tete: MotDeTete): HTMLElement {
  const element = document.createElement('span');
  element.className = 'gravite';
  element.classList.add('carte-constat-mot-neutre');
  element.append(creerSigneDeTete(tete), tete.mot);
  if (tete.ton !== undefined) poserTon(element, tete.ton);
  return element;
}

/** Ce qui suit le mot de la tête : `meta`, sinon le mot d'une carte périmée ou ignorée. */
export function creerMeta(carte: CarteDeConstat, textes: TextesDeCarte): HTMLElement | null {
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

function creerTete(carte: CarteDeConstat, gestes: GestesDeCarte, textes: TextesDeCarte): HTMLElement {
  const tete = document.createElement('div');
  tete.className = 'carte-constat-tete';
  const mot = motDeLaTete(carte, textes);
  tete.append(mot.gravite !== undefined ? creerGravite(mot.gravite, mot.mot) : creerMotNeutre(mot));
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
  if (carte.signeDuLieu === 'component') {
    const signe = creerSigneDeMention('component');
    signe.classList.add('carte-constat-signe-du-lieu');
    signe.setAttribute('aria-hidden', 'true');
    ligne.append(signe);
  }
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

/** Le titre, le quoi et la conséquence. Dans un point, le titre est sur le bouton et ne se redit pas. */
function creerQuoi(carte: CarteDeConstat, dansUnPoint: boolean): HTMLElement | null {
  const aTitre = carte.titre !== undefined && carte.titre.length > 0;
  const aQuoi = carte.quoi !== undefined && carte.quoi.length > 0;
  const aConsequence = carte.consequence !== undefined && carte.consequence.length > 0;
  if (!(aTitre && !dansUnPoint) && !aQuoi && !aConsequence) return null;
  const quoi = document.createElement('div');
  quoi.className = 'carte-constat-quoi';
  if (aTitre) quoi.classList.add('carte-constat-titree');
  if (aTitre && !dansUnPoint) {
    const titre = document.createElement('p');
    titre.className = 'carte-constat-titre';
    titre.append(...rendreLesMorceaux(carte.titre!));
    quoi.append(titre);
  }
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
 * Pose dans `racine` les places sous la ligne Où : quoi, objets, encart, geste, note, actions. Un point de carte de composant
 * (`dansUnPoint`) ne redit pas le titre et n'a pas de case d'ensemble dans ses objets.
 */
export function poserLeCorpsDeCarte(racine: HTMLElement, carte: CarteDeConstat, gestes: GestesDeCarte, textes: TextesDeCarte, { mesure = tientEnColonnes, dansUnPoint = false }: { readonly mesure?: MesureDeEncart; readonly dansUnPoint?: boolean } = {}): void {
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
  const quoi = creerQuoi(carte, dansUnPoint);
  if (quoi !== null) racine.append(quoi);
  for (const encart of [carte.objets, carte.complement?.objets, carte.encart]) {
    if (encart !== undefined && encart === carte.complement?.objets) {
      const introduction = document.createElement('p');
      introduction.className = 'carte-constat-note';
      introduction.textContent = carte.complement.introduction;
      racine.append(introduction);
    }
    if (encart !== undefined) racine.append(...creerEncartsDeCarte(encart, gestesDuRendu, textes, mesure, !dansUnPoint));
  }
  const geste = creerGeste(carte);
  if (geste !== null) racine.append(geste);
  if (carte.note !== undefined) {
    const note = document.createElement('p');
    note.className = 'carte-constat-note';
    note.textContent = carte.note;
    racine.append(note);
  }
  const actions = creerActions(carte, gestesDuRendu, textes);
  if (actions !== null) racine.append(actions);
  poserLaValidite();
}

/** Les classes d'une carte remise à plus tard, ignorée ou périmée : elle s'éteint, ou grise ce qu'elle décrit. */
export function poserLExtinction(racine: HTMLElement, carte: CarteDeConstat): void {
  if (carte.etat === 'plus-tard' || carte.etat === 'ignoree') racine.classList.add('carte-constat-muette');
  if (carte.etat === 'perimee') racine.classList.add('carte-constat-perimee');
}

/**
 * La carte d'un constat, d'une correction ou d'une question. `mesure` choisit la disposition de l'encart de valeurs ; la mesure du
 * navigateur est la valeur par défaut, un test sans mise en page en donne une autre.
 */
export function creerCarteDeConstat(carte: CarteDeConstat, gestes: GestesDeCarte, textes: TextesDeCarte, mesure: MesureDeEncart = tientEnColonnes): HTMLElement {
  const racine = document.createElement('div');
  racine.className = 'carte-constat';
  poserLeLisere(racine, carte);
  poserLExtinction(racine, carte);
  racine.append(creerContexte(carte, gestes, textes));
  poserLeCorpsDeCarte(racine, carte, gestes, textes, { mesure });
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

/** Lit où le designer a fait défiler la liste d'une recherche ; la fonction rendue le remet sur la carte dessinée de nouveau, une fois posée. */
export function garderLeDefilement(ancienne: HTMLElement): (nouvelle: HTMLElement) => void {
  const defilement = ancienne.querySelector('.carte-constat-reponses')?.scrollTop ?? 0;
  return (nouvelle) => {
    const liste = nouvelle.querySelector('.carte-constat-reponses');
    if (liste && defilement > 0) liste.scrollTop = defilement;
  };
}

/** Pose `noeud` juste avant la rangée d'actions de la carte, ou en dernier quand elle n'en a pas. */
export function poserAvantLesActions(carte: HTMLElement, noeud: Node): void {
  const actions = carte.querySelector('.carte-constat-actions');
  if (actions) actions.before(noeud);
  else carte.append(noeud);
}
