/**
 * La forme d'une ligne fixe : une ligne de 24 px, avec l'icône de son ton, un texte coupé par une ellipse et des gestes à droite.
 * Les plugins qui l'emploient posent le comportement : Palettes ouvre le texte entier dans une bulle ([UI-17]), la zone de
 * publication en fait l'état du pied. Le fichier ne pose que le DOM et l'icône du ton ; les styles sont ceux de `langage.css`.
 */
import { creerIcone, type TypeDAlerte } from './Alerte';
import { creerSvgDuSigne } from './Signe';

/** Le ton d'une ligne. Sa couleur ne dit que la sévérité, et son icône la redit sans couleur ([VER-14]). `tenu` dit un état acquis. */
export type TonDeLigne = 'neutre' | 'avertissement' | 'danger' | 'butee' | 'tenu';

/** Les tons de sévérité prennent l'alerte du socle qui porte leur sens ; la butée, le signe `butee` du kit ; le ton neutre n'a pas d'icône. */
const ALERTE_DU_TON: Readonly<Record<'avertissement' | 'danger' | 'tenu', TypeDAlerte>> = { avertissement: 'corriger', danger: 'bloquant', tenu: 'tenu' };

export function iconeDeLigne(ton: TonDeLigne): readonly Node[] {
  if (ton === 'neutre') return [];
  return [ton === 'butee' ? creerSvgDuSigne('butee', 12) : creerIcone(ALERTE_DU_TON[ton])];
}

export interface SqueletteDeLigne {
  readonly element: HTMLDivElement;
  readonly icone: HTMLSpanElement;
  /** Un bouton, ou un `span` quand `cliquable` est faux. */
  readonly texte: HTMLElement;
  readonly gestes: HTMLSpanElement;
}

/**
 * Les trois places d'une ligne, au ton neutre : icône, texte, gestes. Le texte est un bouton quand la ligne s'ouvre ou se clique,
 * un `span` quand elle ne fait que dire.
 */
export function creerSqueletteDeLigne({ cliquable = true }: { readonly cliquable?: boolean } = {}): SqueletteDeLigne {
  const element = document.createElement('div');
  element.className = 'ligne-fixe';
  element.dataset.ton = 'neutre';
  const icone = document.createElement('span');
  icone.className = 'ligne-fixe-icone';
  icone.setAttribute('aria-hidden', 'true');
  let texte: HTMLElement;
  if (cliquable) {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'ligne-fixe-texte';
    texte = bouton;
  } else {
    texte = document.createElement('span');
    texte.className = 'ligne-fixe-texte';
  }
  const gestes = document.createElement('span');
  gestes.className = 'ligne-fixe-gestes';
  element.append(icone, texte, gestes);
  return { element, icone, texte, gestes };
}
