/**
 * Le contenu de `tokens.json` que le choix affiché produit, son empreinte et le verdict de 5.1 rejoué dessus.
 * Aucune lecture : la lecture des variables et celle du dépôt sont celles de l'ouverture du mode Tokens.
 */
import { empreinteDuTexte } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { jugerLeDepot } from '../depot';
import type { EtatDuDepot, LectureDuDepot } from '../depot';
import type { EtatDuChoix } from './choix';
import { TokensExportError, construireLesTokens } from './exportTokens';
import type { LectureDesVariables } from './exportTokens';

/** `verdict` est `null` sans dépôt lu (export local, dépôt non lu) : il n'y a rien à juger. */
export type ContenuConstruit =
  | { contenu: string; empreinte: string; verdict: { jumeau: LectureDuDepot['jumeau']; refus: string | null } | null; erreur: null }
  | { contenu: null; empreinte: null; verdict: null; erreur: string };

export function construireLeContenu(lecture: LectureDesVariables, choix: EtatDuChoix, depot: EtatDuDepot): ContenuConstruit {
  try {
    const { content, warnings } = construireLesTokens(lecture, choix);
    return {
      contenu: content,
      empreinte: empreinteDuTexte(content),
      verdict: depot.etat === 'lu' ? jugerLeDepot(depot, { kind: 'tokens', filename: 'tokens.json', content, warnings }) : null,
      erreur: null,
    };
  } catch (erreur) {
    if (erreur instanceof TokensExportError) return { contenu: null, empreinte: null, verdict: null, erreur: erreur.message };
    throw erreur;
  }
}
