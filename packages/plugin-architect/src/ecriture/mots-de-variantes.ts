/**
 * Écrit les corrections de sorte `mot-de-variante` (C32, mot inconnu du nom d'un token) : ce que le designer dit d'un mot se range dans
 * le choix du composant, jamais dans un nom (P55).
 *
 * La correction vise le jeu de variants ou le composant autonome (`cible.layer`), le mot écrit (`avant`) et la réponse (`apres.cle`). Une clé
 * `<propriété>\u0000<valeur>` ajoute le mot à `mots[<propriété>][<valeur>]`, à côté des mots que d'autres
 * réponses ont donnés à cette valeur de variante (`avecLeMotDeLaValeur` range une chaîne pour un seul mot, une liste à partir de deux, sans doublon). Une clé vide ajoute le mot
 * à `decoratifs`, une seule fois : le kit ne le demande plus ni ne le contrôle. Un mot rangé pour une valeur sort des mots décoratifs, et le
 * choix garde ses `unites`, ses autres mots et ses autres mots décoratifs. Le choix s'écrit par `rangerLeChoixDuComposant`, sous la clé et
 * le nom que le jeu porte encore (une valeur que le même lot vient de renommer reçoit le mot sous son nouveau nom, `renommees`) : un nœud retiré, ou qui n'est plus ni un jeu de variants ni un composant autonome (un variant d'un jeu, par exemple), saute la correction (`objet-change`).
 */
import { avecLeMotDeLaValeur, motsDeLaValeur, type Correction, type MotDeValeur } from '@ucm-kit/core/controles';

import { lireLeChoixDuComposant, lireLesChoixDesComposants, rangerLeChoixDuComposant, type PortDeLibraryChoisie } from './configuration';
import type { LiaisonSautee } from './liaisons';

export interface JeuDeMots {
  readonly type: string;
  readonly removed?: boolean;
  readonly key?: string;
  readonly name: string;
  readonly parent?: { readonly type: string } | null;
}

export interface ApiDeMotsDeVariantes extends PortDeLibraryChoisie {
  getNodeByIdAsync(id: string): Promise<JeuDeMots | null>;
}

export interface ResultatDesMotsDeVariantes {
  readonly ecrites: string[];
  readonly sautees: LiaisonSautee[];
}

const apiDeFigma = (): ApiDeMotsDeVariantes => figma as unknown as ApiDeMotsDeVariantes;

/** Un jeu de variants, ou un composant autonome (un `COMPONENT` hors de tout jeu) : un variant d'un jeu ne porte pas de choix. */
const estUnJeuOuUnAutonome = (noeud: JeuDeMots): boolean =>
  noeud.type === 'COMPONENT_SET' || (noeud.type === 'COMPONENT' && noeud.parent?.type !== 'COMPONENT_SET');

/** La propriété et la valeur d'une clé de candidat ; `null` pour « Aucune valeur » (clé vide) ou une clé que la forme ne lit pas. */
function lireLaCle(cle: string): { propriete: string; valeur: string } | null | 'illisible' {
  if (cle === '') return null;
  const coupe = cle.indexOf('\u0000');
  if (coupe <= 0 || coupe === cle.length - 1) return 'illisible';
  return { propriete: cle.slice(0, coupe), valeur: cle.slice(coupe + 1) };
}

/**
 * Après le renommage d'une valeur de variant (`nom-de-valeur`), range sous son nouveau nom les mots déjà rangés pour l'ancien : le kit lit un
 * mot par la valeur que le variant porte. Un mot déjà rangé sous le nouveau nom reste, sans doublon. Sans effet hors choix rangé.
 */
export async function deplacerLesMotsDesValeursRenommees(renommees: readonly Correction[], api: ApiDeMotsDeVariantes = apiDeFigma()): Promise<void> {
  for (const { cible, avant, apres } of renommees) {
    try {
      const jeu = cible.layer ? await api.getNodeByIdAsync(cible.layer).catch(() => null) : null;
      if (!jeu || jeu.removed || !jeu.key || !cible.champ || !avant || !apres.nom || avant === apres.nom) continue;
      const courant = lireLesChoixDesComposants(api).find(({ cle }) => cle === jeu.key);
      const parValeur = courant?.mots?.[cible.champ];
      if (!courant || !parValeur || !(avant in parValeur)) continue;
      const { [avant]: anciens, ...autres } = parValeur;
      const reunis = motsDeLaValeur(anciens).reduce<MotDeValeur | undefined>((valeur, mot) => avecLeMotDeLaValeur(valeur, mot), autres[apres.nom]);
      const mots = { ...courant.mots, [cible.champ]: { ...autres, ...(reunis === undefined ? {} : { [apres.nom]: reunis }) } };
      rangerLeChoixDuComposant(api, jeu.key, { nom: jeu.name, unites: courant.unites, mots });
    } catch { /* Le renommage est écrit ; un choix illisible reste tel qu'il est rangé. */ }
  }
}

/** Applique les corrections de sorte `mot-de-variante`, une à la fois, sans point d'annulation. Les autres sortes sont ignorées. */
export async function ecrireLesMotsDeVariantes(
  corrections: readonly Correction[], api: ApiDeMotsDeVariantes = apiDeFigma(), renommees: readonly Correction[] = [],
): Promise<ResultatDesMotsDeVariantes> {
  const ecrites: string[] = [];
  const sautees: LiaisonSautee[] = [];
  for (const correction of corrections.filter(({ sorte }) => sorte === 'mot-de-variante')) {
    try {
      const identifiant = correction.cible.layer;
      const jeu = identifiant ? await api.getNodeByIdAsync(identifiant).catch(() => null) : null;
      const mot = correction.avant;
      const reponse = correction.apres.cle === undefined ? 'illisible' : lireLaCle(correction.apres.cle);
      if (!jeu || jeu.removed || !estUnJeuOuUnAutonome(jeu) || !jeu.key || !mot || reponse === 'illisible') { sautees.push({ id: correction.id, motif: 'objet-change' }); continue; }
      const courant = lireLesChoixDesComposants(api).find(({ cle }) => cle === jeu.key);
      const decoratifs = (courant?.decoratifs ?? []).filter((autre) => autre !== mot);
      const mots = { ...courant?.mots };
      if (reponse === null) decoratifs.push(mot);
      else {
        // Le lot a pu renommer cette valeur juste avant : le kit lit le mot par la valeur que le variant porte maintenant.
        const renommee = renommees.find(({ cible, avant }) => cible.layer === identifiant && cible.champ === reponse.propriete && avant === reponse.valeur);
        const valeur = renommee?.apres.nom ?? reponse.valeur;
        mots[reponse.propriete] = { ...mots[reponse.propriete], [valeur]: avecLeMotDeLaValeur(mots[reponse.propriete]?.[valeur], mot) };
      }
      const choix = { nom: jeu.name, unites: lireLeChoixDuComposant(api, jeu.key), ...(Object.keys(mots).length ? { mots } : {}), decoratifs };
      if (!rangerLeChoixDuComposant(api, jeu.key, choix)) { sautees.push({ id: correction.id, motif: 'erreur' }); continue; }
      ecrites.push(correction.id);
    } catch {
      sautees.push({ id: correction.id, motif: 'erreur' });
    }
  }
  return { ecrites, sautees };
}
