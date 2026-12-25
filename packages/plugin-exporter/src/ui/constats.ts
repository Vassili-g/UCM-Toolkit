/**
 * Les données de la carte commune pour ce que l'Exporter garde : un point à corriger du moteur (`diagnostic`) et un constat du relevé des
 * collections. Les noms du point le rattachent aux cartes des collections. Le socle dessine le constat (`creerCarteDeConstat`).
 *
 * La tête dit la gravité : un point `danger` ou un constat bloquant est bloquant, le reste est à vérifier. La ligne Où nomme le fichier
 * du dépôt ou la collection ; l'encart liste porte les éléments, de sorte qu'un objet paraît une fois par carte.
 */
import {
  mentionDeCollection, mentionDeFichier, mentionDeVariable, morceauEmphase, morceauMention, morceauTexte,
  type ActionDeCarte, type CarteDeConstat, type Mention, type Morceau,
} from '@ucm-kit/core/referentiel';

import type { ConstatDeRefus } from '../messages';
import type { PointACorriger } from './components/CompteRendu';
import type { ConstatDeCollection } from '../tokens/collections';
import type { ConflitDePublication } from '../tokens/exportTokens';
import { TEXTES } from './textes';
import type { PointAVerifier, PointBloquant } from '../tokens/contenuConstruit';
import type { ReleveDesCollections } from '../tokens/collections';

/** Les points du moteur nomment leurs collections dans le titre ou dans les éléments, sans identifiant de collection. */
export function collectionsDuPoint(point: PointBloquant | PointAVerifier, releve: ReleveDesCollections): string[] {
  // « Brand / Dark / bg » revient à la collection « Brand / Dark », le nom le plus long qui ouvre l'élément, et pas à « Brand ».
  const parLongueur = releve.collections.map(({ nom }) => nom).sort((a, b) => b.length - a.length);
  const porteuses = new Set(point.elements?.map(element => parLongueur.find(nom => element.startsWith(`${nom} / `))));
  return releve.collections.filter(({ nom }) =>
    point.titre.includes(`collection « ${nom} »`)
    || porteuses.has(nom)
    || point.elements?.some(element => element.includes(`collection « ${nom} »`) || element === `Collection « ${nom} »`),
  ).map(({ id }) => id);
}

/** L'identifiant de l'action qui sélectionne les calques du point. */
export const ID_SELECTIONNER = 'selectionner';

/**
 * Le texte du moteur, dont les passages entre `**` sont en gras dans la demande de fusion : ils deviennent des emphases. Un nombre
 * impair de marques n'en ferme aucune, et le texte reste tel quel.
 */
export function morceauxAvecGras(texte: string): Morceau[] {
  const segments = texte.split('**');
  if (segments.length % 2 === 0) return [morceauTexte(texte)];
  return segments.flatMap((segment, rang): Morceau[] => (segment === '' ? [] : [rang % 2 === 0 ? morceauTexte(segment) : morceauEmphase(segment)]));
}

/** La carte d'un point du moteur ; `fichier` est le fichier du dépôt que le point concerne, absent quand il n'en nomme aucun. */
export function carteDePoint(point: PointACorriger, id: string, fichier?: string): CarteDeConstat {
  const actions: ActionDeCarte[] = [];
  if (point.nodeIds && point.nodeIds.length > 0) {
    actions.push({
      id: ID_SELECTIONNER,
      principale: true,
      libelle: point.nodeIds.length === 1 ? TEXTES.constats.selectionnerLeLayer : TEXTES.constats.selectionnerLesLayers(point.nodeIds.length),
    });
  }
  return {
    id,
    tete: { gravite: point.severite === 'danger' ? 'bloquant' : 'verifier' },
    ou: fichier === undefined ? [] : [mentionDeFichier(fichier)],
    quoi: morceauxAvecGras(point.titre),
    ...(point.elements && point.elements.length > 0
      ? { encart: { forme: 'liste' as const, lignes: point.elements.map((element) => [morceauTexte(element)]) } }
      : {}),
    ...(point.impact ? { consequence: morceauxAvecGras(point.impact) } : {}),
    ...(point.action ? { geste: morceauxAvecGras(point.action) } : {}),
    ...(actions.length > 0 ? { actions } : {}),
  };
}

/**
 * La carte d'un constat du relevé des collections. Quand toutes les variables sont d'une même collection, la ligne Où la nomme et
 * l'encart liste les variables sans elle ; sinon la ligne Où est vide et chaque variable porte sa collection.
 */
export function carteDeConstatDeCollection(constat: ConstatDeCollection, id: string): CarteDeConstat {
  const collections = [...new Set(constat.variables.map(({ collectionNom }) => collectionNom))];
  const uneSeule = collections.length === 1;
  const ou: Mention[] = uneSeule ? [mentionDeCollection(collections[0])] : [];
  const textes = TEXTES.constats.collection[constat.genre];
  return {
    id,
    tete: { gravite: constat.bloquant ? 'bloquant' : 'verifier' },
    ou,
    quoi: [morceauTexte(textes.quoi)],
    consequence: [morceauTexte(textes.consequence)],
    encart: {
      forme: 'liste',
      lignes: constat.variables.map(({ nom, collectionNom }) => [morceauMention(mentionDeVariable(collectionNom, nom, { sansCollection: uneSeule }))]),
    },
    geste: [morceauTexte(textes.geste)],
  };
}

/**
 * La carte d'un refus ou d'une consigne du dépôt : la tête dit la gravité (`error` bloque, `warning` demande une vérification), la ligne
 * Où nomme les fichiers du refus, et le texte du message, tel que le sandbox l'écrit, est la phrase. Le texte n'est pas encore coupé en
 * phrase et geste : la case 7.1 de P43 le réécrit.
 */
export function carteDeRefus(etat: 'warning' | 'error', texte: string, refus: ConstatDeRefus, id: string): CarteDeConstat {
  return {
    id,
    tete: { gravite: etat === 'error' ? 'bloquant' : 'verifier' },
    ou: refus.objets.map(({ chemin }) => mentionDeFichier(chemin)),
    quoi: [morceauTexte(texte)],
  };
}

/**
 * La carte d'un conflit de publication sur un de ses porteurs. La ligne Où nomme ce porteur ; pour un préfixe partagé, l'encart
 * liste les porteurs du conflit, lui compris.
 */
export function carteDeConflit(conflit: ConflitDePublication, porteur: ConflitDePublication['porteurs'][number], id: string): CarteDeConstat {
  const textes = TEXTES.constats.conflit[conflit.genre];
  return {
    id,
    tete: { gravite: 'bloquant' },
    ou: [mentionDeCollection(porteur.nom)],
    quoi: [morceauTexte(textes.quoi)],
    consequence: [morceauTexte(textes.consequence)],
    ...(conflit.genre === 'prefixe-partage' ? { encart: {
      forme: 'liste' as const,
      lignes: conflit.porteurs.map(({ sorte, nom }) => [morceauTexte(TEXTES.constats.conflit['prefixe-partage'][sorte](nom))]),
    } } : {}),
    geste: [morceauTexte(textes.geste)],
  };
}
