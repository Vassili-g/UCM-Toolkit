
/** Choix des variables et styles, avec leurs dossiers, leurs changements et leurs bloquants. */
import type { PluginMessage } from '../../messages';
import type { CarteCommandeUi } from './CarteCommande';
import { createCarteCommande } from './CarteCommande';
import { normalizeName, tokenCssVariable, type SelectionDeTokens } from '@ucm-kit/core/format';
import type { ReleveDesCollections } from '../../tokens/collections';
import { cocherUneCollection, cocherUneLibrary, cocherUnDossier, cocherUnMode, cocherUneExtension, cocherUnDossierDeStyles, cocherUneSorteDeStyles, rapprocherLeChoix, rangerLeChoix, type EtatDuChoix, type SorteDeStyles } from '../../tokens/choix';
import type { VueDuChoix } from '../../tokens/vueDuChoix';
import type { SourceDuChoix } from '../../tokens/rangement';
import type { ConflitDePublication } from '../../tokens/exportTokens';
import { creerCarteCochable, creerIntertitre, creerPileDeCarte, creerRangee, creerTitreDeRangees } from 'ucm-plugin-socle/src/ui/CarteCochable';
import { creerAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { carteDeConflit, carteDeConstatDeCollection, carteDePoint, collectionsDuPoint } from '../constats';
import { TEXTES } from '../textes';
import type { ChangementsDuContenu } from '../../tokens/baseDesChangements';
import { marquerCarteCiblee } from 'ucm-plugin-socle/src/ui/Changement';
import type { PointAVerifier, PointBloquant } from '../../tokens/contenuConstruit';
import { createBandeDesChangements, nombreDeChangements, rangerLesChangements } from './BandeDesChangements';
import { creerCarteDesFichiers } from './CarteDesFichiers';
import type { SortiesDuContenu } from '../../tokens/sorties';
import { MANQUE_EN_DUR_A_VERIFIER, sorteDuChampDeStyle } from '../../tokens/stylesComposes';

/** Ce que le routeur UI pilote sur la carte des tokens. */
export interface CarteTokensUi extends CarteCommandeUi {
  /** Revient à l'état d'avant la lecture des collections. */
  attendreLaLecture(): void;
  /**
   * Garde la carte à son état d'attente tant que `reveler()` n'est pas appelé : le contenu se construit sans s'afficher.
   * Sans cet appel, la carte montre son contenu au fil des messages.
   */
  attendreLaPremiereLecture(): void;
  /** Vrai de `attendreLaPremiereLecture()` à `reveler()`. */
  attendSaPremiereLecture(): boolean;
  /** L'étape de la lecture en cours, que la carte en attente montre à la place de « Lecture des variables… ». */
  suivreLaLecture(texte: string): void;
  /** Montre d'un coup le contenu construit, par un fondu ; sans effet hors de l'attente. */
  reveler(): void;
  /**
   * La lecture n'est pas finie, ou une autre destination se lit : la carte garde ce qu'elle montre, cases grisées, jusqu'à `finirLaRelecture()`. Les collections
   * et le choix reçus entre-temps remplacent les cartes quand le choix arrive, sans vider la liste avant.
   */
  attendreLaRelecture(): void;
  finirLaRelecture(): void;
  recevoirCollections(releve: ReleveDesCollections): void;
  recevoirChoix(message: Extract<PluginMessage, { type: 'choix' }>): void;
  recevoirModes(modes: Record<string, string>): void;
  /** Ce que le choix affiché change sur les cartes : nombre de variables des libraries, conflits, cibles illisibles. */
  recevoirVue(vue: VueDuChoix): void;
  /** Les changements du contenu construit contre sa base (6.1), que la bande sous les alertes montre ; `null` l'efface. */
  recevoirChangements(changements: ChangementsDuContenu | null): void;
  recevoirBase(depot: string | null, branche?: string): void;
  /** Cartes supplémentaires fournies par un consommateur de la vue. */
  recevoirCartesDeStyles(cartes: readonly HTMLElement[]): void;
  /** Ouvre la première carte bloquante, la montre à l'écran et la marque. */
  montrerPremierBloquant(): void;
  /** Les avertissements non bloquants de l'export : dans la carte du style ou de la collection qu'ils nomment, sinon avec les alertes du fichier. */
  recevoirAvertissements(avertissements: readonly string[]): void;
  /** Les points bloquants vont dans les collections nommées, sinon dans les alertes du fichier. */
  recevoirBloquants(points: readonly PointBloquant[]): void;
  /** Les constats à vérifier du contenu construit (un token que le kit refuse d'écrire dans les fichiers pour le code) : même rangement que les bloquants, en orange et sans effet sur le pied. */
  recevoirAVerifier(points: readonly PointAVerifier[]): void;
  /** Les fichiers pour le code du dernier contenu construit (P52, 4.3) : la section « Fichiers envoyés » ; `undefined` ou sans fichier, elle disparaît. */
  recevoirSorties(sorties: SortiesDuContenu | undefined): void;
  /** Le nombre de points bloquants du dernier contenu construit : le pied se grise s'il n'est pas nul. */
  pointsBloquants(): number;
  /** Vrai quand une valeur exportée atteint une cible de library illisible : la publication est refusée. */
  libraryIllisible(): boolean;
  resumeDuChoix(): string | null;
  aucuneCollection(): boolean;
  alerteDuChoix(): string | null;
}

/** La liste des collections et des libraries du fichier, avec les cases du choix. */
export function createCarteTokens({ onChoix, onActualiser }: { onChoix?: (choix: SelectionDeTokens) => void; onActualiser?: () => void } = {}): CarteTokensUi {
  const carte = createCarteCommande({
    surtitre: TEXTES.tokens.surtitre,
    fichier: 'tokens.json',
  });
  carte.element.className = 'carte-commande carte-tokens';

  const resume = document.createElement('p');
  resume.className = 'tokens-resume';
  const EN_LECTURE = TEXTES.tokens.lectureDuFichier;
  resume.textContent = EN_LECTURE;

  carte.sujet.append(resume);

  const alertes = document.createElement('div');
  alertes.className = 'tokens-alertes';
  const bande = createBandeDesChangements({ onActualiser: () => onActualiser?.() });
  const liste = document.createElement('div');
  liste.className = 'tokens-collections';
  const element = document.createElement('div');
  /** La section « Fichiers envoyés » : sous les cartes des collections, avec l'intertitre des autres groupes. */
  const fichiers = document.createElement('div');
  fichiers.className = 'tokens-collections';
  element.append(alertes, bande.element, liste, fichiers, carte.element);
  let releve: ReleveDesCollections | null = null;
  let etat: EtatDuChoix | null = null;
  let publication: SelectionDeTokens | null = null;
  let nonLu = true;
  let source: SourceDuChoix = 'defaut';
  let occupee = false;
  let alerte: string | null = null;
  let modesDeclares: Record<string, string> = {};
  let vue: VueDuChoix | null = null;
  let changements: ChangementsDuContenu | null = null;
  let avertissements: readonly string[] = [];
  let bloquants: readonly PointBloquant[] = [];
  let pointsAVerifier: readonly PointAVerifier[] = [];
  let sorties: SortiesDuContenu | undefined;
  /** Vrai de `attendreLaPremiereLecture()` à `reveler()` : la carte garde son sujet (« Lecture des variables… ») et cache le contenu. */
  let enAttente = false;
  /** Vrai de `attendreLaRelecture()` à `finirLaRelecture()`. `resumeDuChoix()` rend alors le dernier résumé tant que le choix manque. */
  let relecture = false;
  let dernierResume: string | null = null;
  /** Les cartes que le designer a repliées : un constat ne les rouvre plus, jusqu'à ce qu'il les déplie. */
  const repliees = new Set<string>();
  const suivreLeDepliage = (id: string) => (ouverte: boolean) => {
    if (ouverte) { depliees.add(id); repliees.delete(id); } else { depliees.delete(id); repliees.add(id); }
  };
  const depliees = new Set<string>();
  const stylesDejaVus = new Set<SorteDeStyles>();
  let cartesDeStyles: readonly HTMLElement[] = [];
  const cartesCochables = new Map<string, { carte: ReturnType<typeof creerCarteCochable>; prefixe: string; bloquants: number; aVerifier: number }>();

  /** Les deux lignes grises d'une carte, séparées par le point médian de la maquette. */
  const ligneGrise = (gauche: string, droite: string) => `${gauche} · ${droite}`;
  /** La ligne qui signale sur sa carte une collection ou une library absente du choix d'où viennent les cases. */
  const mentionDApparue = (apparues: readonly string[], nom: string) =>
    apparues.includes(nom) ? [source === 'publication' ? TEXTES.tokens.apparueDepuisLaPublication : TEXTES.tokens.apparueDepuisLeChoix] : [];
  const nombre = TEXTES.tokens.nombre;
  const restreinte = (c: EtatDuChoix['collections'][number]) => !c.exportee || Boolean(c.dossiers.length || c.modes.length || c.extensions.length);
  function compte(c: EtatDuChoix['collections'][number]): number {
    const collection = releve!.collections.find(({ id }) => id === c.id)!;
    return collection.nombreDeVariables - collection.dossiers
      .filter(({ segment }) => c.dossiers.includes(segment))
      .reduce((somme, dossier) => somme + dossier.nombreDeVariables, 0);
  }
  /** La coquille de la commande cède la place au contenu : plus de surtitre ni de sujet. */
  function presenterLeResultat(): void {
    carte.element.className = 'tokens-resultat';
    carte.sujet.hidden = true;
    const surtitre = carte.element.querySelector('.carte-surtitre');
    if (surtitre) (surtitre as HTMLElement).hidden = true;
  }
  /** Oublie ce que l'Exporter a calculé sur l'ancien relevé : vue du choix, changements, constats et fichiers. */
  function oublierLeContenu(): void {
    vue = null;
    changements = null;
    avertissements = [];
    bloquants = [];
    pointsAVerifier = [];
    sorties = undefined;
  }
  /** En attente, la coquille garde la place seule : les alertes, la bande et les cartes se construisent sans paraître. */
  function masquerLeContenu(masque: boolean): void {
    alertes.hidden = masque;
    bande.element.hidden = masque;
    liste.hidden = masque;
    fichiers.hidden = masque;
  }
  const ID_DES_FICHIERS = 'fichiers-envoyes';
  /** Les fichiers que la publication écrirait : le fichier de tokens et ceux de la sortie, sans les retraits. */
  function nombreDeFichiers(): number {
    return sorties && sorties.fichiers.length > 0 ? 1 + sorties.fichiers.filter(({ etat }) => etat !== 'retrait').length : 0;
  }
  /** Sans sortie réglée, ou quand un refus du kit empêche tout fichier, la section n'existe pas. */
  function rendreLesFichiers(): void {
    fichiers.replaceChildren();
    if (!sorties || sorties.fichiers.length === 0) return;
    fichiers.append(creerIntertitre(TEXTES.sorties.fichiers.titre), creerCarteDesFichiers({
      sorties, changementsDesTokens: nombreDeChangements(changements?.entrees ?? []), deplie: depliees.has(ID_DES_FICHIERS),
      auDepliage(ouverte) { if (ouverte) depliees.add(ID_DES_FICHIERS); else depliees.delete(ID_DES_FICHIERS); },
    }));
  }
  function rendre(): void {
    if (!releve || !etat) return;
    element.className = 'vue-tokens';
    if (!enAttente) presenterLeResultat();
    alertes.replaceChildren();
    liste.replaceChildren();
    cartesCochables.clear();
    alerte = null;
    // Une fois par point et par rendu : chaque carte de collection relit ce rattachement.
    const rattachements = new Map([...bloquants, ...pointsAVerifier].map(point => [point, collectionsDuPoint(point, releve!)] as const));
    bloquants.filter(point => !ditParUnConflit(point) && !sortesDuPoint(point).length && rattachements.get(point)!.length === 0).forEach((point, rang) => alertes.append(creerCarteDeConstat(carteDePoint(point, `bloquant-export-${rang}`), {}, TEXTES.carteDeConstat)));
    pointsAVerifier.filter(point => rattachements.get(point)!.length === 0).forEach((point, rang) => alertes.append(creerCarteDeConstat(carteDePoint(point, `a-verifier-export-${rang}`), {}, TEXTES.carteDeConstat)));
    (vue?.blocages ?? []).filter(constat => !constat.variables.some(v => releve!.collections.some(c => c.id === v.collectionId))).forEach((constat, rang) => alertes.append(creerCarteDeConstat(carteDeConstatDeCollection(constat, `blocage-${rang}`), {}, TEXTES.carteDeConstat)));
    if (!nonLu && publication) {
      const publie = rapprocherLeChoix(releve, publication);
      // Les entrées sans paire ne décrivent aucun élément du fichier ouvert.
      const comparable = (e: EtatDuChoix) => rangerLeChoix({ ...e, sansPaire: { collections: [], libraries: [] } });
      if (JSON.stringify(comparable(etat)) !== JSON.stringify(comparable(publie))) {
        alertes.append(creerAlerte('info', { titre: TEXTES.tokens.choixAVerifier }));
      }
      if (!etat.collections.some(restreinte) && publie.collections.some(c => c.origine !== 'apparue' && restreinte(c))) {
        alerte = TEXTES.tokens.toutCoche;
        alertes.append(creerAlerte('verifier', { titre: alerte }));
      }
    }
    const parCarte = rangerLesAvertissements();
    for (const phrase of parCarte.get(null) ?? []) alertes.append(creerAlerte('verifier', { texte: phrase }));
    rendreLaBande();
    liste.append(creerIntertitre(TEXTES.tokensP49.variables));
    for (const c of etat.collections) {
      const collection = releve.collections.find(({ id }) => id === c.id)!;
      const declaree = Object.prototype.hasOwnProperty.call(modesDeclares, c.prefixe);
      const variables = c.exportee && c.dossiers.length
        ? TEXTES.tokens.comptePartiel(nombre(compte(c), 'variable'), collection.nombreDeVariables)
        : nombre(collection.nombreDeVariables, 'variable');
      const modes = collection.modes.filter(m => !c.modes.includes(normalizeName(m.name)));
      const meta = ligneGrise(variables, !c.exportee ? TEXTES.tokens.nonPubliee : modes.length === 1 ? TEXTES.tokens.unMode : modes.map(m => m.name).join(', '));
      const constats = (vue ? [...releve.constats.filter(constat => !constat.bloquant), ...vue.blocages] : releve.constats)
        .filter(constat => constat.variables.some(v => v.collectionId === c.id));
      const points = bloquants.filter(point => !ditParUnConflit(point) && !sortesDuPoint(point).length && rattachements.get(point)!.includes(c.id));
      const refus = pointsAVerifier.filter(point => rattachements.get(point)!.includes(c.id));
      const constat = document.createDocumentFragment();
      points.forEach((point, rang) => constat.append(creerCarteDeConstat(carteDePoint(point, 'point-' + c.id + '-' + rang), {}, TEXTES.carteDeConstat)));
      refus.forEach((point, rang) => constat.append(creerCarteDeConstat(carteDePoint(point, 'refus-' + c.id + '-' + rang), {}, TEXTES.carteDeConstat)));
      constats.forEach((point, rang) => constat.append(creerCarteDeConstat(carteDeConstatDeCollection(point, 'constat-' + c.id + '-' + rang), {}, TEXTES.carteDeConstat)));
      const aVerifier = parCarte.get(c.id) ?? [];
      for (const phrase of aVerifier) constat.append(creerAlerte('verifier', { texte: phrase }));
      const conflits = conflitsDe('collection', c.id);
      const nombreDeBloquants = points.length + constats.filter(point => point.bloquant).length + conflits.length;
      const nombreAVerifier = constats.filter(point => !point.bloquant).length + aVerifier.length + refus.length;
      const carteCollection = creerCarteCochable({
        signe: 'variable', bloquants: nombreDeBloquants, constat: nombreDeBloquants || constats.length || aVerifier.length || refus.length ? constat : undefined,
        libelleDeLaCase: TEXTES.tokens.exporterCollection(c.nom), depliable: true, pile: creerPileDeCarte(c.nom, [meta, ...mentionDApparue(etat.apparues.collections, c.nom)]),
        deplie: depliees.has(c.id), replie: repliees.has(c.id), auDepliage: suivreLeDepliage(c.id),
        aVerifier: nombreAVerifier,
        auChangement(coche) {
          if (nonLu || occupee || relecture || declaree || !etat) return;
          etat = cocherUneCollection(etat, c.id, coche);
          rendre();
          onChoix?.(rangerLeChoix(etat));
        },
      });
      cartesCochables.set(c.id, { carte: carteCollection, prefixe: c.prefixe, bloquants: nombreDeBloquants, aVerifier: nombreAVerifier });
      carteCollection.poserLEtat(!c.exportee ? 'vide' : restreinte(c) ? 'partiel' : 'coche');
      carteCollection.poserEcartee(!c.exportee);
      carteCollection.caseACocher.disabled = nonLu || occupee || relecture || declaree;
      if (declaree) carteCollection.caseACocher.title = TEXTES.tokens.collectionDeclaree;
      const ajouterSection = (titre: string) => {
        carteCollection.corps.append(creerTitreDeRangees(titre));
      };
      const ajouterRangee = (libelle: string, coche: boolean, verrouillee: string | undefined, changer: (coche: boolean) => EtatDuChoix, nombre?: string) => {
        const rangee = creerRangee({ libelle, nombre, coche, verrouillee, auChangement(valeur) {
          if (nonLu || occupee || relecture || verrouillee || !etat) return;
          etat = changer(valeur);
          rendre();
          onChoix?.(rangerLeChoix(etat));
        } });
        rangee.caseACocher.disabled = nonLu || occupee || relecture || verrouillee !== undefined;
        carteCollection.corps.append(rangee.element);
      };
      if (collection.dossiers.length) {
        ajouterSection(TEXTES.tokens.dossiers);
        const coches = collection.dossiers.filter(d => !c.dossiers.includes(d.segment)).length;
        for (const dossier of collection.dossiers) {
          const coche = !c.dossiers.includes(dossier.segment);
          ajouterRangee(dossier.nom, coche, declaree && coche && coches === 1 ? TEXTES.tokens.dernierDossier : undefined,
            valeur => cocherUnDossier(etat!, c.id, dossier.segment, valeur), String(dossier.nombreDeVariables));
        }
      }
      if (collection.modes.length) {
        ajouterSection(TEXTES.tokens.modes);
        for (const mode of collection.modes) {
          const parDefaut = mode.modeId === collection.modeParDefaut;
          ajouterRangee(mode.name, !c.modes.includes(normalizeName(mode.name)),
            declaree ? TEXTES.tokens.modeDeclare : parDefaut ? TEXTES.tokens.modeParDefaut : undefined,
            valeur => cocherUnMode(etat!, c.id, mode.name, valeur, releve!), parDefaut ? TEXTES.tokens.parDefaut : undefined);
        }
      }
      if (collection.extensions.length) {
        ajouterSection(TEXTES.tokens.extensions);
        const ajouterExtensions = (extensions: typeof collection.extensions) => {
          for (const extension of extensions) {
            const nom = normalizeName(extension.nom);
            ajouterRangee(extension.nom, !c.extensions.includes(nom), c.verrouillees.includes(nom) ? TEXTES.tokens.extensionEcartee : undefined,
              valeur => cocherUneExtension(etat!, c.id, extension.nom, valeur, releve!));
            ajouterExtensions(extension.descendantes);
          }
        };
        ajouterExtensions(collection.extensions);
      }
      for (const dossier of collection.dossiers) {
        if (c.dossiers.includes(dossier.segment) && dossier.nombreDeVariablesQuiCitent > 0) {
          carteCollection.corps.append(creerAlerte('info', {
            titre: TEXTES.tokens.dossierCite(dossier.nombreDeVariablesQuiCitent, dossier.nom),
            texte: TEXTES.tokens.valeurConservee(dossier.nombreDeVariablesQuiCitent),
          }));
        }
      }
      ajouterLesConflits(carteCollection, conflits, 'collection', c.id);
      liste.append(carteCollection.element);
    }
    for (const l of etat.libraries) {
      const info = releve.libraries.find(({ key }) => key === l.key);
      if (!info) continue;
      const nom = info.nomDeLibrary ?? info.nom;
      const nombreDeVariables = vue?.libraries.find(({ key }) => key === l.key)?.nombreDeVariables ?? info.nombreDeVariables;
      const modes = info.modes.length === 1 ? TEXTES.tokens.unMode : info.modes.map(m => m.name).join(', ');
      const conflits = conflitsDe('library', l.key);
      const pile = creerPileDeCarte(nom, [ligneGrise(TEXTES.tokens.variablesCitees(nombreDeVariables), l.exportee ? modes : TEXTES.tokens.nonPubliee), ...mentionDApparue(etat.apparues.libraries, l.nom)]);
      const nature = document.createElement('span');
      nature.className = 'nature';
      nature.textContent = TEXTES.tokens.nature;
      pile[0].append(nature);
      const carteLibrary = creerCarteCochable({
        libelleDeLaCase: TEXTES.tokens.exporterLibrary(nom), depliable: true, pile, signe: 'library', bloquants: conflits.length,
        deplie: depliees.has(l.key), replie: repliees.has(l.key), auDepliage: suivreLeDepliage(l.key),
        auChangement(coche) {
          if (nonLu || occupee || relecture || !etat) return;
          etat = cocherUneLibrary(etat, l.key, coche);
          rendre();
          onChoix?.(rangerLeChoix(etat));
        },
      });
      cartesCochables.set(l.key, { carte: carteLibrary, prefixe: l.prefixe, bloquants: conflits.length, aVerifier: 0 });
      carteLibrary.poserLEtat(l.exportee ? 'coche' : 'vide');
      carteLibrary.poserEcartee(!l.exportee);
      carteLibrary.caseACocher.disabled = nonLu || occupee || relecture;
      const explication = document.createElement('p');
      explication.className = 'tokens-explication';
      explication.textContent = l.exportee ? TEXTES.tokens.libraryCochee : TEXTES.tokens.libraryDecochee;
      carteLibrary.corps.append(explication);
      ajouterLesConflits(carteLibrary, conflits, 'library', l.key);
      liste.append(carteLibrary.element);
    }
    const styles = rendreLesStyles(parCarte);
    if (styles.length || cartesDeStyles.length) liste.append(creerIntertitre(TEXTES.tokensP49.styles), ...styles, ...cartesDeStyles);
    poserLesComptes();
  }

  function sortesDuPoint(point: PointBloquant): SorteDeStyles[] {
    return releve?.styles?.filter(s => s.dossiers.some(d => d.noms.some(nom => point.titre.includes(`Style « ${nom} »`)))).map(s => s.sorte) ?? [];
  }

  /** Le style qu'une phrase du moteur nomme en tête, avec sa sorte. Un nom peut commencer par un autre : le plus long l'emporte. Entre deux styles du même nom, le champ dit la sorte. */
  function styleDuTitre(phrase: string): { sorte: SorteDeStyles; nom: string } | null {
    const homonymes = (releve?.styles ?? []).flatMap(s => s.dossiers.flatMap(d => d.noms)
      .filter(nom => phrase.startsWith(`Style « ${nom} »`)).map(nom => ({ sorte: s.sorte, nom }))).sort((a, b) => b.nom.length - a.nom.length);
    return homonymes.find(({ sorte, nom }) => sorteDuChampDeStyle(phrase.slice(`Style « ${nom} », `.length)) === sorte) ?? homonymes[0] ?? null;
  }

  /**
   * Range chaque avertissement sous l'identifiant de la carte qu'il nomme : `styles.<sorte>` pour un style, l'identifiant de la
   * collection dont il cite un token ou un nom CSS, `null` pour les alertes du fichier, au-dessus de la bande.
   */
  function rangerLesAvertissements(): Map<string | null, string[]> {
    const rangees = new Map<string | null, string[]>();
    for (const phrase of avertissements) {
      const style = styleDuTitre(phrase);
      const collection = style ? undefined : releve?.collections.find(c => phrase.includes(`« ${c.prefixe}.`))
        ?? releve?.collections.filter(c => phrase.includes(`« ${tokenCssVariable(c.prefixe)}-`))
          .sort((a, b) => tokenCssVariable(b.prefixe).length - tokenCssVariable(a.prefixe).length)[0];
      const cle = style ? `styles.${style.sorte}` : collection?.id ?? null;
      rangees.set(cle, [...rangees.get(cle) ?? [], phrase]);
    }
    return rangees;
  }

  function nombreDeStyles(sorte: SorteDeStyles, seulementChoisis: boolean): number {
    const choix = etat?.styles?.find(s => s.sorte === sorte);
    if (seulementChoisis && choix?.exportee === false) return 0;
    return releve?.styles?.find(s => s.sorte === sorte)?.dossiers
      .filter(d => !seulementChoisis || !choix?.dossiers.includes(d.segment)).reduce((n, d) => n + d.nombreDeStyles, 0) ?? 0;
  }

  function rendreLesStyles(parCarte: ReadonlyMap<string | null, string[]>): HTMLElement[] {
    const signes = { typography: 'text-style', shadow: 'usage-effet', gradient: 'degrade' };
    return (releve?.styles ?? []).map(style => {
      const choix = etat?.styles?.find(s => s.sorte === style.sorte);
      const exportee = choix?.exportee ?? true;
      const exclusions = choix?.dossiers ?? [];
      const nom = TEXTES.tokens.sortesDeStyles[style.sorte];
      const id = `styles.${style.sorte}`;
      const total = nombreDeStyles(style.sorte, false);
      const compte = exclusions.length ? TEXTES.tokens.comptePartiel(nombre(nombreDeStyles(style.sorte, true), 'style'), total) : nombre(total, 'style');
      const meta = exportee ? compte : ligneGrise(nombre(total, 'style'), TEXTES.tokens.nonPubliee);
      const dependances = exportee ? (vue?.styles?.find(s => s.sorte === style.sorte)?.collectionsNonPubliees ?? []) : [];
      const points = bloquants.filter(p => sortesDuPoint(p).includes(style.sorte));
      const constat = document.createDocumentFragment();
      points.forEach((point, rang) => constat.append(creerCarteDeConstat(carteDePoint(point, `${id}-${rang}`), {}, TEXTES.carteDeConstat)));
      const aVerifier = parCarte.get(id) ?? [];
      const carteStyle = creerCarteCochable({
        signe: signes[style.sorte], depliable: true, deplie: depliees.has(id) || aVerifier.length > 0, replie: repliees.has(id), aVerifier: aVerifier.length,
        pile: creerPileDeCarte(nom, [meta, ...dependances.map(TEXTES.tokens.valeursDeCollection)]),
        libelleDeLaCase: TEXTES.tokens.publierStyles(nom), bloquants: points.length, constat: points.length ? constat : undefined,
        auDepliage: suivreLeDepliage(id),
        auChangement(coche) {
          if (nonLu || occupee || relecture || !etat) return;
          etat = cocherUneSorteDeStyles(etat, style.sorte, coche);
          rendre();
          onChoix?.(rangerLeChoix(etat));
        },
      });
      cartesCochables.set(id, { carte: carteStyle, prefixe: id, bloquants: points.length, aVerifier: aVerifier.length });
      carteStyle.poserLEtat(!exportee ? 'vide' : exclusions.length ? 'partiel' : 'coche');
      carteStyle.poserEcartee(!exportee);
      carteStyle.caseACocher.disabled = nonLu || occupee || relecture;
      carteStyle.corps.append(creerTitreDeRangees(TEXTES.tokens.dossiers));
      for (const dossier of style.dossiers) {
        const rangee = creerRangee({ libelle: dossier.nom || TEXTES.tokens.sansDossier, nombre: String(dossier.nombreDeStyles),
          coche: !exclusions.includes(dossier.segment), auChangement(coche) {
            if (nonLu || occupee || relecture || !etat) return;
            etat = cocherUnDossierDeStyles(etat, style.sorte, dossier.segment, coche);
            rendre();
            onChoix?.(rangerLeChoix(etat));
          } });
        rangee.caseACocher.setAttribute('aria-label', `${nom}, ${dossier.nom || TEXTES.tokens.sansDossier}`);
        rangee.element.title = dossier.noms.join('\n');
        rangee.caseACocher.disabled = nonLu || occupee || relecture;
        carteStyle.corps.append(rangee.element);
      }
      // Sous les dossiers, comme la maquette P47 (Q4) : les champs en dur tiennent en une mention qui compte leurs styles ; un autre avertissement garde sa phrase.
      const enDur = new Set(aVerifier.filter(phrase => phrase.includes(MANQUE_EN_DUR_A_VERIFIER)).map(phrase => styleDuTitre(phrase)?.nom));
      for (const phrase of aVerifier.filter(phrase => !phrase.includes(MANQUE_EN_DUR_A_VERIFIER))) carteStyle.corps.append(creerAlerte('verifier', { texte: phrase }));
      if (enDur.size) carteStyle.corps.append(creerAlerte('verifier', { texte: TEXTES.tokens.valeursEnDur(enDur.size) }));
      return carteStyle.element;
    });
  }

  /** La bande range ses lignes dans l'ordre des cartes : les collections du choix, puis ses libraries. */
  function rendreLaBande(): void {
    const cartes = etat ? [
      ...etat.collections.map(({ prefixe, nom }) => ({ prefixe, nom })),
      ...etat.libraries.map(({ key, prefixe, nom }) => {
        const info = releve?.libraries.find((candidate) => candidate.key === key);
        return { prefixe, nom: info ? info.nomDeLibrary ?? info.nom : nom, signe: 'library' as const };
      }),
    ] : [];
    bande.mettre(changements, cartes);
    poserLesComptes();
  }

  function poserLesComptes(): void {
    const ordre = [...cartesCochables.values()].map(({ prefixe }) => ({ prefixe, nom: prefixe }));
    const { groupes, decochees } = rangerLesChangements(changements?.entrees ?? [], ordre);
    for (const { carte, prefixe, bloquants, aVerifier } of cartesCochables.values()) {
      const retraits = decochees.filter(entree => entree.prefixe === prefixe);
      const nombre = nombreDeChangements(retraits.length ? retraits : groupes.find(groupe => groupe.prefixe === prefixe)?.lignes ?? []);
      carte.poserLesComptes({ compte: { nombre, retraits: retraits.length > 0, libelle: TEXTES.tokensP49.compte(nombre, retraits.length > 0) },
        bloquants, titreDesBloquants: TEXTES.publication.pointsACorriger(bloquants), aVerifier, titreDesAVerifier: TEXTES.publication.constatsAVerifier(aVerifier) });
    }
  }

  /** Les conflits de la vue du choix dont la carte `id` de cette sorte est un porteur. */
  function conflitsDe(sorte: 'collection' | 'library', id: string): ConflitDePublication[] {
    return (vue?.conflits ?? []).filter(({ porteurs }) => porteurs.some(p => p.sorte === sorte && p.id === id));
  }
  /** Vrai quand un conflit de la vue du choix, montré sur la carte d'un porteur, dit déjà ce point : l'export constate le même (`constaterLesConflits`). */
  function ditParUnConflit(point: PointBloquant): boolean {
    return (vue?.conflits ?? []).some(({ genre, cibleId, porteurs }) =>
      point.impact === TEXTES.constats.conflit[genre].consequence
      && point.titre.includes(`« ${genre === 'prefixe-partage' ? cibleId : porteurs[0].nom} »`)
      && porteurs.some(p => (p.sorte === 'collection' ? etat?.collections.some(({ id }) => id === p.id) : releve?.libraries.some(({ key }) => key === p.id))));
  }
  function ajouterLesConflits(carteCochable: ReturnType<typeof creerCarteCochable>, conflits: ConflitDePublication[], sorte: 'collection' | 'library', id: string): void {
    conflits.forEach((conflit, rang) => {
      const porteur = conflit.porteurs.find(p => p.sorte === sorte && p.id === id)!;
      carteCochable.corps.prepend(creerCarteDeConstat(carteDeConflit(conflit, porteur, `conflit-${conflit.genre}-${rang}`), {}, TEXTES.carteDeConstat));
      if (!repliees.has(id)) carteCochable.deplier(true);
    });
  }

  return {
    ...carte,
    element,
    marquerOccupee(valeur) {
      occupee = valeur;
      carte.marquerOccupee(valeur);
      rendre();
    },
    changerDeSujet() {
      carte.changerDeSujet();
      releve = null;
      etat = null;
      publication = null;
      nonLu = true;
      alerte = null;
      depliees.clear();
      stylesDejaVus.clear();
      cartesCochables.clear();
      cartesDeStyles = [];
      modesDeclares = {};
      oublierLeContenu();
      bande.reinitialiser();
      alertes.replaceChildren();
      liste.replaceChildren();
      fichiers.replaceChildren();
    },

    attendreLaLecture() {
      carte.reinitialiser();
      resume.textContent = EN_LECTURE;
    },
    attendreLaPremiereLecture() {
      enAttente = true;
      element.removeAttribute('data-apparait');
      masquerLeContenu(true);
    },
    attendSaPremiereLecture: () => enAttente,
    suivreLaLecture(texte) {
      if (enAttente) resume.textContent = texte;
    },
    reveler() {
      if (!enAttente) return;
      enAttente = false;
      masquerLeContenu(false);
      if (releve && etat) presenterLeResultat();
      // L'attribut reste posé : `rendre()` réécrit `className`, et retirer la classe en cours de fondu l'interromprait.
      element.setAttribute('data-apparait', '');
    },
    recevoirCollections(valeur) {
      releve = valeur;
      for (const style of valeur.styles ?? []) {
        if (style.sorte === 'typography' && !stylesDejaVus.has(style.sorte)) depliees.add('styles.typography');
        stylesDejaVus.add(style.sorte);
      }
      etat = null;
      cartesCochables.clear();
      nonLu = true;
      alerte = null;
      publication = null;
      oublierLeContenu();
      if (relecture) return;
      rendreLaBande();
      liste.replaceChildren();
      alertes.replaceChildren();
      fichiers.replaceChildren();
    },
    attendreLaRelecture() {
      dernierResume = this.resumeDuChoix();
      relecture = true;
      rendre();
    },
    finirLaRelecture() {
      if (!relecture) return;
      relecture = false;
      rendre();
    },
    recevoirChangements(valeur) {
      changements = valeur;
      rendreLaBande();
      rendreLesFichiers();
    },
    recevoirSorties(valeur) {
      sorties = valeur;
      rendreLesFichiers();
    },
    recevoirAvertissements(valeur) {
      if (valeur.length === avertissements.length && valeur.every((phrase, rang) => phrase === avertissements[rang])) return;
      avertissements = valeur;
      rendre();
    },
    recevoirBloquants(valeur) {
      if (JSON.stringify(valeur) === JSON.stringify(bloquants)) return;
      bloquants = valeur;
      rendre();
    },
    recevoirAVerifier(valeur) {
      if (JSON.stringify(valeur) === JSON.stringify(pointsAVerifier)) return;
      pointsAVerifier = valeur;
      rendre();
    },
    recevoirBase: (depot, branche) => bande.recevoirBase(depot, branche),
    recevoirCartesDeStyles(cartes) { cartesDeStyles = cartes; rendre(); },
    montrerPremierBloquant() {
      const premiere = [...cartesCochables.values()].find(carte => carte.bloquants > 0);
      for (const { carte } of cartesCochables.values()) carte.element.classList.remove('carte-ciblee');
      if (!premiere) return;
      premiere.carte.deplier(true);
      marquerCarteCiblee(premiere.carte.element);
      premiere.carte.element.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
    pointsBloquants: () => bloquants.length,
    recevoirChoix(message) {
      etat = message.etat;
      source = message.source;
      nonLu = message.nonLu;
      publication = message.publication ?? null;
      rendre();
    },
    recevoirModes(modes) {
      modesDeclares = modes;
      rendre();
    },
    recevoirVue(valeur) {
      vue = valeur;
      rendre();
    },
    libraryIllisible: () => (vue?.blocages.length ?? 0) > 0,
    resumeDuChoix() {
      if (!releve || !etat) return relecture ? dernierResume : null;
      const cochees = etat.collections.filter(c => c.exportee);
      const styles = (releve.styles ?? []).reduce((n, s) => n + nombreDeStyles(s.sorte, true), 0);
      const variables = nombre(cochees.reduce((somme, c) => somme + compte(c), 0), 'variable');
      const fichiersEnvoyes = nombreDeFichiers() > 0 ? nombre(nombreDeFichiers(), 'fichier') : null;
      if (releve.styles?.length) {
        const avecStyles = TEXTES.tokens.resumeAvecStyles(variables, nombre(styles, 'style'));
        return fichiersEnvoyes === null ? avecStyles : TEXTES.tokens.resumeDuChoix(avecStyles, fichiersEnvoyes);
      }
      return TEXTES.tokens.resumeDuChoix(variables, fichiersEnvoyes ?? nombre(cochees.length, 'collection'));
    },
    aucuneCollection: () => etat !== null && !etat.collections.some(c => c.exportee)
      && !(releve?.styles ?? []).some(s => nombreDeStyles(s.sorte, true) > 0),
    alerteDuChoix: () => alerte,
  };
}
