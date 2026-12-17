/**
 * La carte des fichiers envoyés (P52, 4.3) : la carte d'une collection sans sa case, avec le signe des fichiers produits. Sa tête dit
 * le nombre de fichiers et, quand un fichier change, combien. Dépliée, elle porte une rangée par fichier : le fichier de tokens, puis
 * chaque fichier pour le code, avec ce qu'il contient et ce que la publication en fait.
 */
import { creerCarteCochable, creerCompteDeChangements, creerPile, creerPileDeCarte } from 'ucm-plugin-socle/src/ui/CarteCochable';
import { creerSigne } from 'ucm-plugin-socle/src/ui/Signe';
import type { SortiesDuContenu } from '../../tokens/sorties';
import { TEXTES } from '../textes';

const T = TEXTES.sorties.fichiers;

export interface OptionsDeLaCarteDesFichiers {
  sorties: SortiesDuContenu;
  /** Les changements de `tokens.json` contre sa base (le total de la bande des changements), 0 sans changement. */
  changementsDesTokens: number;
  deplie: boolean;
  auDepliage(deplie: boolean): void;
}

type CompteDeRangee = { sorte: 'changements'; nombre: number } | { sorte: 'nouveau' } | { sorte: 'retrait' } | null;

const nomDe = (chemin: string): string => chemin.slice(chemin.lastIndexOf('/') + 1);

/** Le signe d'un fichier : le fichier de tokens, un fichier TypeScript, ou tout autre fichier du dépôt. */
const signeDe = (chemin: string, tokens: boolean): string => (tokens ? 'dtcg' : chemin.endsWith('.ts') ? 'typescript' : 'fichier');

function compteDeRangee(compte: CompteDeRangee): HTMLSpanElement | null {
  if (compte === null) return null;
  if (compte.sorte === 'retrait') return creerCompteDeChangements({ libelle: T.aRetirer, retraits: true });
  if (compte.sorte === 'nouveau') return creerCompteDeChangements({ libelle: T.nouveau });
  return creerCompteDeChangements({ nombre: compte.nombre, libelle: TEXTES.tokensP49.compte(compte.nombre, false) });
}

/** Une rangée de fichier : le signe, le dossier en second plan puis le nom en gras, dessous ce que le fichier contient, à droite son compte. */
function rangee(chemin: string, tokens: boolean, contenu: string, compte: CompteDeRangee): HTMLDivElement {
  const element = document.createElement('div');
  element.className = 'rang-fichier';
  const nom = document.createElement('span');
  nom.className = 'nom-fichier';
  const dossier = document.createElement('span');
  dossier.className = 'dossier-fichier';
  dossier.textContent = chemin.slice(0, chemin.length - nomDe(chemin).length);
  nom.append(dossier, nomDe(chemin));
  const [, meta] = creerPileDeCarte('', [contenu]);
  element.append(creerSigne(signeDe(chemin, tokens)), creerPile([nom, meta]));
  const droite = compteDeRangee(compte);
  if (droite) element.append(droite);
  return element;
}

/** Le format que tous les fichiers pour le code partagent, `null` quand le dépôt en règle deux. */
function formatCommun(sorties: SortiesDuContenu): 'typescript' | 'json' | null {
  const formats = new Set(sorties.reglages.map(({ format }) => format));
  return formats.size === 1 ? [...formats][0] : null;
}

export function creerCarteDesFichiers({ sorties, changementsDesTokens, deplie, auDepliage }: OptionsDeLaCarteDesFichiers): HTMLDivElement {
  const ecrits = sorties.fichiers.filter(({ etat }) => etat !== 'retrait');
  const modifies = (changementsDesTokens > 0 ? 1 : 0) + sorties.fichiers.filter(({ etat }) => etat !== 'inchange').length;
  const carte = creerCarteCochable({
    libelleDeLaCase: T.titre,
    auChangement: () => undefined,
    depliable: true,
    deplie,
    auDepliage,
    signe: 'fichiers-produits',
    pile: creerPileDeCarte(T.nombre(1 + ecrits.length), [T.contenu(nomDe(sorties.tokens.chemin), ecrits.length, formatCommun(sorties))]),
  });
  carte.element.classList.add('carte-fichiers');
  // La carte n'a pas de case : sa tête commence au signe.
  carte.caseACocher.remove();
  if (modifies > 0) carte.poserLesComptes({ compte: { nombre: modifies, libelle: T.modifies(modifies) } });
  carte.corps.append(
    rangee(sorties.tokens.chemin, true, T.variables(sorties.tokens.nombre), changementsDesTokens > 0 ? { sorte: 'changements', nombre: changementsDesTokens } : null),
    ...sorties.fichiers.map((fichier) => rangee(
      fichier.chemin, false,
      fichier.etat === 'retrait' ? T.retrait : fichier.type === null ? T.variables(fichier.nombre) : T.contenuDuType(fichier.type, fichier.nombre),
      fichier.etat === 'retrait' ? { sorte: 'retrait' }
        : fichier.etat === 'nouveau' ? { sorte: 'nouveau' }
          : fichier.etat === 'modifie' ? { sorte: 'changements', nombre: fichier.changements } : null,
    )),
  );
  return carte.element;
}
