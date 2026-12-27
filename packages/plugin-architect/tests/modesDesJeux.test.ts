/** R6 sur un double de Figma, de la question des styles par écran à l'annulation d'une liaison. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesStyles, type CatalogueDeReference, type StyleDeTexteLu } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { ecrireLaStructure, annulerLeDernierLotDeStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { carteDeDefaut } from '../src/ui/structure/alias';
import { lireLesStylesLies } from '../src/ui/structure/stylesLies';
import { lireLesStylesParEcran } from '../src/ui/structure/stylesParEcran';
import { carteDeStyleLie } from '../src/ui/structure/carte';
import { monterLesCorrections } from '../src/ui/structure/corrections';
import { lireLesCorrections } from '../src/ui/structure/lecture';
import { controlerHorsUcm } from '../src/nomenclature/controlesHorsUcm';
import { atelierDEcriture } from './figmaDeTest';
import { bancDeLaConfiguration, envoyes } from './outils/configurationDeTest';

const modes = ['petit', 'moyen', 'grand'];
const dossiers = ['A', 'B', 'C'];
const styles: StyleDeTexteLu[] = dossiers.map((dossier, i) => ({ sorte: 'texte', id: dossier, nom: `${dossier}/Titre/Grand`, taille: 14 + i * 2, liees: [] }));
const catalogue: CatalogueDeReference = { version: 1, architecture: 'libre', library: null,
  collections: [{ cle: 'c', nom: 'Mise en page', role: null, etat: 'lue', modes: modes.map(id => ({ id, nom: id })) }],
  variables: [{ cle: 'v', nom: 'mesure', collection: 'c', type: 'FLOAT', etat: 'presente', scopes: ['FONT_SIZE'], valeurs: Object.fromEntries(modes.map((mode, i) => [mode, { valeur: 14 + i * 2 }])) }],
};
const choixDesJeux = { champs: [], espaces: false, exceptions: [], modesDesDossiers: dossiers.map((dossier, i) => ({ dossier, collection: 'c', mode: modes[i] })) };
const constats = () => controlerLesStyles({ styles, catalogue, architecture: 'libre', choixDesJeux });

test('R6 rend une seule question pour les trois styles, sans case', () => {
  const [carte] = lireLesStylesParEcran(constats());
  assert.equal(carte.constats.length, 3);
  const rendue = carteDeDefaut(carte.defauts[0], { cochees: new Set(), choisies: new Map(), inactif: false });
  assert.deepEqual(erreursDeCarte(rendue), []);
  assert.equal(rendue.tete.gabarit, 'question');
  assert.deepEqual(lireLesStylesLies(constats()), []);
  const element = () => document.createElement('div');
  const hotes = { manquantes: element(), crans: element(), modes: element(), scopes: element(), textes: element(), ombres: element() };
  const rendu = monterLesCorrections({ element: element(), hotes, auChangement() {} });
  rendu.poser(lireLesCorrections(constats().flatMap(c => c.correction ? [c.correction] : []), { nom: () => null, cle: () => null }, constats()));
  assert.deepEqual(rendu.idsCoches(), []);
  rendu.toutCocher();
  assert.deepEqual(rendu.idsCoches(), [], '« Tout cocher » ne répond pas à une question');
});

test('R6 lie une taille après chargement de police et Historique remet sa valeur en dur', async () => {
  const a = atelierDEcriture({ declaration: texteDeLArchitectureDuFichier(false),
    locales: [{ id: 'V', key: 'v', name: 'mesure', type: 'FLOAT', collection: 'c', scopes: ['FONT_SIZE'], valuesByMode: {} }],
    collections: [{ id: 'c', name: 'Mise en page', modes }],
  });
  let police = false;
  const style = { id: 'A', name: styles[0].nom, fontSize: 14, fontName: { family: 'Inter', style: 'Regular' }, boundVariables: {} as Record<string, { type: string; id: string }>,
    setBoundVariable(champ: string, variable: { id: string } | null) {
      assert.equal(police, true);
      if (variable) this.boundVariables[champ] = { type: 'VARIABLE_ALIAS', id: variable.id };
      else delete this.boundVariables[champ];
    },
  };
  const api = { ...a.api, getStyleByIdAsync: async () => style, loadFontAsync: async () => { police = true; } } as unknown as ApiDeStructure;
  const stockage = creerPortDeRegles(a.api as unknown as PluginAPI);
  const correction = constats()[0].correction!;
  await ecrireLaStructure([correction], { api, stockage });
  assert.equal(style.boundVariables.fontSize?.id, 'V');
  await annulerLeDernierLotDeStructure({ api, stockage });
  assert.deepEqual(style.boundVariables, {});
  assert.equal(style.fontSize, 14);
  style.fontSize = 15;
  const bilan = await ecrireLaStructure([correction], { api, stockage });
  assert.ok(JSON.stringify(bilan).includes('fait-faux'));
});

/** La ligne des modes de la section « Styles par écran ». */
const ligneDesTailles = (b: Awaited<ReturnType<typeof bancDeLaConfiguration>>) => b.panneau().querySelectorAll('.config-modes')[0];

test('R6 Configuration pré-coche les noms égaux sans rien ranger, puis range ce que le designer confirme', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ jeux: [{ nom: 'Titre', dossiers: ['petit', 'B'], nombre: 2, gardees: 0 }], choixDesJeux: { champs: [], espaces: false, exceptions: [] }, collectionsDesModes: catalogue.collections.map(({ cle, nom, modes }) => ({ cle, nom, modes })) });
  assert.equal(ligneDesTailles(b).querySelector('input')!.checked, true);
  assert.equal(envoyes.some(e => JSON.stringify(e).includes('ranger-modes-des-jeux')), false);
  ligneDesTailles(b).querySelector('input')!.clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-modes-des-jeux', modesDesDossiers: [] });
  ligneDesTailles(b).querySelector('input')!.clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-modes-des-jeux', modesDesDossiers: [{ dossier: 'petit', collection: 'c', mode: 'petit' }] });
});

test('R6 passe par le calcul du Worker, sans second calcul des styles dans le sandbox', () => {
  const { constats: rendus } = controlerHorsUcm({ catalogue, regles: [], paires: [], jeux: choixDesJeux, styles });
  assert.equal(rendus.filter(c => c.faits.genre === 'style-du-mode' && c.correction).length, 3);
  assert.equal(rendus.filter(c => c.code === 'C95').length, 0);
});

test('R6 garde les champs sans candidat et liste les variables ambiguës dans la carte de question', () => {
  const double = { ...catalogue, variables: [...catalogue.variables, { ...catalogue.variables[0], cle: 'w', nom: 'autre' }] };
  const constats = controlerLesStyles({ styles: styles.map(s => ({ ...s, interligne: { unite: 'PIXELS', valeur: 23 } })), catalogue: double, architecture: 'libre', choixDesJeux });
  assert.equal(constats.filter(c => c.question).length, 3);
  assert.equal(constats.filter(c => c.correction).length, 0);
  const cartes = lireLesStylesLies(constats);
  assert.equal(cartes.length, 1);
  assert.equal(cartes[0].champs.length, 2);
  assert.ok(cartes[0].champs[0].saisieApres?.includes('autre'));
  assert.ok(cartes[0].champs[1].saisieApres?.includes('Aucune variable'));
  const carte = carteDeStyleLie(cartes[0], { cochees: new Set(), inactif: false });
  assert.equal(carte.tete.gabarit, 'question');
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(aplatirLesMorceaux(carte.titre ?? []), 'Plusieurs variables ont la même valeur que le style Titre/Grand');
  assert.deepEqual(cartes[0].lignes, [], 'aucune case : le choix se fait dans Figma');
  assert.deepEqual(lireLesStylesParEcran(constats), [], 'rien à lier sans choisir');
});

test('R6 Configuration associe un dossier à un mode sans égard à la casse, et choisit la collection qui nomme le plus de dossiers', async () => {
  const b = await bancDeLaConfiguration(); b.configurer(); b.onglet('Library').clic();
  b.recevoir({ jeux: [{ nom: 'Titre', dossiers: ['PETIT', 'Moyen'], nombre: 2, gardees: 0 }], choixDesJeux: { champs: [], espaces: false, exceptions: [] },
    collectionsDesModes: [{ cle: 't', nom: 'Teintes', modes: [{ id: 'est', nom: 'est' }, { id: 'ouest', nom: 'ouest' }] }, ...catalogue.collections.map(({ cle, nom, modes }) => ({ cle, nom, modes }))] });
  ligneDesTailles(b).querySelector('input')!.clic();
  ligneDesTailles(b).querySelector('input')!.clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-modes-des-jeux', modesDesDossiers: [{ dossier: 'PETIT', collection: 'c', mode: 'petit' }, { dossier: 'Moyen', collection: 'c', mode: 'moyen' }] });
});
