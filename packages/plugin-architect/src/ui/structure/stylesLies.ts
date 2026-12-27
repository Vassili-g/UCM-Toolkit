/**
 * La lecture des liaisons de styles pour le mode Tokens. C96 : un champ de style local de texte ou d'ombre lié à une variable que les collections du fichier
 * ne portent pas (P53, 2.1). Le kit rend un constat par champ (`controlerLesStyles`), avec une correction quand une seule variable locale
 * porte le même nom lu ; ce fichier regroupe les constats d'un même style en une carte (`CarteDeStyleLie`), sans DOM. La carte se
 * dessine dans `carte.ts` (`carteDeStyleLie`), ses cases vivent dans `corrections.ts`.
 *
 * Une correction dont les valeurs sont égales arrive cochée (`cocheeParDefaut`), seconde exception à la règle des cases décochées après
 * le remplacement unique d'alias C20. Un champ sans correction (zéro ou plusieurs candidats, liaison illisible) reste dans la carte sans case.
 *
 * Un champ hors du groupe des autres (C63 `style-hors-du-groupe`, P58 5.4) n'a de correction qu'après la réponse à sa question : sa carte
 * garde la phrase de la question, et arrive cochée quand les deux variables valent la même chose dans chaque mode.
 *
 * Les styles rangés par écran (C63 `style-du-mode`) ont une seule question (`stylesParEcran.ts`). Ici, les noms de style dont un champ a
 * plusieurs variables possibles : ceux qui reçoivent les mêmes partagent une carte, sans case.
 */
import { enListe, GENRE_HORS_DU_GROUPE, type ChampDeJeu } from '@ucm-kit/core/controles';
import { CHAMPS_DES_STYLES } from '@ucm-kit/core/referentiel';

import type { Constat } from '../../messages/commun';
import { TEXTES } from '../textes';
import { TEXTES_STYLES } from '../textes/stylesEnDur';
import { TEXTES_STYLES_LIES as T } from '../textes/stylesLies';
import { constatsParEcran } from './stylesParEcran';
import { categorieDuStyle, texteDeLaValeur, type CategorieDeStyle } from './stylesEnDur';

export const GENRE_DE_C96 = 'style-lie-a-une-variable-perimee';

/** Vrai pour un constat C96. */
export const estUnConstatDeLiaison = (constat: Constat): boolean => constat.code === 'C96' && constat.faits.genre === GENRE_DE_C96;

/** Un champ du style : ce que le style lie aujourd'hui, et ce que la correction propose quand elle existe. */
export interface ChampDeStyleLie {
  readonly saisieAvant?: string;
  readonly saisieApres?: string;
  /** Celui du constat, donc de la correction quand elle existe. */
  readonly id: string;
  readonly nom: string;
  /** La variable liée aujourd'hui ; `null` quand Figma ne la rend pas. */
  readonly liee: { readonly nom: string; readonly collection: string } | null;
  /** La valeur du champ dans le style, pour la comparer à celle de la variable proposée. */
  readonly valeur?: string;
  readonly candidats: number;
  /** La variable locale proposée ; absente sans correction. */
  readonly proposee?: { readonly nom: string; readonly collection: string; readonly valeur?: string; readonly egale: boolean };
}

export interface CarteDeStyleLie {
  /** Le titre d'une carte qui ne dit pas une variable absente du fichier. */
  readonly titre?: string;
  /** La phrase de la carte d'un champ hors du groupe des autres ; absente, la carte dit les variables absentes du fichier. */
  readonly phrase?: readonly (string | { readonly chemin: string })[];
  readonly modesDuJeu?: { readonly styles: readonly string[] };
  readonly jeu?: true;
  readonly sorte: 'styles';
  /** `C96:<identifiant du style>` : une carte par style. */
  readonly cle: string;
  readonly categorie: CategorieDeStyle;
  readonly style: string;
  readonly estUneOmbre: boolean;
  readonly type: Constat['type'];
  readonly champs: readonly ChampDeStyleLie[];
  /** Les champs qui portent une correction, donc une case : le pied commun compte ceux-là. */
  readonly lignes: readonly { readonly id: string; readonly cocheeParDefaut: boolean }[];
}

/** L'identifiant du style dans `C96:<style>:<champ>[:<effet>]` : l'identifiant d'un style de Figma contient lui-même des deux-points. */
function identifiantDuStyle(constat: Constat): string {
  const effet = constat.faits.effet;
  const suffixe = `:${String(constat.faits.champ)}${effet === undefined ? '' : `:${effet}`}`;
  return constat.id.slice('C96:'.length, constat.id.length - suffixe.length);
}

/** Le champ que la question d'un champ hors du groupe nomme. */
export const sujetDuStyle = ({ faits }: Constat): { champ: string; sorte: 'texte' | 'ombre'; ombre?: number } => ({
  champ: String(faits.champ), sorte: faits.sorte === 'ombre' ? 'ombre' : 'texte', ...(typeof faits.ombre === 'number' ? { ombre: faits.ombre } : {}),
});

/** La phrase d'un champ hors du groupe des autres, sur sa question, sa correction et sa carte gardée. */
export function phraseDuChampHorsDuGroupe(constat: Constat): readonly (string | { readonly chemin: string })[] {
  const { variable, groupe, autres, compares } = constat.faits;
  return TEXTES.champHorsDuGroupe.phrase(sujetDuStyle(constat), String(variable), String(groupe), Number(autres), Number(autres) === Number(compares) - 1);
}

/** Le titre d'un champ hors du groupe des autres : la variable à relier quand la valeur reste la même. */
export const titreDuChampHorsDuGroupe = ({ faits }: Constat): string =>
  TEXTES.champHorsDuGroupe.titre(String(faits.champ), String(faits.groupe).split('/').at(-1)!, faits.valeurs === 'egales');

/** Une valeur du kit (`24px`, `150%`, `#24364A`, `Bold`) dite comme celle de C95 (`24 px`, `150 %`). */
export function valeurDite(valeur: unknown): string | undefined {
  if (typeof valeur !== 'string') return undefined;
  const mesure = /^(-?\d+(?:\.\d+)?)(px|%)$/u.exec(valeur);
  return mesure ? texteDeLaValeur({ nombre: Number(mesure[1]), unite: mesure[2] as 'px' | '%' }) : valeur;
}

export function libelleDuChamp(sorte: 'texte' | 'ombre', champ: string): string {
  const definitions: readonly { readonly libelle: string; readonly liaisons: readonly string[] }[] = CHAMPS_DES_STYLES[sorte];
  return definitions.find(({ liaisons }) => liaisons.includes(champ))?.libelle ?? champ;
}

/**
 * Les `style-du-mode` par carte : les constats d'un même nom de style, puis les noms dont les champs reçoivent les mêmes variables. Un champ
 * sans variable ne sépare pas deux noms : sa ligne le dit.
 */
function grouperParVariables(constats: readonly Constat[]): { noms: string[]; constats: Constat[] }[] {
  const parNom = new Map<string, Constat[]>();
  for (const constat of constats) {
    const nom = String(constat.faits.jeu);
    parNom.set(nom, [...(parNom.get(nom) ?? []), constat]);
  }
  const parVariables = new Map<string, { noms: string[]; constats: Constat[] }>();
  for (const [nom, duNom] of parNom) {
    const variables = duNom.flatMap(({ faits, champsDeStyle }) => {
      const cles = champsDeStyle?.[0]?.candidats.map(({ cle }) => cle) ?? [];
      return cles.length === 0 ? [] : [JSON.stringify([faits.champ, cles.sort()])];
    });
    const cle = JSON.stringify([...new Set(variables)].sort());
    const groupe = parVariables.get(cle) ?? { noms: [], constats: [] };
    groupe.noms.push(nom);
    groupe.constats.push(...duNom);
    parVariables.set(cle, groupe);
  }
  return [...parVariables.values()];
}

/** Les valeurs saisies d'un champ : chacune avec les modes de ses styles, ou avec leurs noms quand un même mode porte deux valeurs. */
function valeursSaisies(constats: readonly Constat[]): string {
  const parValeur = new Map<string, Constat[]>();
  for (const constat of constats) {
    const valeur = String(valeurDite(constat.faits.avant));
    parValeur.set(valeur, [...(parValeur.get(valeur) ?? []), constat]);
  }
  const modesDe = (lus: readonly Constat[]): string[] => [...new Set(lus.map(({ faits }) => String(faits.mode)))];
  const modes = [...parValeur.values()].flatMap(modesDe);
  const parStyle = new Set(modes).size < modes.length;
  return T.valeurs([...parValeur].map(([valeur, lus]) => (parStyle ? T.valeurEtStyles(valeur, lus.map(({ faits }) => String(faits.style))) : TEXTES_STYLES.valeurEtModes(valeur, modesDe(lus)))));
}

/** Les cartes de C96, une par style, dans l'ordre des constats. */
export function lireLesStylesLies(constats: readonly Constat[]): CarteDeStyleLie[] {
  const parStyle = new Map<string, Constat[]>();
  for (const constat of constats.filter(estUnConstatDeLiaison)) {
    const cle = `C96:${identifiantDuStyle(constat)}`;
    parStyle.set(cle, [...(parStyle.get(cle) ?? []), constat]);
  }
  const cartes = [...parStyle].map(([cle, deLaCarte]): CarteDeStyleLie => {
    const [premier] = deLaCarte;
    const estUneOmbre = premier.faits.sorte === 'ombre';
    // Le rang de l'ombre se dit dès que le style en lie une autre que la première : « Flou » seul suffit pour une ombre unique.
    const surLaPremiereOmbre = deLaCarte.every(({ faits }) => faits.effet === undefined || faits.effet === 1);
    const champs = deLaCarte.map((constat): ChampDeStyleLie => {
      const { faits, correction } = constat;
      const effet = typeof faits.effet === 'number' && !surLaPremiereOmbre ? faits.effet : undefined;
      return {
        id: constat.id,
        nom: T.nomDuChamp(libelleDuChamp(estUneOmbre ? 'ombre' : 'texte', String(faits.champ)), effet),
        liee: typeof faits.variable === 'string' ? { nom: faits.variable, collection: String(faits.collection ?? '') } : null,
        ...(valeurDite(faits.avant) === undefined ? {} : { valeur: valeurDite(faits.avant) }),
        candidats: Number(faits.candidats ?? 0),
        ...(correction === undefined ? {} : {
          proposee: { nom: correction.apres.nom, collection: correction.apres.collection ?? '', egale: faits.valeurs === 'egales', ...(valeurDite(faits.apres) === undefined ? {} : { valeur: valeurDite(faits.apres) }) },
        }),
      };
    });
    return {
      sorte: 'styles', cle, categorie: categorieDuStyle(premier), style: String(premier.faits.style ?? ''), estUneOmbre, type: premier.type, champs,
      lignes: deLaCarte.flatMap((constat) => (constat.correction ? [{ id: constat.id, cocheeParDefaut: constat.faits.valeurs === 'egales' }] : [])),
    };
  });
  for (const constat of constats.filter(c => c.faits.genre === 'style-hors-du-jeu' && c.correction)) {
    const correction = constat.correction!;
    const { faits } = constat;
    const dit = (nature: unknown, valeur: unknown): string => nature === 'auto' ? T.automatique : `${String(valeur)}${nature === '%' ? ' %' : nature === 'px' ? ' px' : ''}`;
    cartes.push({
      sorte: 'styles', cle: constat.id, categorie: 'textes', style: String(faits.style), estUneOmbre: false, type: constat.type, jeu: true,
      titre: TEXTES.jeuDeStyles.titre(TEXTES.jeuDeStyles.champs[String(faits.champ)].sujet, String(faits.style)),
      phrase: [T.differeDesAutres(faits.champ as ChampDeJeu, String(faits.jeu))],
      champs: [{ id: constat.id, nom: T.nomDuChamp(libelleDuChamp('texte', correction.cible.champ ?? '')), candidats: 1,
        liee: faits.nature === 'lie' ? { nom: String(faits.valeur), collection: '' } : null,
        ...(faits.nature === 'lie' ? {} : { saisieAvant: dit(faits.nature, faits.valeur) }),
        ...(faits.natureDesAutres === 'lie' ? {} : { saisieApres: dit(faits.natureDesAutres, faits.valeurDesAutres) }),
        proposee: { nom: correction.apres.nom, collection: '', egale: false },
      }], lignes: [{ id: correction.id, cocheeParDefaut: false }],
    });
  }
  for (const constat of constats.filter(c => c.faits.genre === GENRE_HORS_DU_GROUPE && c.correction)) {
    const correction = constat.correction!;
    const { faits } = constat;
    const sorte = faits.sorte === 'ombre' ? 'ombre' : 'texte';
    const egale = faits.valeurs === 'egales';
    const collection = correction.apres.collection ?? '';
    cartes.push({
      sorte: 'styles', cle: constat.id, categorie: categorieDuStyle(constat), style: String(faits.style), estUneOmbre: sorte === 'ombre', type: constat.type,
      titre: titreDuChampHorsDuGroupe(constat), phrase: egale ? [TEXTES.champHorsDuGroupe.valeurIdentique] : phraseDuChampHorsDuGroupe(constat),
      champs: [{ id: constat.id, nom: T.nomDuChamp(libelleDuChamp(sorte, String(faits.champ)), typeof faits.ombre === 'number' ? faits.ombre : undefined), candidats: 1,
        liee: { nom: correction.avant ?? '', collection }, valeur: valeurDite(faits.avant),
        proposee: { nom: correction.apres.nom, collection, egale, valeur: valeurDite(faits.apres) },
      }], lignes: [{ id: correction.id, cocheeParDefaut: egale }],
    });
  }
  for (const { noms, constats: duGroupe } of grouperParVariables(constatsParEcran(constats).autres)) {
    const styles = [...new Set(duGroupe.map(c => String(c.faits.style)))];
    const parChamp = new Map<string, Constat[]>();
    for (const constat of duGroupe) {
      const champ = String(constat.faits.champ);
      parChamp.set(champ, [...(parChamp.get(champ) ?? []), constat]);
    }
    cartes.push({
      sorte: 'styles', cle: `C63:jeu-mode:${noms[0]}`, categorie: 'textes', style: enListe(noms), estUneOmbre: false, type: 'verifier',
      titre: T.titreDuJeu(noms), modesDuJeu: { styles },
      champs: [...parChamp].map(([champ, duChamp]) => { const c = duChamp[0]; return { id: c.id, nom: libelleDuChamp('texte', champ),
        liee: null, saisieAvant: valeursSaisies(duChamp), candidats: Number(c.faits.candidats),
        saisieApres: c.champsDeStyle?.[0]?.candidats.map(v => `${v.collection}/${v.nom}`).join(', ') || T.sansVariable,
      }; }),
      lignes: [],
    });
  }
  return cartes;
}
