/**
 * P22, retour du 18/12 : « Ajouter les règles manquantes » posait, dans le bloc de l'hôte, des règles pour les props
 * qu'une instance exposée lui apporte (`celluleSize`, `selected`, `color`…). La création de l'Exporter les rend au composant
 * publié le plus proche ; Architect lit la même surface par la même fonction du socle.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { extractContractPropertyModel } from 'ucm-plugin-socle/src/composant/contract/parsers';
import { analyserLeComposant } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { oublierLIndexDuDocument } from 'ucm-plugin-socle/src/composant/contract/composedComponents';
import { modeleDeRegles, restreindreAuParent, type ContratLu } from 'ucm-plugin-socle/src/composant/template/modele';

import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { constatsDeRegles, lireLesRegles, modelesDeLAnalyse, proprietesDuModele, retenirLesModeles, type ReleveDesRegles } from '../src/regles';

type Mondes = { releve: ReleveDesRegles; exposees: string[]; publiees: string[]; exportee: ReleveDesRegles['modele'] };

/** Analyse le dessin par le moteur entier, lit les règles de l'hôte, et rend aussi le modèle que l'Exporter en tire. */
async function lire(doc: DocumentGenere): Promise<Mondes> {
  const precedent = (globalThis as { figma?: unknown }).figma;
  const double = doubleDuDocument(doc).figma;
  (globalThis as { figma?: unknown }).figma = double;
  oublierLIndexDuDocument();
  try {
    const analyse = await analyserLeComposant(async () => {}, {});
    assert.equal(analyse.etat, 'complete');
    if (analyse.etat !== 'complete' || !analyse.interne) throw new Error('analyse incomplète');
    const composant = (double as unknown as { currentPage: { selection: Array<ComponentSetNode> } }).currentPage.selection[0];
    const releve = await lireLesRegles(composant, analyse.interne);
    const exposees = Object.entries(analyse.interne.props).filter(([, prop]) => prop.source !== undefined).map(([cle]) => cle);
    // Ce que l'Exporter écrit : `surface = déclarées ∪ imbriques.auParent`, sur le contrat publié (code.ts, `creerRegles`).
    const declarees = Object.keys(extractContractPropertyModel(composant.componentPropertyDefinitions, []).props);
    const contrat = JSON.parse(analyse.export.content) as ContratLu;
    const surface = new Set([...declarees, ...analyse.export.imbriques.auParent]);
    return { releve, exposees, publiees: Object.keys(analyse.interne.props), exportee: modeleDeRegles(composant.name, restreindreAuParent(contrat, surface)) };
  } finally {
    (globalThis as { figma?: unknown }).figma = precedent;
    oublierLIndexDuDocument();
  }
}

/** Le même dessin, dont la pièce `.Cellule` devient un composant publié : son nom ne porte plus de point. */
function avecUnComposantPublie(dessin: DessinLaboratoire, nom: string): DocumentGenere {
  const doc = dessinerLaboratoire(dessin);
  for (const noeud of doc.noeuds) {
    if (noeud.name === '.Cellule') noeud.name = nom;
    if (noeud.type === 'INSTANCE' && noeud.props.isExposedInstance === true) noeud.name = nom;
  }
  return doc;
}

const CAS: Array<[string, () => DocumentGenere]> = [
  ['pièce interne exposée, axe Size', () => dessinerLaboratoire('collision-axe')],
  ['pièce interne exposée deux fois', () => dessinerLaboratoire('deux-expositions')],
  ['composant publié exposé', () => avecUnComposantPublie('collision-axe', 'Button-a-exposer')],
];

const reclamees = (releve: ReleveDesRegles) => constatsDeRegles(releve).filter((c) => c.faits.ecart === 'sans-regle').map((c) => String(c.faits.propriete));

for (const [nom, dessiner] of CAS) {
  test(`${nom} : ni le modèle, ni les propriétés, ni C45 ne portent une prop exposée`, async () => {
    const { releve, exposees, publiees } = await lire(dessiner());
    assert.ok(exposees.length > 0, 'le dessin expose au moins une prop');
    for (const cle of exposees) {
      assert.ok(publiees.includes(cle), `${cle} reste publiée`);
      assert.ok(!releve.proprietes.includes(cle), `${cle} ne reçoit pas de règle`);
      assert.ok(!reclamees(releve).includes(cle), `C45 ne réclame pas ${cle}`);
      assert.ok((releve.publiees ?? []).includes(cle), `${cle} reste dans les propriétés publiées`);
    }
  });

  test(`${nom} : « Ajouter les règles manquantes » n’écrit la règle d’aucune prop exposée`, async () => {
    const { releve, exposees } = await lire(dessiner());
    const sansRegle = { ...releve, instancePresente: true, presentes: [] as string[] };
    const constats = constatsDeRegles(sansRegle);
    retenirLesModeles(sansRegle);
    const ecrites = [...modelesDeLAnalyse().values()].flatMap((modele) => modele.sections.flatMap((section) => section.elements))
      .flatMap((element) => (element.genre === 'regle' && element.cible ? [element.cible.split('.')[0]] : []));
    for (const cle of exposees) {
      assert.ok(!ecrites.includes(cle), `la correction écrit une règle pour ${cle}`);
      assert.ok(!constats.some((c) => c.faits.propriete === cle), `un constat vise ${cle}`);
    }
  });

  test(`${nom} : une règle déjà écrite pour une prop exposée reste reconnue`, async () => {
    const { releve, exposees } = await lire(dessiner());
    const documentees = exposees;
    const constats = constatsDeRegles({ ...releve, instancePresente: true, documentees, presentes: exposees.map((cle) => `${cle}.small`) });
    assert.ok(!constats.some((c) => c.faits.ecart === 'sans-propriete'), JSON.stringify(constats.map((c) => c.faits)));
  });

  test(`${nom} : Architect et l’Exporter tirent le même modèle de la même analyse`, async () => {
    const { releve, exportee } = await lire(dessiner());
    assert.deepEqual(releve.modele, exportee);
    assert.deepEqual(releve.proprietes, proprietesDuModele(exportee));
  });
}
