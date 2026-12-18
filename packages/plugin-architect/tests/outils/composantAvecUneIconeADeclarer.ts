/**
 * P46, lots 5.15-F2 et F2b : le composant à icône que les tests de la couleur des pièces en structure libre partagent, et l'écriture de la
 * correction de C92 dans le double de Figma. `simple` : l'icône est posée comme simple instance (ni règle de Signe, ni règle d'hôte).
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les doubles de Figma dépassent les types du plugin */
import { calqueDe, poserUnCalque, viderUnCalque } from '../../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire } from '../../../plugin-socle/tests/generateur/dessinsLaboratoires';
import type { DocumentGenere } from '../../../plugin-socle/tests/generateur/types';
import { ecrireLesLiaisons, type ApiDeLiaisons } from '../../src/ecriture/liaisons';
import { atelierDEcriture } from '../figmaDeTest';

const TEXTES = { v: { r: 0.1, g: 0.3, b: 0.6 }, 'v-bis': { r: 0.3, g: 0.3, b: 0.6 } } as const;

/** Le composant `nom`, hôte d'une icône icone-gauche, avec un texte par variante et un token de texte par valeur de Configuration. */
export function composantAvecUneIcone(nom: string, simple = false): DocumentGenere {
  const doc = dessinerLaboratoire('icone-hote');
  calqueDe(doc, 'jeu').name = nom;
  if (simple) {
    for (const id of ['regle-icone-Lanternon-icone-gauche', 'rules-10002']) {
      const bloc = calqueDe(doc, id);
      viderUnCalque(doc, id);
      doc.noeuds.splice(doc.noeuds.indexOf(bloc), 1);
      const pere = calqueDe(doc, bloc.parent!);
      pere.children = pere.children.filter((enfant) => enfant !== id);
    }
  }
  const modele = doc.noeuds.find((n) => n.type === 'TEXT')!.props;
  for (const id of ['v', 'v-bis'] as const) {
    poserUnCalque(doc, id, {
      id: `texte-${id}`, type: 'TEXT', name: 'Libellé',
      props: { ...JSON.parse(JSON.stringify(modele)), characters: 'Ok', fills: [{ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: TEXTES[id] }] },
    });
  }
  const ref = doc.variables.find((v) => v.id === 'labo-depart')!;
  for (const [valeur, couleur] of [['A', TEXTES.v], ['B', TEXTES['v-bis']]] as const) {
    doc.variables.push({ ...ref, id: `texte-${valeur}`, key: `cle-texte-${valeur}`, name: `${nom}/texte/${valeur}`, valuesByMode: { 'c:Valeur': { ...couleur, a: 1 } } });
    doc.collections.find((c) => c.id === ref.variableCollectionId)!.variableIds.push(`texte-${valeur}`);
  }
  return doc;
}

/** Les réponses « Couleur de {composant} » ou « Sa couleur » rangées pour le composant `nom` de clé `cle`. */
export const reponsesDeCouleur = (cle: string, nom: string, couleursDesPieces: Record<string, string>) => [{ cle, nom, unites: [], fonction: { couleursDesPieces } }];

/** Écrit la correction de C92 dans un double de Figma qui reprend l'icône de la première variante ; rend le bilan et le tracé relié. */
export async function appliquerLaCorrectionDIcone(doc: DocumentGenere, resultat: any, correction: any, nom: string): Promise<{ bilan: { ecrites: string[] }; trace: any }> {
  const apres = atelierDEcriture({ importables: [{ id: 'texte-A', key: 'cle-texte-A', name: `${nom}/texte/A` }], lisibles: [{ id: 'labo-depart', key: 'cle-labo-depart', name: 'Laboratoire/depart' }] });
  const jeu = apres.layer('jeu', 'COMPONENT_SET');
  const variant = apres.layer('v', 'COMPONENT', { name: calqueDe(doc, 'v').name, variantProperties: resultat.releve.variants[0].valeurs }, jeu);
  const instance = apres.layer('icone-v', 'INSTANCE', {}, variant);
  const trace = apres.layer(correction.cible.layer, 'VECTOR', { fills: [{ type: 'SOLID', color: { r: 0, g: 0.3, b: 0.6 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'labo-depart' } } }] }, instance);
  const bilan = await ecrireLesLiaisons([correction], apres.api as unknown as ApiDeLiaisons);
  return { bilan, trace };
}
