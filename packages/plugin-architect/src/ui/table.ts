/**
 * La table des variables : nom, type, puis une colonne par mode de la
 * collection affichée. Chaque cellule montre sur une ligne la valeur rangée,
 * ou l'alias direct suivi de ce qu'il rend. Les autres collections traversées
 * suivent le contexte actif. La vue compacte et la recherche n'ont
 * qu'une colonne, celle du contexte actif.
 *
 * Chaque colonne se règle par la poignée de son en-tête. Les largeurs du nom
 * et du type se rangent dans les préférences. Celle d'une colonne de valeur
 * vaut jusqu'à la fermeture du plugin : un identifiant de mode se répète d'un
 * fichier à l'autre.
 *
 * Les lignes sont virtualisées : une table de dix mille variables ne monte
 * que les lignes visibles.
 *
 * Pendant la vue d'un constat (`lignesDuTableau.ts`), une puce la nomme et la
 * ferme, les lignes et les cases désignées sont en avant, et le tableau défile
 * jusqu'à elles sans prendre le focus.
 *
 * Le nom d'une variable est un chemin : seul le terme que Corrections
 * propose, quand son renommage est coché, prend le vert et ouvre sa carte.
 * Le nom reste entier, celui qu'aura la variable après l'application.
 *
 * `tete` nomme le groupe ouvert. L'entrée la place au-dessus des onglets :
 * elle se lit dans chaque vue, et se met à jour même quand la table est cachée.
 */
import { mentionDuModeNomme, poserUneMention, texteDeLaMention } from './mentions';
import { mentionDeVariable } from '@ucm-kit/core/referentiel';
import { creerChemin, creerCheminEnPhrase } from 'ucm-plugin-socle/src/ui/Chemin';
import { glypheDe } from 'ucm-plugin-socle/src/ui/Signe';
import { familles, modesDeFamille } from '../indexation';
import { TYPES_DE_VARIABLE, type CollectionRelevee, type VariableRelevee } from '../modele';
import { valeurPourLeMode } from '../resolution';
import type { Application, Composant } from './application';
import { FILTRES_PAR_DEFAUT, type Filtres } from './etat';
import { collectionDeLaVue, lignesDuTableau, modesDesignes, nommerLaVue, resumeDeLaVue, type LigneAbsente, type LigneDeVariable, type LigneDIntertitre, type LigneDuTableau } from './lignesDuTableau';
import { creerPoignee } from './poignee';
import { valeurCherchee } from './recherche/lignes';
import { formesDeLaRequete } from './recherche/resultats';
import { lireLaRecherche, segmentsCherches } from './recherche/requete';
import { TEXTES } from './textes';
import { nomDeCible, rendreValeurResolue } from './valeurs';
import { creerListeVirtuelle } from './virtualisation';
import { lieuDeDesignation } from './vueDuConstat';

export const HAUTEUR_DE_LIGNE = 40;

/**
 * Les largeurs de colonne, en pixels : défaut, puis bornes du réglage. Une
 * colonne de valeur non réglée part de son défaut et partage la place libre.
 */
const COLONNES = {
  nom: { defaut: 240, min: 120, max: 640 },
  type: { defaut: 84, min: 60, max: 200 },
  valeur: { defaut: 220, min: 120, max: 800 },
} as const;

/** La clé de la colonne unique de la vue compacte et de la recherche. */
const COLONNE_DU_CONTEXTE = 'contexte';

/** La note sous le titre : les chemins entre accents graves prennent la puce de chemin du reste de l'écran. */
function poserLaNote(note: HTMLElement, texte: string): void {
  note.replaceChildren(...texte.split('`').map((partie, rang) => (rang % 2 === 1 ? creerCheminEnPhrase(partie) : document.createTextNode(partie))));
}

function choixDeFiltre<C extends string>(etiquette: string, valeurs: ReadonlyArray<[C, string]>, actuel: C, changer: (valeur: C) => void): HTMLLabelElement {
  const champ = document.createElement('label');
  champ.className = 'filtre';
  const nom = document.createElement('span');
  nom.className = 'filtre-nom';
  nom.textContent = etiquette;
  const choix = document.createElement('select');
  choix.className = 'choix';
  for (const [valeur, libelle] of valeurs) {
    const option = document.createElement('option');
    option.value = valeur;
    option.textContent = libelle;
    option.selected = valeur === actuel;
    choix.append(option);
  }
  choix.addEventListener('change', () => changer(choix.value as C));
  champ.append(nom, choix);
  return champ;
}

export function creerTable(app: Application): Composant & { readonly tete: HTMLElement; montrer(variable: string): void; rendues(): number } {
  const element = document.createElement('section');
  element.className = 'table';

  const tete = document.createElement('div');
  tete.className = 'table-tete';
  const emplacement = document.createElement('p');
  emplacement.className = 'emplacement';
  const titre = document.createElement('h2');
  titre.className = 'table-titre';
  const resume = document.createElement('p');
  resume.className = 'note';
  const modes = document.createElement('div');
  modes.className = 'modes-affiches';
  tete.append(emplacement, titre, resume, modes);

  const filtres = document.createElement('div');
  filtres.className = 'filtres';
  filtres.setAttribute('role', 'group');
  filtres.setAttribute('aria-label', TEXTES.filtres);

  const entete = document.createElement('div');
  entete.className = 'table-entete';
  entete.setAttribute('role', 'row');
  const liste = creerListeVirtuelle(HAUTEUR_DE_LIGNE, 'table', entete);
  liste.element.classList.add('table-corps');
  liste.element.setAttribute('aria-label', TEXTES.tableEtiquette);

  const vide = document.createElement('div');
  vide.className = 'vide';

  element.append(filtres, liste.element, vide);

  // La puce de la vue d'un constat : posée en tête du tableau tant que la vue est ouverte. Sa croix est un bouton, que le clavier atteint.
  const rangee = document.createElement('div');
  rangee.className = 'vue-du-constat';
  const constatMontre = document.createElement('span');
  constatMontre.textContent = TEXTES.constatMontre;
  const puce = document.createElement('span');
  puce.className = 'puce-filtre';
  const puceType = document.createElement('span');
  puceType.className = 'puce-type';
  const puceNom = document.createElement('span');
  puceNom.className = 'puce-nom';
  const croix = document.createElement('button');
  croix.type = 'button';
  croix.className = 'puce-x';
  croix.title = TEXTES.revenirAuTableau;
  croix.setAttribute('aria-label', TEXTES.revenirAuTableau);
  croix.textContent = glypheDe('fermer');
  puce.append(puceNom, croix);
  rangee.append(constatMontre, puce);

  /** Ferme la vue et laisse le focus sur le tableau : la puce qui le portait disparaît. */
  function quitterLaVue(): void {
    app.fermerLaVue();
    const cible = liste.element.hidden ? vide : liste.element;
    cible.tabIndex = -1;
    cible.focus({ preventScroll: true });
  }
  croix.addEventListener('click', quitterLaVue);
  function fermerParEchap(evenement: KeyboardEvent): void {
    // La bulle d'une chaîne ouverte prend Échap la première (`survol.ts`).
    const bulle = document.getElementById('bulle-chaine');
    if (evenement.key !== 'Escape' || !app.etat.vue || (bulle && !bulle.hidden)) return;
    evenement.preventDefault();
    quitterLaVue();
  }
  element.addEventListener('keydown', fermerParEchap);
  rangee.addEventListener('keydown', fermerParEchap);

  let lignes: LigneDuTableau[] = [];
  /** La vue que le défilement a déjà amenée à l'écran : une autre carte, une réouverture ou un nouveau relevé en font une autre. */
  let vueDefilee: object | null = null;
  /** Ce que dit la recherche en cours : les segments des noms qui répondent s'y colorent en rose. */
  let requete = lireLaRecherche('');
  let modesDeLaCollection: CollectionRelevee['modes'] = [];
  let cleDeVue = '';
  /** Les colonnes de valeur affichées, par clé, et les largeurs réglées depuis l'ouverture. */
  let colonnesDeValeur: string[] = [];
  const largeursDeValeur = new Map<string, number>();
  /** La largeur du nom ou du type pendant un geste, avant son rangement. */
  const enCours: { nom?: number; type?: number } = {};

  const borner = (colonne: keyof typeof COLONNES, largeur: number): number => Math.max(COLONNES[colonne].min, Math.min(COLONNES[colonne].max, largeur));
  const largeurFixe = (colonne: 'nom' | 'type'): number => borner(colonne, enCours[colonne] ?? app.etat.preferences.largeurs[colonne] ?? COLONNES[colonne].defaut);

  function poserColonnes(): void {
    const valeurs = colonnesDeValeur.map((cle) => largeursDeValeur.get(cle));
    const colonnes = [`${largeurFixe('nom')}px`, `${largeurFixe('type')}px`, ...valeurs.map((largeur) => (largeur === undefined ? `minmax(${COLONNES.valeur.defaut}px, 1fr)` : `${largeur}px`))];
    liste.element.style.setProperty('--colonnes', colonnes.join(' '));
    liste.element.style.setProperty('--largeur-minimale', `${largeurFixe('nom') + largeurFixe('type') + valeurs.reduce<number>((somme, largeur) => somme + (largeur ?? COLONNES.valeur.defaut), 0)}px`);
  }

  function rangerLargeur(colonne: 'nom' | 'type', largeur: number | undefined): void {
    const { [colonne]: _retiree, ...autres } = app.etat.preferences.largeurs;
    delete enCours[colonne];
    app.rangerPreferences({ ...app.etat.preferences, largeurs: largeur === undefined ? autres : { ...autres, [colonne]: largeur } });
    poserColonnes();
  }

  const valeurDeLaRecherche = valeurCherchee(app);

  /** L'en-tête d'une colonne et sa poignée. `cle` désigne une colonne de valeur ; sans elle, `colonne` est le nom ou le type. */
  function cellule(texte: string, colonne: keyof typeof COLONNES, cle?: string, mode?: string): HTMLDivElement {
    const element = document.createElement('div');
    element.className = 'cellule-entete';
    element.setAttribute('role', 'columnheader');
    const libelle = document.createElement('span');
    libelle.className = 'cellule-entete-nom';
    const mention = mode === undefined ? null : mentionDuModeNomme(mode);
    if (mention === null) libelle.textContent = texte;
    else {
      poserUneMention(libelle, mention, []);
      if (texte !== mode) libelle.append(texte.slice(mode!.length));
    }
    const poignee = creerPoignee({
      etiquette: TEXTES.largeurDe(texte),
      infobulle: TEXTES.largeurAide,
      min: COLONNES[colonne].min,
      max: COLONNES[colonne].max,
      lire: () => element.getBoundingClientRect().width,
      poser(largeur, fin) {
        if (cle !== undefined) largeursDeValeur.set(cle, largeur);
        else if (colonne !== 'valeur' && fin) return rangerLargeur(colonne, largeur);
        else if (colonne !== 'valeur') enCours[colonne] = largeur;
        poserColonnes();
      },
      retablir() {
        if (cle !== undefined) largeursDeValeur.delete(cle);
        else if (colonne !== 'valeur') return rangerLargeur(colonne, undefined);
        poserColonnes();
      },
    });
    element.append(libelle, poignee);
    return element;
  }

  function celluleDeValeur(variable: VariableRelevee, mode: string | null): HTMLDivElement {
    const { index } = app.etat;
    const contenu = document.createElement('div');
    contenu.className = 'cellule-valeur';
    contenu.setAttribute('role', 'cell');
    if (!index) return contenu;
    const enAttente = (): HTMLDivElement => {
      const attente = document.createElement('span');
      attente.className = 'valeur-attente';
      attente.title = TEXTES.valeurEnCoursDeLecture;
      contenu.append(attente);
      return contenu;
    };
    if (app.etat.bibliotheque && Object.keys(variable.valeurs).length === 0 && !index.manquees.has(variable.id)) return enAttente();
    const resultat = app.resultat(variable.id, mode);
    if (app.etat.releveProvisoire && resultat.statut === 'inaccessible') return enAttente();
    const premiere = resultat.etapes[0];
    const source = mode ? valeurPourLeMode(index, variable.id, variable.collection, mode)?.valeur : premiere?.source;
    contenu.append(rendreValeurResolue(index, source, resultat, (cible) => app.suivre(cible), { variable: variable.id, mode: mode ?? '' }));
    return contenu;
  }

  /**
   * L'en-tête de la colonne unique. Une recherche dont tous les résultats sont d'une collection à un seul mode le nomme, puisque la
   * valeur est celle de ce mode ; sinon la colonne suit le contexte actif.
   */
  function titreDeLaColonneUnique(recherche: boolean, trouvees: readonly VariableRelevee[]): { texte: string; mode?: string } {
    const collections = new Set(trouvees.map((variable) => variable.collection));
    const collection = recherche && collections.size === 1 ? app.etat.index?.collections.get([...collections][0]) : undefined;
    return collection && collection.modes.length === 1 ? { texte: TEXTES.defautDeFamille(collection.modes[0].nom), mode: collection.modes[0].nom } : { texte: TEXTES.colonneContexte };
  }

  function rendreIntertitre({ collection, groupe, presentes, aCreer }: LigneDIntertitre): HTMLElement {
    const rangee = document.createElement('div');
    rangee.className = 'table-ligne ligne-intertitre';
    rangee.setAttribute('role', 'row');
    const contenu = document.createElement('div');
    contenu.className = 'intertitre-de-vue';
    contenu.setAttribute('role', 'rowheader');
    const nom = app.etat.index?.collections.get(collection)?.nom ?? '';
    const chemin = groupe.map((segment) => segment || TEXTES.segmentVide).join('/');
    // La collection, puis le dossier en un seul niveau : le dossier entier est l'objet que l'intertitre nomme.
    const mention = mentionDeVariable(nom, chemin);
    const [deLaCollection, duDossier] = mention.segments;
    poserUneMention(contenu, { ...mention, segments: chemin === '' ? [deLaCollection] : [deLaCollection, { ...duDossier, parties: undefined }] }, []);
    contenu.title = chemin === '' ? nom : `${nom} / ${chemin}`;
    const compte = document.createElement('span');
    compte.className = 'intertitre-de-vue-compte';
    compte.textContent = TEXTES.compteDeLIntertitre(presentes, aCreer);
    contenu.append(compte);
    rangee.append(contenu);
    return rangee;
  }

  /** La ligne et ses cellules de nom et de type, communes à une variable présente et à une variable à créer. */
  function debutDeLigne(nom: Node, type: string): HTMLDivElement {
    const rangee = document.createElement('div');
    rangee.className = 'table-ligne';
    rangee.setAttribute('role', 'row');
    const celluleNom = document.createElement('div');
    celluleNom.className = 'cellule-nom';
    celluleNom.setAttribute('role', 'rowheader');
    celluleNom.append(nom);
    const celluleType = document.createElement('div');
    celluleType.className = 'cellule-type';
    celluleType.setAttribute('role', 'cell');
    celluleType.textContent = type;
    rangee.append(celluleNom, celluleType);
    return rangee;
  }

  function rendreAbsente({ nom, debut, type }: LigneAbsente): HTMLElement {
    const libelle = document.createElement('span');
    libelle.className = 'nom-de-token';
    libelle.append(creerChemin(nom.split('/').slice(debut).join('/')));
    const rangee = debutDeLigne(libelle, type === undefined ? '' : TEXTES.types[type]);
    rangee.classList.add('ligne-absente');
    for (let colonne = 0; colonne < colonnesDeValeur.length; colonne += 1) {
      const cellule = document.createElement('div');
      cellule.className = 'cellule-valeur';
      cellule.setAttribute('role', 'cell');
      const mot = document.createElement('span');
      mot.className = 'mot-absent';
      mot.textContent = TEXTES.aCreer;
      cellule.append(mot);
      rangee.append(cellule);
    }
    return rangee;
  }

  function rendreLigne(rang: number): HTMLElement {
    const ligne = lignes[rang];
    if (ligne.sorte === 'intertitre') return rendreIntertitre(ligne);
    return ligne.sorte === 'absente' ? rendreAbsente(ligne) : rendreVariable(ligne);
  }

  function rendreVariable({ variable, debut, montree, modes }: LigneDeVariable): HTMLElement {
    const { etat } = app;
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'nom-de-token';
    bouton.dataset.focus = `nom:${variable.id}`;
    bouton.dataset.chaine = variable.id;
    bouton.dataset.mode = '';
    const renommage = app.renommages.de(variable.id);
    const segments = (renommage?.nouveau ?? variable.nom).split('/');
    const cible = app.renommages.cible();
    const ajouts = renommage ? [...renommage.cartes.keys()].map((rang) => segments[rang]) : [];
    const termeCible = cible?.variable === variable.id ? segments[cible.rang] : null;
    bouton.append(creerChemin(segments.slice(debut).join('/'), { ajouts, lien: true, survol: termeCible, vus: segmentsCherches(requete, variable.nom) }));
    bouton.addEventListener('click', (evenement) => {
      const terme = evenement.target instanceof Element ? evenement.target.closest('.ch-lien') : null;
      if (terme && renommage) {
        const rang = Array.from(terme.parentElement?.children ?? []).indexOf(terme) / 2 + debut;
        if (renommage.cartes.has(rang)) {
          app.renommages.ouvrir(variable.id, rang);
          return;
        }
      }
      app.inspecter(variable.id);
    });
    bouton.setAttribute('aria-label', TEXTES.ouvrir(nomDeCible(etat.index!, variable.id)));
    const rangee = debutDeLigne(bouton, TEXTES.types[variable.type]);
    rangee.classList.toggle('ligne-choisie', etat.position.inspectee === variable.id);
    if (montree) rangee.classList.add('ligne-montree');
    if (modesDeLaCollection.length === 0) rangee.append(celluleDeValeur(variable, null));
    else {
      for (const mode of modesDeLaCollection) {
        const cellule = celluleDeValeur(variable, mode.id);
        if (modes.includes(mode.id)) cellule.classList.add('case-montree');
        rangee.append(cellule);
      }
    }
    return rangee;
  }

  function poserLaPuce(): void {
    const { vue, index } = app.etat;
    if (!vue || !index) {
      rangee.remove();
      return;
    }
    const { type, nom } = TEXTES.puceDeVue(nommerLaVue(vue.designation, index, TEXTES.segmentVide).objet);
    puceType.textContent = type;
    if (type === '') puceType.remove();
    else puce.prepend(puceType);
    puceNom.textContent = nom;
    puce.title = type === '' ? nom : `${type} ${nom}`;
    if (rangee.parentElement !== tete) tete.prepend(rangee);
  }

  /** Amène à l'écran la première ligne désignée, puis la première colonne de mode désignée, sans déplacer le focus. */
  function defilerVersLaVue(): void {
    const rang = lignes.findIndex((ligne) => ligne.sorte === 'absente' || (ligne.sorte === 'variable' && ligne.designee));
    if (rang >= 0) liste.montrer(rang);
    const { designation } = app.etat.vue!;
    const designes = modesDesignes(designation);
    const colonne = modesDeLaCollection.findIndex((mode) => designes.has(mode.id));
    if (colonne < 0) return;
    const [nom, enTete] = [entete.children[0], entete.children[colonne + 2]].map((cellule) => cellule.getBoundingClientRect());
    const cadre = liste.element.getBoundingClientRect();
    // La colonne du nom reste en place : une valeur ne se voit qu'à sa droite.
    const gauche = enTete.left - cadre.left - nom.width;
    const depasse = enTete.right - cadre.left - liste.element.clientWidth;
    // Une case coupée n'est pas lisible. Un dossier ne désigne que l'en-tête, qui se lit tant que la moitié de la colonne est là.
    const tolere = designation.sorte === 'dossier' ? enTete.width / 2 : 0;
    if (depasse > tolere) liste.element.scrollLeft += Math.min(depasse + 8, gauche);
    else if (gauche < 0) liste.element.scrollLeft += gauche;
  }

  function poserFiltres(): void {
    const { etat } = app;
    const actuels: Filtres = etat.position.filtres;
    const changer = (partiel: Partial<Filtres>) => app.filtrer(partiel);
    const type = choixDeFiltre<Filtres['type']>(TEXTES.filtreType, [['tous', TEXTES.tous], ...TYPES_DE_VARIABLE.map((valeur) => [valeur, TEXTES.types[valeur]] as [Filtres['type'], string])], actuels.type, (valeur) => changer({ type: valeur }));
    const nature = choixDeFiltre<Filtres['nature']>(TEXTES.filtreNature, [['toutes', TEXTES.natures.toutes], ['alias', TEXTES.natures.alias], ['directe', TEXTES.natures.directe]], actuels.nature, (valeur) => changer({ nature: valeur }));
    const provenance = choixDeFiltre<Filtres['provenance']>(TEXTES.filtreProvenance, [['toutes', TEXTES.provenances.toutes], ['locale', TEXTES.provenances.locale], ['distante', TEXTES.provenances.distante]], actuels.provenance, (valeur) => changer({ provenance: valeur }));
    const elements: HTMLElement[] = [type, nature, provenance];
    const compacte = document.createElement('label');
    compacte.className = 'filtre';
    const caseCompacte = document.createElement('input');
    caseCompacte.type = 'checkbox';
    caseCompacte.checked = etat.preferences.vueCompacte;
    caseCompacte.title = TEXTES.vueCompacteAide;
    caseCompacte.addEventListener('change', () => {
      app.rangerPreferences({ ...app.etat.preferences, vueCompacte: caseCompacte.checked });
      app.rendre(['table']);
    });
    const texteCompacte = document.createElement('span');
    texteCompacte.textContent = TEXTES.vueCompacte;
    compacte.append(caseCompacte, texteCompacte);
    elements.push(compacte);
    filtres.replaceChildren(...elements);
  }

  /** Un menu par famille de collections qui a plusieurs modes : le mode que la table lit pour ses alias. */
  function poserLesModes(): void {
    const { index, contexte } = app.etat;
    const menus: HTMLElement[] = [];
    for (const famille of index ? familles(index) : []) {
      const choix = modesDeFamille(index!, famille.id);
      if (choix.length < 2) continue;
      const actuel = contexte[famille.id] ?? famille.modeParDefaut;
      const colonne = document.createElement('label');
      colonne.className = 'mode-col';
      const nom = document.createElement('span');
      nom.className = 'collection';
      nom.textContent = famille.nom;
      const menu = document.createElement('select');
      menu.className = 'input';
      menu.setAttribute('aria-label', TEXTES.contexteDeFamille(famille.nom));
      for (const { mode } of choix) {
        const option = document.createElement('option');
        option.value = mode.id;
        const mention = mentionDuModeNomme(mode.nom);
        option.textContent = mention === null ? mode.nom : texteDeLaMention(mention);
        option.selected = mode.id === actuel;
        menu.append(option);
      }
      menu.addEventListener('change', () => app.choisirMode(famille.id, menu.value));
      colonne.append(nom, menu);
      menus.push(colonne);
    }
    modes.hidden = menus.length === 0;
    if (menus.length === 0) {
      modes.replaceChildren();
      return;
    }
    const libelle = document.createElement('span');
    libelle.textContent = TEXTES.modesAffiches;
    modes.replaceChildren(libelle, ...menus);
  }

  return {
    element,
    tete,
    mettreAJour() {
      const { etat } = app;
      if (!etat.index) {
        tete.hidden = true;
        filtres.hidden = true;
        liste.element.hidden = true;
        vide.hidden = true;
        return;
      }
      tete.hidden = false;
      filtres.hidden = false;
      const { index, position } = etat;
      const collection = position.collection ? index.collections.get(position.collection) : undefined;
      const recherche = position.recherche.trim() !== '';
      const { vue } = etat;
      lignes = lignesDuTableau(etat, valeurDeLaRecherche);
      const trouvees = lignes.flatMap((ligne) => (ligne.sorte === 'variable' ? [ligne.variable] : []));
      // Une vue montre les colonnes de mode dès que toutes ses variables sont d'une collection, même en vue compacte.
      const deLaVue = vue ? collectionDeLaVue(vue.designation) : null;
      modesDeLaCollection = recherche || (vue ? deLaVue === null : etat.preferences.vueCompacte) || !collection ? [] : collection.modes;
      poserLesModes();
      poserLaPuce();

      requete = lireLaRecherche(position.recherche);
      // Une liste ne tire son titre et son emplacement d'aucune collection seule.
      const enListe = vue !== null && lieuDeDesignation(vue.designation, index).liste;
      if (enListe && vue.designation.sorte === 'variables') {
        emplacement.textContent = TEXTES.enumerer([...new Set(vue.designation.variables.map((designee) => index.collections.get(designee.collection)?.nom ?? ''))]);
        titre.textContent = TEXTES.variablesDuConstat;
      } else {
        emplacement.textContent = recherche ? TEXTES.emplacementDeLaRecherche : [collection?.nom ?? '', ...position.groupe.slice(0, -1).map((segment) => segment || TEXTES.segmentVide)].join(' / ');
        titre.textContent = recherche ? TEXTES.titreDeLaRecherche : collection === undefined ? '' : (position.groupe[position.groupe.length - 1] ?? collection.nom) || TEXTES.segmentVide;
      }
      poserLaNote(resume, vue ? TEXTES.noteDeVue(resumeDeLaVue(etat, lignes)) : !recherche ? TEXTES.compte(lignes.length) : requete.sorte === 'terme' ? TEXTES.noteDuTerme(lignes.length, formesDeLaRequete(requete)) : requete.sorte === 'vise' ? TEXTES.noteDeVise(lignes.length, requete.cible) : TEXTES.noteDeRecherche(lignes.length));
      poserFiltres();

      colonnesDeValeur = modesDeLaCollection.length === 0 ? [COLONNE_DU_CONTEXTE] : modesDeLaCollection.map((mode) => `${collection?.id}:${mode.id}`);
      poserColonnes();
      const unique = titreDeLaColonneUnique(recherche, trouvees);
      const dossierDesModes = vue?.designation.sorte === 'dossier' ? modesDesignes(vue.designation) : null;
      entete.replaceChildren(
        cellule(TEXTES.colonneNom, 'nom'),
        cellule(TEXTES.colonneType, 'type'),
        ...(modesDeLaCollection.length === 0
          ? [cellule(unique.texte, 'valeur', COLONNE_DU_CONTEXTE, unique.mode)]
          : modesDeLaCollection.map((mode, rang) => {
            const enTete = cellule(mode.id === collection?.modeParDefaut ? TEXTES.defautDeFamille(mode.nom) : mode.nom, 'valeur', colonnesDeValeur[rang], mode.nom);
            if (dossierDesModes?.has(mode.id)) enTete.classList.add('mode-montre');
            return enTete;
          })),
      );

      const cle = JSON.stringify([position.collection, position.groupe, position.recherche, position.filtres, modesDeLaCollection.length, etat.preferences.vueCompacte, etat.releve?.revision, vue?.carte ?? null]);
      const memeVue = cle === cleDeVue;
      cleDeVue = cle;
      liste.element.hidden = lignes.length === 0;
      vide.hidden = lignes.length > 0;
      vide.textContent = index.variables.size === 0 ? TEXTES.aucuneVariable : recherche || JSON.stringify(position.filtres) !== JSON.stringify(FILTRES_PAR_DEFAUT) ? TEXTES.aucunResultat : TEXTES.aucuneVariableIci;
      liste.poser(lignes.length, rendreLigne, memeVue);
      if (vue && vue !== vueDefilee && lignes.length > 0) defilerVersLaVue();
      vueDefilee = vue;
    },
    montrer(variable) {
      const rang = lignes.findIndex((ligne) => ligne.sorte === 'variable' && ligne.variable.id === variable);
      if (rang < 0) return;
      liste.montrer(rang);
      liste.element.querySelector<HTMLElement>(`[data-focus="${CSS.escape(`nom:${variable}`)}"]`)?.focus({ preventScroll: true });
    },
    rendues: () => liste.rendues(),
  };
}
