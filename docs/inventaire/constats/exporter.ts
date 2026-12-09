/**
 * Les cartes de l'Exporter : un point du moteur (`carteDePoint`), un constat du relevé des collections de chaque genre
 * (`carteDeConstatDeCollection`) et une consigne du dépôt (`carteDeRefus`, texte du verdict de `verdictDePrevol`). Les points et les
 * constats de collection sont écrits pour la page, sur les noms d'un composant et d'une collection plausibles ; les cartes viennent des
 * conversions du plugin. Les refus de collision et de références que `depot.ts` écrit ne sont pas montrés : ses fonctions ne sont pas
 * exportées.
 */
import { verdictDePrevol } from '../../../packages/plugin-exporter/src/prevol';
import type { ConstatDeCollection } from '../../../packages/plugin-exporter/src/tokens/collections';
import { carteDeConstatDeCollection, carteDePoint, carteDeRefus } from '../../../packages/plugin-exporter/src/ui/constats';
import type { PointACorriger } from '../../../packages/plugin-exporter/src/ui/components/CompteRendu';
import type { CarteDePage } from './types';

const ORIGINE = 'point écrit pour la page';

const POINT: PointACorriger = {
  famille: 'fichier',
  titre: 'Deux variables donnent le même token **color.fond.page**.',
  elements: ['Primitives/fond/page', 'Theme/fond/page'],
  impact: 'Le fichier tokens.json garde la première.',
  action: 'Renommez l’une des deux dans Figma, puis relancez l’analyse.',
};

const origine = (id: string, nom: string, collectionNom: string) => ({ id, nom, collectionId: `c-${collectionNom}`, collectionNom });

const COLLECTIONS: readonly { titre: string; constat: ConstatDeCollection }[] = [
  { titre: 'Collection, alias sans cible', constat: { genre: 'alias-sans-cible', cibleId: 'VariableID:12/34', bloquant: false, variables: [origine('1', 'fond/page', 'Theme'), origine('2', 'fond/carte', 'Theme')] } },
  { titre: 'Collection, variable de library illisible', constat: { genre: 'variable-de-library-illisible', cibleId: 'VariableID:56/78', bloquant: true, variables: [origine('3', 'texte/lien', 'Theme')] } },
  { titre: 'Collection, collection de library illisible', constat: { genre: 'collection-de-library-illisible', cibleId: 'VariableID:90/12', bloquant: true, variables: [origine('4', 'fond/page', 'Theme'), origine('5', 'espace/bloc', 'Layout')] } },
];

/** Les cartes de l'Exporter, avec les mots de la carte du socle. */
export function cartesDeLExporter(): CarteDePage[] {
  const consigne = verdictDePrevol({
    code: 'a-publier', genre: 'component', chemin: 'components/Pastille/Pastille.contract.json', nom: 'acme/design-system', avertissements: 0,
    tokens: 'absents', fichierDesTokens: 'tokens.json', demande: 'demande de fusion',
  });
  const attente = verdictDePrevol({
    code: 'a-publier', genre: 'component', chemin: 'components/Pastille/Pastille.contract.json', nom: 'acme/design-system', avertissements: 0,
    tokens: 'en-attente', fichierDesTokens: 'tokens.json', demande: 'demande de fusion',
  });
  const cartes: CarteDePage[] = [
    { cle: 'point', titre: 'Point du moteur, à vérifier', origine: ORIGINE, carte: carteDePoint({ ...POINT, nodeIds: ['1:2'] }, 'point', 'tokens.json') },
    { cle: 'point-danger', titre: 'Point du moteur, bloquant', origine: ORIGINE, carte: carteDePoint({ ...POINT, severite: 'danger', nodeIds: ['1:2', '1:3'] }, 'point-danger', 'tokens.json') },
    ...COLLECTIONS.map(({ titre, constat }): CarteDePage => ({
      cle: `collection-${constat.genre}`, titre, origine: ORIGINE, carte: carteDeConstatDeCollection(constat, constat.genre),
    })),
  ];
  for (const [cle, titre, verdict] of [['tokens-absents', 'Consigne du dépôt, tokens absents', consigne], ['tokens-en-attente', 'Consigne du dépôt, tokens en attente de fusion', attente]] as const) {
    if (verdict.refus === undefined) throw new Error(`verdictDePrevol ne rend plus de consigne pour « ${cle} » (docs/inventaire/constats/exporter.ts)`);
    cartes.push({ cle, titre, origine: 'verdict de prevol.ts sur un dépôt sans les tokens', carte: carteDeRefus(verdict.etat === 'warning' ? 'warning' : 'error', verdict.texte, verdict.refus, cle) });
  }
  return cartes;
}
