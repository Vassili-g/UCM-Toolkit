/**
 * Lecture d'un plan Markdown : ses lots (les cases de premier niveau), leurs marques, l'état du plan et le lot suivant.
 * Module pur, sans lecture de fichier ni appel à Git : l'appelant fournit le texte et la date d'un commit.
 *
 * Une case indentée est un sous-lot de son lot : elle ne compte ni dans les lots ni dans `etatDuPlan`, mais `lotsEnCours` la lit.
 * Une case dans un bloc de code est un exemple : aucune ne compte.
 */

export interface HashDuLot { depot: string | null; hash: string }

export type MarqueDuLot = 'mainteneur' | { attend: string } | null;

export interface SousLot { numero: string; fait: boolean }

export interface Lot {
  /** Texte du dernier titre `##` avant la case, sans son numéro de tête. */
  groupe: string;
  numero: string;
  fait: boolean;
  hashes: HashDuLot[];
  marque: MarqueDuLot;
  /**
   * Qui travaille sur le lot, d'après la parenthèse de tête « (en cours : implementeur-exigeant) » : le texte après les deux-points,
   * `''` pour « (en cours) » seul, `null` sans la marque. L'orchestrateur l'écrit au lancement et la remplace par le hash au commit.
   */
  lance: string | null;
  /** Première phrase du lot, sans nom d'agent ni lien, coupée à 90 caractères. */
  texte: string;
  /** Les cases indentées sous le lot, dans l'ordre. */
  sousLots: SousLot[];
  /** Les numéros des lots du plan dont celui-ci dépend : ligne « Dépend de : … » du lot, ou parenthèse « (attend 1.3) ». */
  dependances: string[];
}

const HASH = /^[0-9a-f]{7,40}$/i;
const HASH_DE_DEPOT = /^([\w.-]+)@([0-9a-f]{7,40})$/i;
const ATTEND = /^attend (P\d+)$/;
const ATTEND_UN_LOT = /^attend (\d+\.\d+[a-z]?)$/;
const EN_COURS = /^en cours(?:\s*:\s*(.*\S))?$/;
const NUMERO_DE_LOT = /\b\d+\.\d+[a-z]?\b/g;
const NOMS_D_AGENT = ['implementeur-exigeant', 'implementeur', 'executant', 'verificateur', 'Conversation principale', 'Décision du mainteneur'];
const AGENT_DE_TETE = new RegExp(`^\`?(?:${NOMS_D_AGENT.join('|')})\`?(?![\\w-])`);
const LONGUEUR_MAX = 90;

function groupeDuTitre(titre: string): string {
  return titre.replace(/^\d+(?:\.\d+)*\.?\s+/, '').trim();
}

function texteDuLot(reste: string): string {
  let texte = reste.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^[\s.,:]+/, '');
  for (let precedent = ''; precedent !== texte;) {
    precedent = texte;
    texte = texte.replace(AGENT_DE_TETE, '').replace(/^[\s.,:]+/, '');
  }
  const phrase = /^(.*?[.!?])(?:\s|$)/.exec(texte)?.[1] ?? texte;
  const propre = phrase.trim();
  return propre.length > LONGUEUR_MAX ? `${propre.slice(0, LONGUEUR_MAX - 1).trimEnd()}…` : propre;
}

/** Les numéros cités par « Dépend de : … », jusqu'à la fin de la phrase. « rien » n'en cite aucun. */
function numerosDeDependance(ligne: string): string[] {
  const phrase = /Dépend de\s*:\s*(.*?)(?:\.(?:\s|$)|$)/.exec(ligne)?.[1] ?? '';
  return phrase.match(NUMERO_DE_LOT) ?? [];
}

function marquesDeLaParenthese(contenu: string): { hashes: HashDuLot[]; marque: MarqueDuLot; attendLots: string[]; lance: string | null } {
  const attendLots: string[] = [];
  const hashes: HashDuLot[] = [];
  let marque: MarqueDuLot = null;
  let lance: string | null = null;
  for (const morceau of contenu.split(',').map((m) => m.trim())) {
    const deDepot = HASH_DE_DEPOT.exec(morceau);
    const attend = ATTEND.exec(morceau);
    const enCours = EN_COURS.exec(morceau);
    if (HASH.test(morceau)) hashes.push({ depot: null, hash: morceau });
    else if (deDepot) hashes.push({ depot: deDepot[1], hash: deDepot[2] });
    else if (morceau === 'mainteneur') marque ??= 'mainteneur';
    else if (enCours) lance ??= enCours[1] ?? '';
    else if (attend) marque ??= { attend: attend[1] };
    else if (ATTEND_UN_LOT.test(morceau)) attendLots.push(ATTEND_UN_LOT.exec(morceau)![1]);
  }
  return { hashes, marque, attendLots, lance };
}

/** `Commit : \`hash\`` en fin de case : un ou plusieurs hash entre accents graves. `…` ou un autre texte n'en donne aucun. */
function hashesDeLaFin(fin: string): HashDuLot[] {
  const hashes: HashDuLot[] = [];
  for (const [, contenu] of fin.matchAll(/`([^`]*)`/g)) {
    for (const morceau of contenu.split(',').map((m) => m.trim())) {
      const deDepot = HASH_DE_DEPOT.exec(morceau);
      if (HASH.test(morceau)) hashes.push({ depot: null, hash: morceau });
      else if (deDepot) hashes.push({ depot: deDepot[1], hash: deDepot[2] });
    }
  }
  return hashes;
}

/** Les hash des parenthèses du texte de la case qui ne contiennent que des hash, comme « (e74dd2fa) » ou « (3be281e8, faa53edc) » en fin de case. */
function hashesDesParentheses(reste: string): HashDuLot[] {
  const hashes: HashDuLot[] = [];
  for (const [, contenu] of reste.matchAll(/\(([^()]*)\)/g)) {
    const morceaux = contenu.split(',').map((m) => m.trim());
    if (!morceaux.every((m) => HASH.test(m) || HASH_DE_DEPOT.test(m))) continue;
    for (const morceau of morceaux) {
      const deDepot = HASH_DE_DEPOT.exec(morceau);
      hashes.push(deDepot ? { depot: deDepot[1], hash: deDepot[2] } : { depot: null, hash: morceau });
    }
  }
  return hashes;
}

export function lireLePlan(texte: string): Lot[] {
  const lots: Lot[] = [];
  let groupe = '';
  let dansUnBloc = false;
  let courant: Lot | null = null;
  for (const ligne of texte.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(ligne)) { dansUnBloc = !dansUnBloc; continue; }
    if (dansUnBloc) continue;
    const titre = /^## (.*)$/.exec(ligne);
    if (titre) { groupe = groupeDuTitre(titre[1]); courant = null; continue; }
    const sousCase = /^\s+[-*+] \[([ xX])\]\s*(\S*)/.exec(ligne);
    if (sousCase) {
      lots.at(-1)?.sousLots.push({ numero: sousCase[2].replace(/\.$/, ''), fait: sousCase[1] !== ' ' });
      courant?.dependances.push(...numerosDeDependance(ligne));
      continue;
    }
    const caseCochee = /^[-*+] \[([ xX])\]\s*(.*)$/.exec(ligne);
    if (!caseCochee) {
      courant?.dependances.push(...numerosDeDependance(ligne));
      continue;
    }
    const mot = /^(\S+)\s*(.*)$/.exec(caseCochee[2]);
    const numero = (mot?.[1] ?? '').replace(/\.$/, '');
    const parenthese = /^\(([^)]*)\)(.*)$/.exec(mot?.[2] ?? '');
    const { hashes, marque, attendLots, lance } = marquesDeLaParenthese(parenthese?.[1] ?? '');
    const reste = parenthese ? parenthese[2] : (mot?.[2] ?? '');
    const commit = /Commit :\s*(.*)$/.exec(reste);
    if (commit) hashes.push(...hashesDeLaFin(commit[1]));
    hashes.push(...hashesDesParentheses(commit ? reste.slice(0, commit.index) : reste));
    courant = {
      groupe,
      numero,
      fait: caseCochee[1] !== ' ',
      hashes,
      marque,
      lance,
      texte: texteDuLot(commit ? reste.slice(0, commit.index) : reste),
      sousLots: [],
      dependances: [...attendLots, ...numerosDeDependance(reste)],
    };
    lots.push(courant);
  }
  const numeros = new Set(lots.map((lot) => lot.numero));
  for (const lot of lots) lot.dependances = [...new Set(lot.dependances)].filter((numero) => numero !== lot.numero && numeros.has(numero));
  return lots;
}

export function etatDuPlan(lots: Lot[]): { faits: number; total: number; livre: boolean } {
  const faits = lots.filter((lot) => lot.fait).length;
  return { faits, total: lots.length, livre: lots.length > 0 && faits === lots.length };
}

/** Un lot est prêt quand il est à faire, sans marque ni lancement (`lance`), et que chaque lot dont il dépend est fait. */
export function lotEstPret(lot: Lot, lots: Lot[]): boolean {
  return !lot.fait && lot.marque === null && lot.lance === null && lot.dependances.every((numero) => lots.find((autre) => autre.numero === numero)?.fait !== false);
}

/** Le premier lot prêt, dans l'ordre du plan. */
export function lotSuivant(lots: Lot[]): Lot | null {
  return lots.find((lot) => lotEstPret(lot, lots)) ?? null;
}

export interface EtapeEnCours { groupe: string; faits: number; total: number; prets: string[] }

/**
 * Les étapes (titres `##`) en cours, dans l'ordre du plan : une étape qui a au moins un lot fait et au moins un lot prêt (`lotEstPret`),
 * ou qui contient un lot en cours (`lotsEnCours`). Sans étape commencée, l'étape du premier lot prêt (`lotSuivant`) est en cours :
 * sinon une étape finie suivie d'une étape sans lot coché n'affiche rien. Les lots d'avant le premier titre n'ont pas d'étape.
 */
export function etapesEnCours(lots: Lot[]): EtapeEnCours[] {
  const enCours = new Set(lotsEnCours(lots).map((lot) => lot.numero));
  const etapes: EtapeEnCours[] = [];
  const noms = [...new Set(lots.map((lot) => lot.groupe).filter((nom) => nom !== ''))];
  for (const nom of noms) {
    const deLEtape = lots.filter((lot) => lot.groupe === nom);
    const faits = deLEtape.filter((lot) => lot.fait).length;
    const prets = deLEtape.filter((lot) => lotEstPret(lot, lots)).map((lot) => lot.numero);
    if ((faits > 0 && prets.length > 0) || deLEtape.some((lot) => enCours.has(lot.numero))) etapes.push({ groupe: nom, faits, total: deLEtape.length, prets });
  }
  if (etapes.length > 0) return etapes;
  const suivant = lotSuivant(lots);
  if (suivant === null || suivant.groupe === '') return etapes;
  const deLEtape = lots.filter((lot) => lot.groupe === suivant.groupe);
  return [{ groupe: suivant.groupe, faits: deLEtape.filter((lot) => lot.fait).length, total: deLEtape.length, prets: deLEtape.filter((lot) => lotEstPret(lot, lots)).map((lot) => lot.numero) }];
}

/**
 * Les cases parentes dont la coche contredit leurs sous-cases : une case à sous-cases est faite exactement quand toutes ses sous-cases
 * le sont. La page compte les cases de premier niveau ; une parente oubliée la laisse en retard sur le travail fait.
 */
export function casesParentesIncoherentes(lots: Lot[]): { numero: string; fait: boolean; faits: number; total: number }[] {
  return lots
    .filter((lot) => lot.sousLots.length > 0 && lot.fait !== lot.sousLots.every((sous) => sous.fait))
    .map((lot) => ({ numero: lot.numero, fait: lot.fait, faits: lot.sousLots.filter((sous) => sous.fait).length, total: lot.sousLots.length }));
}

/** Les lots à faire dont une partie seulement des sous-lots est cochée, ou que `lance` marque, avec leur compte. */
export function lotsEnCours(lots: Lot[]): { numero: string; faits: number; total: number }[] {
  return lots
    .map((lot) => ({ lot, numero: lot.numero, faits: lot.sousLots.filter((s) => s.fait).length, total: lot.sousLots.length }))
    .filter(({ lot, faits, total }) => (!lot.fait && lot.lance !== null) || (faits > 0 && faits < total))
    .map(({ numero, faits, total }) => ({ numero, faits, total }));
}

/** La date la plus récente (ISO, comparée comme du texte) des commits locaux des lots faits. */
export function dateDuDernierLot(lots: Lot[], dateDuCommit: (hash: string) => string | null): string | null {
  let derniere: string | null = null;
  for (const lot of lots) {
    if (!lot.fait) continue;
    for (const { depot, hash } of lot.hashes) {
      if (depot !== null) continue;
      const date = dateDuCommit(hash);
      if (date !== null && (derniere === null || date > derniere)) derniere = date;
    }
  }
  return derniere;
}
