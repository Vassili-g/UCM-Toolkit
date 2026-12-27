/** Plusieurs corrections cochées sur un même style de texte s'écrivent toutes, quel que soit leur ordre : la police que la première change ne bloque pas la suivante. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLesJeuxDeStyles, type StyleDeTexteLu } from '@ucm-kit/core/controles';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { atelierDEcriture } from './figmaDeTest';

function monde() {
  const styles: StyleDeTexteLu[] = ['Petit', 'Moyen', 'Grand'].map((dossier, rang) => ({
    sorte: 'texte', id: `S:${dossier}`, nom: `${dossier}/Titre/Fort`,
    famille: rang === 0 ? 'Inter' : 'Roboto', graisse: 'Regular',
    taille: rang === 0 ? 14 : 16, liees: [], liaisons: [],
  }));
  const corrections = controlerLesJeuxDeStyles(styles, { champs: ['famille', 'taille'], espaces: false, exceptions: [] })
    .flatMap(c => (c.correction ? [c.correction] : []));
  const a = atelierDEcriture({ declaration: texteDeLArchitectureDuFichier(false), locales: [], collections: [] });
  const polices = new Set<string>();
  const etat = { fontName: { family: 'Inter', style: 'Regular' }, fontSize: 14 };
  // Un style qui, comme Figma, refuse une écriture quand la police courante n'est pas chargée.
  const style = {
    id: 'S:Petit', name: 'Petit/Titre/Fort', boundVariables: {},
    get fontName() { return etat.fontName; },
    set fontName(v: { family: string; style: string }) {
      if (!polices.has(JSON.stringify(v))) throw new Error('Police non chargée');
      etat.fontName = v;
    },
    get fontSize() { return etat.fontSize; },
    set fontSize(v: number) {
      if (!polices.has(JSON.stringify(etat.fontName))) throw new Error('Police non chargée');
      etat.fontSize = v;
    },
    setBoundVariable() { /* aucune liaison ici */ },
  };
  const api = {
    ...a.api,
    getStyleByIdAsync: async () => style,
    loadFontAsync: async (p: { family: string; style: string }) => { polices.add(JSON.stringify({ family: p.family, style: p.style })); },
  } as unknown as ApiDeStructure;
  return { corrections, style, options: { api, stockage: creerPortDeRegles(a.api as unknown as PluginAPI) } };
}

test('le kit produit deux corrections C63 pour S:Petit, famille puis taille', () => {
  const { corrections } = monde();
  assert.deepEqual(corrections.map(c => [c.cible.style, c.cible.champ, c.apres.valeurDeStyle]), [
    ['S:Petit', 'fontFamily', 'Roboto'],
    ['S:Petit', 'fontSize', 16],
  ]);
});

test('Appliquer les deux corrections cochées écrit Roboto Regular 16', async () => {
  const m = monde();
  const bilan = await ecrireLaStructure(m.corrections, m.options);
  assert.deepEqual(bilan.sautees, [], 'aucune correction validée ne doit sauter');
  assert.equal(bilan.ecrites.length, 2);
  assert.deepEqual(m.style.fontName, { family: 'Roboto', style: 'Regular' });
  assert.equal(m.style.fontSize, 16);
});

test('témoin : dans l\'ordre taille puis famille, les deux corrections s\'écrivent', async () => {
  const m = monde();
  const bilan = await ecrireLaStructure([...m.corrections].reverse(), m.options);
  assert.deepEqual(bilan.sautees, []);
  assert.deepEqual(m.style.fontName, { family: 'Roboto', style: 'Regular' });
  assert.equal(m.style.fontSize, 16);
});

test('la famille puis la graisse du même style chargent la police finale et s\'écrivent', async () => {
  const m = monde();
  const [famille] = m.corrections;
  const graisse = { ...famille, id: 'graisse', cible: { ...famille.cible, champ: 'fontStyle' }, apres: { nom: '', valeurDeStyle: 'Bold' }, aRelire: { ...famille.aRelire, valeurDeStyle: 'Regular' } };
  const bilan = await ecrireLaStructure([famille, graisse], m.options);
  assert.deepEqual(bilan.sautees, []);
  assert.deepEqual(m.style.fontName, { family: 'Roboto', style: 'Bold' });
});

test('une police changée par le designer pendant la planification saute encore', async () => {
  const m = monde();
  const charger = m.options.api.loadFontAsync.bind(m.options.api);
  let change = false;
  m.options.api.loadFontAsync = async (police) => {
    await charger(police);
    if (change || police.family !== 'Roboto') return;
    change = true;
    await charger({ family: 'Arial', style: 'Regular' });
    m.style.fontName = { family: 'Arial', style: 'Regular' };
  };
  const bilan = await ecrireLaStructure(m.corrections, m.options);
  assert.deepEqual(bilan.sautees.map(({ motif }) => motif), ['fait-faux', 'fait-faux']);
  assert.equal(m.style.fontSize, 14);
});
