/**
 * Les couleurs qu'un composant peint dans une instance de pièce ou de dépendance (P22, 8.3 ; forme 15.0, §2.8, D3 ; F20).
 *
 * Le relevé d'Architect apparie chaque calque de l'instance à son calque dans le maître du composant placé, après échange de glyphe
 * (`correspondancesDeLaDependance` du socle), et garde les emplacements que `peintureDInstanceChangee` juge changés. Le kit juge ensuite
 * la peinture posée : en dur, ou liée hors des tokens du composant hôte, elle reçoit un constat C88 ; liée à un token de l'hôte, non.
 * Une peinture que le composant placé tient sans changement ne reçoit rien : le maître en répond.
 *
 * Une couleur liée que C80, C19 ou C20 jugent déjà sur la surcharge de l'instance ne reçoit pas de second constat. Sans dossier désigné
 * (F17), aucun constat : le fichier libre vient avec P31.
 */
import { joinTokenPath } from '../format/chemins-de-tokens.js';
import type { SorteDImbrique } from '../referentiel/composition.js';
import type { Constat } from './constat.js';
import { estDansLeDossier } from './couleursDesPieces.js';
import { estUnTokenDuComposantHote } from './nommage.js';
import { peintureVisible, type LayerLu, type PeintureDInstance, type PeintureEtLiaison, type PeintureLue, type ReleveDeComposant, type VariantLu } from './releve.js';

/** Une instance de pièce ou de dépendance voit ses couleurs comparées au maître du composant placé ; un détail garde les siennes sans que l'hôte en réponde. */
export function instanceAComparerAuMaitre(sorte: SorteDImbrique | undefined): boolean {
  return sorte === 'dependance' || sorte === 'piece-interne';
}

const memeCouleur = (gauche: PeintureLue, droite: PeintureLue): boolean =>
  gauche.type === droite.type && peintureVisible(gauche) === peintureVisible(droite) && gauche.opacite === droite.opacite
  && gauche.couleur?.r === droite.couleur?.r && gauche.couleur?.g === droite.couleur?.g && gauche.couleur?.b === droite.couleur?.b && gauche.couleur?.a === droite.couleur?.a;

/**
 * Vrai quand l'hôte a changé cette peinture de l'instance. Une peinture que le designer ne voit pas, qui n'est pas unie ou dont la liaison ne
 * se lit pas ne prouve rien. Une liaison pareille des deux côtés ne change pas, même si sa couleur résolue diffère par mode. Une liaison
 * retirée ou posée se prouve à couleur égale. Deux peintures libres de même couleur ne prouvent pas que l'hôte a peint.
 */
export function peintureDInstanceChangee(posee: PeintureEtLiaison, attendue: PeintureEtLiaison | null): boolean {
  if (posee.peinture.type !== 'SOLID' || !peintureVisible(posee.peinture)) return false;
  if (posee.liaison?.illisible || attendue?.liaison?.illisible) return false;
  if (posee.liaison && attendue?.liaison) return posee.liaison.variable.id !== attendue.liaison.variable.id;
  if (posee.liaison || attendue?.liaison) return true;
  return attendue === null || !memeCouleur(posee.peinture, attendue.peinture);
}

/** Une surcharge liée que `couche.ts` et `mapping.ts` jugent déjà : même calque, même champ, même indice. */
function dejaJugee(layer: LayerLu, { calque, champ, indice }: PeintureDInstance): boolean {
  return layer.liaisons.some((liaison) => (liaison.surcharge?.id ?? layer.id) === calque.id && liaison.champ === champ && liaison.indice === indice);
}

/**
 * Les constats C88 d'un relevé : un par variant, layer d'instance, calque peint, champ et indice. Le propriétaire des tokens est l'hôte, pour
 * les layers de ses variants comme pour ceux de ses pièces. Une pièce n'a pas de variant dans le constat, comme C87.
 */
export function constatsDesCouleursDInstance(releve: ReleveDeComposant, dossier: string | undefined): Constat[] {
  if (dossier === undefined) return [];
  const constats: Constat[] = [];
  const juger = (variant: VariantLu | NonNullable<ReleveDeComposant['wrappers']>[number]['variants'][number], piece: string | null): void => {
    for (const layer of variant.layers ?? []) {
      for (const emplacement of layer.peinturesDInstance ?? []) {
        if (!peintureDInstanceChangee(emplacement.posee, emplacement.attendue)) continue;
        const { liaison } = emplacement.posee;
        const token = liaison ? joinTokenPath(liaison.variable.collection, liaison.variable.nom) : null;
        if (token !== null && (estUnTokenDuComposantHote(token, releve.jeu.nom, dossier) || dejaJugee(layer, emplacement))) continue;
        const origine = token === null ? 'en-dur' : estDansLeDossier(token, dossier) ? 'autre-composant' : 'hors-composant';
        constats.push({
          id: `C88:${variant.id}:${layer.id}:${emplacement.calque.id}:${emplacement.champ}:${emplacement.indice}`,
          code: 'C88', type: 'corriger', famille: 'liaisons', variants: piece === null ? [variant.id] : [], layers: [layer.id],
          faits: {
            ...(piece === null ? {} : { piece }), hote: releve.jeu.nom, variante: variant.nom, instance: layer.nom,
            ...(layer.instanceDe ? { composant: layer.instanceDe.nom } : {}),
            calque: emplacement.calque.nom, champ: emplacement.champ, indice: emplacement.indice, origine, ...(token === null ? {} : { token }),
          },
        });
      }
    }
  };
  for (const variant of releve.variants) juger(variant, null);
  for (const piece of releve.wrappers ?? []) for (const variant of piece.variants) juger(variant, piece.nom);
  return constats;
}
