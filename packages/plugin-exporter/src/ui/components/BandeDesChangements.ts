/** La bande ouvre la feuille haute du socle. Les filtres et la tête du tableau restent fixes pendant le défilement des collections. */
import { MODE_DE_BASE } from '@ucm-kit/core/format';
import { CHAMPS_DE_TYPOGRAPHIE } from '@ucm-kit/core/referentiel';
import { creerAlerte, creerIcone, libelleDuType } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerBande, creerBandeTenue, creerGroupeDePuces, creerPuce } from 'ucm-plugin-socle/src/ui/Bande';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerSigne } from 'ucm-plugin-socle/src/ui/Signe';
import { creerGroupeDeChangements, creerLigneDeChangement, creerListeDeChangements, creerTeteDeChangements, type ValeurDeChangement } from 'ucm-plugin-socle/src/ui/Changement';
import { createFeuille, type FeuilleUi } from 'ucm-plugin-socle/src/ui/Feuille';
import { creerEtatVide } from 'ucm-plugin-socle/src/ui/EtatVide';
import type { ChangementsDuContenu } from '../../tokens/baseDesChangements';
import type { ChangementDeToken, FeuilleAplatie, LectureDeValeur } from '../../tokens/changements';
import { TEXTES } from '../textes';

/** Les cinq puces de la bande : `tout`, puis une par nature. Une collection décochée compte comme retirée. */
export type FiltreDeNature = 'tout' | 'modifiee' | 'renommee' | 'nouvelle' | 'retiree';
const FILTRES: readonly FiltreDeNature[] = ['tout', 'modifiee', 'renommee', 'nouvelle', 'retiree'];


/** Une carte du choix : son préfixe de chemin, son nom, dans l'ordre où les cartes s'affichent. */
export interface CarteDuChoix { readonly prefixe: string; readonly nom: string; readonly signe?: 'variable' | 'library' }

export interface GroupeDeChangements {
  readonly nom: string;
  /** Le préfixe de chemin que la collection ôte du chemin de ses lignes ; son premier segment pour un groupe sans carte. */
  readonly prefixe: string;
  readonly lignes: ChangementDeToken[];
}

const natureDeFiltre = (entree: ChangementDeToken): Exclude<FiltreDeNature, 'tout'> => (entree.nature === 'collection-exclue' ? 'retiree' : entree.nature === 'mode-par-defaut' || entree.nature === 'collection-parente' ? 'modifiee' : entree.nature);
const poids = (entree: ChangementDeToken): number => (entree.nature === 'collection-exclue' ? entree.nombre ?? 0 : 1);
const cheminDe = (entree: ChangementDeToken): string => (entree.defauts ? `${entree.prefixe}.` : (entree.apres ?? entree.avant)?.p ?? '');
const enSegments = (chemin: string): string => chemin.split('.').join('/');
const sansPrefixe = (chemin: string, prefixe: string): string => (prefixe !== '' && chemin.startsWith(`${prefixe}.`) ? chemin.slice(prefixe.length + 1) : chemin);
const SORTES = ['typography', 'shadow', 'gradient'] as const;
const signesDesStyles = { typography: 'text-style', shadow: 'usage-effet', gradient: 'degrade' };

/** Le nombre de variables que les entrées touchent ; une collection décochée compte ses variables retirées. */
export function nombreDeChangements(entrees: readonly ChangementDeToken[], filtre: FiltreDeNature = 'tout'): number {
  return entrees.filter((entree) => filtre === 'tout' || natureDeFiltre(entree) === filtre).reduce((somme, entree) => somme + poids(entree), 0);
}

/**
 * Les lignes rangées par collection, dans l'ordre des cartes, puis par chemin ; les collections décochées à part. Une ligne dont le
 * chemin n'a pas de carte (collection supprimée du fichier) forme un groupe nommé par son premier segment, après les cartes.
 */
export function rangerLesChangements(entrees: readonly ChangementDeToken[], cartes: readonly CarteDuChoix[]): { groupes: GroupeDeChangements[]; decochees: ChangementDeToken[] } {
  const parRang: GroupeDeChangements[] = [
    ...cartes.filter(carte => !carte.prefixe.startsWith('styles.')).map(({ prefixe, nom }) => ({ nom, prefixe, lignes: [] })),
    ...SORTES.map(sorte => ({ nom: TEXTES.tokens.sortesDeStyles[sorte], prefixe: `styles.${sorte}`, lignes: [] })),
  ];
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
  const groupes = [...parRang.filter(g => !g.prefixe.startsWith('styles.')), ...[...autres.values()].sort((a, b) => (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0)), ...parRang.filter(g => g.prefixe.startsWith('styles.'))].filter(({ lignes }) => lignes.length > 0);
  for (const groupe of groupes) groupe.lignes.sort(parChemin);
  return { groupes, decochees };
}

/** Le mode explicite, sinon le premier qui change, sinon le premier publié. */
function modeDeLaLigne(entree: ChangementDeToken): string {
  if (entree.mode !== undefined) return entree.mode;
  const { avant, apres } = entree;
  const modes = Object.keys((apres ?? avant)?.v ?? {});
  return modes.find(mode => avant && apres && avant.v[mode] !== apres.v[mode]) ?? modes[0] ?? '';
}

/** L'ordre de lecture d'un style de texte, celui du référentiel ; les champs d'une autre valeur composée gardent l'ordre de l'aplati. */
const ORDRE_DES_CHAMPS = CHAMPS_DE_TYPOGRAPHIE;

/** Une lecture de l'aplati telle que la liste l'écrit : un alias en segments, un texte sans le « @ » qui le protège. */
const texteDeLecture = (lecture: string): string =>
  lecture.startsWith('@@') ? lecture.slice(1) : lecture.startsWith('@') ? enSegments(lecture.slice(1)) : lecture;

/** Une valeur composée entière, quand la ligne ne nomme aucun champ (style nouveau ou retiré) : ses champs lisibles, séparés par « · ». `v` est une empreinte, jamais montrée. */
function resumeDesChamps(champs: NonNullable<FeuilleAplatie['c']>[string]): string {
  const rang = (nom: string) => (ORDRE_DES_CHAMPS.includes(nom) ? ORDRE_DES_CHAMPS.indexOf(nom) : ORDRE_DES_CHAMPS.length);
  return Object.entries(champs).sort(([a], [b]) => rang(a) - rang(b))
    .map(([, { a, h }]) => (a === undefined ? h : texteDeLecture(a))).filter(texte => texte !== undefined).join(' · ');
}

/** La valeur d'une lecture : son texte, et sa couleur sans l'opacité quand elle est pleine. */
function valeurLue({ a: texte, h: couleur }: LectureDeValeur): ValeurDeChangement | undefined {
  if (texte === undefined && couleur === undefined) return undefined;
  const lisible = couleur?.length === 9 && couleur.toUpperCase().endsWith('FF') ? couleur.slice(0, 7) : couleur;
  return { texte: texte === undefined ? lisible! : texteDeLecture(texte), couleur };
}

function lireLaValeur(feuille: FeuilleAplatie | undefined, mode: string, champ?: string): ValeurDeChangement | undefined {
  const duChamp = champ === undefined ? undefined : feuille?.c?.[mode]?.[champ] ?? feuille?.r?.[champ];
  const couleur = champ === undefined ? feuille?.h?.[mode] : duChamp?.h;
  const texte = champ === undefined ? feuille?.a?.[mode] : duChamp?.a;
  const champs = champ === undefined ? feuille?.c?.[mode] : undefined;
  if (texte === undefined && couleur === undefined && champs) return { texte: resumeDesChamps(champs) };
  return valeurLue({ a: texte, h: couleur });
}

function nomDuChamp(champ: string | undefined, type: string | undefined): string | undefined {
  if (champ === undefined) return undefined;
  const noms: Record<string, string> = {
    fontSize: 'taille', lineHeight: 'interligne', letterSpacing: 'espacement des lettres', fontFamily: 'famille de police',
    fontWeight: 'graisse', color: 'couleur', offsetX: 'décalage horizontal', offsetY: 'décalage vertical', blur: 'flou', spread: 'étalement',
    position: 'position', inset: 'ombre interne', textCase: 'casse', textDecoration: 'décoration', leadingTrim: 'rognage vertical',
    paragraphSpacing: 'espacement des paragraphes', paragraphIndent: 'retrait des paragraphes', fontStyle: 'style de police',
  };
  const segments = champ.split('.');
  const nom = noms[segments.at(-1)!] ?? segments.at(-1)!;
  if (segments.length === 1) return nom;
  return `${type === 'gradient' ? 'arrêt' : 'ombre'} ${Number(segments[0]) + 1}, ${nom}`;
}

function ligneDe(entree: ChangementDeToken, prefixe: string, contrats: ChangementsDuContenu['contrats']): HTMLElement {
  const nature = natureDeFiltre(entree);
  if (entree.defauts) {
    // `base` désigne la collection elle-même, que la ligne nomme.
    const valeur = (nom: string | undefined): ValeurDeChangement | undefined =>
      (nom === undefined ? undefined : { texte: entree.extension !== undefined && nom === MODE_DE_BASE ? entree.prefixe ?? nom : nom });
    return creerLigneDeChangement({ nature, signe: 'variable',
      nom: entree.extension === undefined ? TEXTES.changements.modeParDefaut : TEXTES.changements.collectionParente(entree.extension),
      avant: valeur(entree.defauts.avant), apres: valeur(entree.defauts.apres) });
  }
  const mode = modeDeLaLigne(entree);
  const avant = entree.lectures ? valeurLue(entree.lectures.avant) : lireLaValeur(entree.avant, mode, entree.champ);
  const apres = entree.lectures ? valeurLue(entree.lectures.apres) : lireLaValeur(entree.apres, mode, entree.champ);
  // Un renommage garde « Même valeur » sauf quand la valeur lisible change aussi : la ligne montre alors les deux, et le mode.
  const renommeeSeulement = nature === 'renommee' && avant?.texte === apres?.texte && avant?.couleur === apres?.couleur;
  const modeMontre = entree.mode ?? (nature === 'renommee' && !renommeeSeulement && mode !== '' ? mode : undefined);
  const ligne = creerLigneDeChangement({
    nature, signe: signeDuType((entree.apres ?? entree.avant)?.t),
    nom: enSegments(sansPrefixe(cheminDe(entree), prefixe)),
    ancienNom: entree.avant ? enSegments(sansPrefixe(entree.avant.p, prefixe)) : undefined,
    ...(renommeeSeulement ? {} : { avant, apres }),
    mode: entree.extension === undefined ? (renommeeSeulement ? undefined : modeMontre) : `${entree.extension} · ${entree.mode}`,
    champ: nomDuChamp(entree.champ, (entree.apres ?? entree.avant)?.t),
  });
  const cites = contrats?.etat === 'lu' && (nature === 'retiree' || nature === 'renommee') ? contrats.parToken[entree.avant!.p] : undefined;
  if (cites?.length) {
    const icone = creerIcone('verifier');
    icone.setAttribute('data-contrats', '');
    icone.setAttribute('aria-hidden', 'false');
    icone.setAttribute('role', 'img');
    icone.setAttribute('aria-label', libelleDuType('verifier'));
    icone.title = TEXTES.changements.contratsCites(cites, nature === 'renommee' ? entree.apres!.p : undefined);
    ligne.querySelector('.ligne-changement-tete')!.append(icone);
  }
  return ligne;
}

function signeDuType(type: string | undefined): string {
  if (SORTES.includes(type as typeof SORTES[number])) return signesDesStyles[type as typeof SORTES[number]];
  if (type === 'fontFamily') return 'type-string';
  if (type === 'color' || type === 'string' || type === 'boolean') return 'type-' + type;
  return 'type-number';
}

export interface BandeDesChangementsUi {
  readonly element: HTMLElement;
  /** Redessine la bande ; `changements` à `null` l'efface. `cartes` : l'ordre des cartes du choix. */
  mettre(changements: ChangementsDuContenu | null, cartes: readonly CarteDuChoix[]): void;
  recevoirBase(depot: string | null, branche?: string): void;
  /** Ferme la feuille et oublie le filtre quand le fichier ou le dépôt change. */
  reinitialiser(): void;
}

export function createBandeDesChangements({ onActualiser }: { onActualiser: () => void }): BandeDesChangementsUi {
  const element = document.createElement('div');
  element.className = 'chg-section';
  let changements: ChangementsDuContenu | null = null;
  let cartes: readonly CarteDuChoix[] = [];
  let feuille: FeuilleUi | null = null;
  let base: { depot: string | null; branche?: string } = { depot: null };
  let filtres: HTMLElement | null = null;
  let liste: HTMLElement | null = null;
  let pied: HTMLElement | null = null;
  let filtre: FiltreDeNature = 'tout';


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

  function rendreLaFeuille(): void {
    if (!feuille || !changements || !filtres || !liste || !pied) return;
    const c = changements;
    const puces = FILTRES.map(id => creerPuce({
      id, libelle: TEXTES.changements.puces[id], nombre: nombreDeChangements(c.entrees, id),
      nomAccessible: TEXTES.changements.nomDUnePuce(TEXTES.changements.puces[id], nombreDeChangements(c.entrees, id)),
      signe: null, actif: id === filtre,
    }, choisi => { filtre = choisi as FiltreDeNature; rendreLaFeuille(); }));
    filtres.replaceChildren(...puces);
    const gardees = c.entrees.filter(entree => filtre === 'tout' || natureDeFiltre(entree) === filtre);
    const { groupes, decochees } = rangerLesChangements(gardees, cartes);
    for (const entree of decochees) {
      const carte = cartes.find(carte => carte.prefixe === entree.prefixe);
      groupes.push({ nom: carte?.nom ?? entree.prefixe ?? '', prefixe: entree.prefixe ?? '', lignes: [entree] });
    }
    const ordre = (prefixe: string) => prefixe.startsWith('styles.') ? cartes.length + 1 + SORTES.findIndex(sorte => prefixe === `styles.${sorte}`) : cartes.findIndex(carte => carte.prefixe === prefixe);
    groupes.sort((a, b) => (ordre(a.prefixe) < 0 ? cartes.length : ordre(a.prefixe)) - (ordre(b.prefixe) < 0 ? cartes.length : ordre(b.prefixe)));
    const sections = groupes.filter(groupe => !decochees.some(entree => entree.prefixe === groupe.prefixe) || groupe.lignes[0]?.nature === 'collection-exclue').map(groupe => {
      const exclue = groupe.lignes.find(entree => entree.nature === 'collection-exclue');
      const lignes = exclue ? [retraitDe(exclue)] : groupe.lignes.map(entree => ligneDe(entree, groupe.prefixe, c.contrats));
      return creerGroupeDeChangements({ nom: groupe.nom, signe: groupe.prefixe.startsWith('styles.') ? signeDuType(groupe.prefixe.slice(7)) : cartes.find(carte => carte.prefixe === groupe.prefixe)?.signe ?? 'variable',
        compte: nombreDeChangements(groupe.lignes), lignes });
    });
    liste.replaceChildren(...(sections.length ? sections : [creerEtatVide(TEXTES.changements.aucun, false)]));
    pied.textContent = base.depot === null ? TEXTES.changements.source[c.source as 'demande' | 'base' | 'historique' | 'poste']
      // Le dernier envoi depuis ce poste n'est pas une publication du dépôt : le pied le dit.
      : (c.source === 'poste' ? TEXTES.tokensP49.basePoste : TEXTES.tokensP49.base)(base.depot, base.branche ?? '');
  }

  function retraitDe(entree: ChangementDeToken): HTMLElement {
    const retrait = document.createElement('p');
    retrait.className = 'chg-retrait-collection';
    retrait.setAttribute('data-nature', 'retiree');
    retrait.textContent = TEXTES.tokensP49.retrait(entree.nombre ?? 0);
    return retrait;
  }

  function ouvrirLaFeuille(): void {
    if (feuille) return;
    filtres = creerGroupeDePuces(TEXTES.changements.nomDesPuces, []);
    const corps = document.createElement('div');
    liste = creerListeDeChangements();
    pied = document.createElement('p');
    corps.append(filtres, creerTeteDeChangements(), liste);
    feuille = createFeuille({ titre: TEXTES.changements.titre, ancrage: 'haut', corps, pied,
      onFermer() { feuille = null; filtres = null; liste = null; pied = null; },
    });
    // Le socle fait défiler la liste quand elle est un enfant direct du corps de feuille.
    feuille.element.querySelector('.feuille-corps')!.replaceChildren(...Array.from(corps.children));
    rendreLaFeuille();
  }

  function rendre(): void {
    if (changements === null) {
      feuille?.fermer();
      element.replaceChildren();
      return;
    }
    const c = changements;
    const contenu = mentions(c);
    const comparaison = c.source === 'demande' || c.source === 'base' || c.source === 'historique' || c.source === 'poste';
    if (comparaison && c.entrees.length === 0) contenu.push(bandeTenue(c));
    else if (comparaison) {
      const bande = element.querySelector<HTMLElement>('.bande-element[aria-haspopup="dialog"]') ?? creerBande({
        signe: creerSigne('avant-apres', { taille: 24 }), libelle: TEXTES.changements.titre, nombre: nombreDeChangements(c.entrees),
        nomAccessible: TEXTES.changements.nomDeLaBande(nombreDeChangements(c.entrees)), ouverte: false,
      }, ouvrirLaFeuille);
      bande.setAttribute('aria-label', TEXTES.changements.nomDeLaBande(nombreDeChangements(c.entrees)));
      bande.querySelector('.nombre')!.textContent = String(nombreDeChangements(c.entrees));
      bande.removeAttribute('aria-expanded');
      bande.setAttribute('aria-haspopup', 'dialog');
      bande.querySelector('.chevron-svg')!.classList.add('suivant');
      bande.title = TEXTES.changements.source[c.source as 'demande' | 'base' | 'historique' | 'poste'];
      contenu.push(bande);
      if (c.source === 'poste' || c.source === 'historique') {
        const source = document.createElement('p');
        source.className = 'chg-source';
        source.textContent = TEXTES.changements.source[c.source];
        contenu.push(source);
      }

    }
    element.replaceChildren(...contenu);
    rendreLaFeuille();
  }

  return {
    element,
    mettre(valeur, ordre) {
      changements = valeur;
      cartes = ordre;
      rendre();
    },
    recevoirBase(depot, branche) { base = { depot, branche }; rendreLaFeuille(); },
    reinitialiser() {
      feuille?.fermer();
      filtre = 'tout';

      changements = null;
      rendre();
    },
  };
}
