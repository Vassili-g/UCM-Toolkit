/**
 * [P43, 5.1] Chaque constat de Palettes devient la carte commune du kit : sa tête, sa ligne Où en objets, son encart de mesure, dans
 * les deux langues. Une sorte du tableau de couverture par test.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { aplatirLesMorceaux, erreursDeCarte, objetsRepetes, type CarteDeConstat } from '@ucm-kit/core/referentiel';
import { GARANTIES, recetteParDefaut, type Alerte, type Promesse } from 'ucm-couleur';

import * as anglais from '../src/i18n/en';
import * as francais from '../src/i18n/fr';
import type { GroupeDePromesses } from '../src/presentation';
import { carteDeConstat } from '../src/ui/constats';
import { colorierLaCarte, rampeDeLaRecette } from '../src/ui/couleursDesConstats';
import { carteDuConstatDeComparaison } from '../src/ui/harmonisation/carteDeConstatDeComparaison';
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

const RECETTE = {
  ...recetteParDefaut(),
  palettes: [{ id: 'p-0000000a', nom: 'Bleu', reference: '#1E6FD9', derive: { lien: false, soft: { clair: 0, sombre: 0, origine: 'tailwind' as const }, vivid: { clair: 0, sombre: 0, origine: 'libre' as const } } }],
};
const CONTEXTE = { recette: RECETTE, nomDe: (id: string) => (id === 'p-0000000a' ? 'Bleu' : 'Violet') };

const promesse = (profil: 'soft' | 'vivid', contraste: number): Promesse => ({
  garantie: GARANTIES[2], mode: 'dark', profil,
  premier: { nature: 'cran', cran: 800, couleur: [255, 255, 255] },
  second: { nature: 'cran', cran: 200, couleur: [16, 32, 48] },
  seuil: 4.5, contraste, verdict: contraste >= 4.5 ? 'tenue' : 'manquee',
});
const GROUPE: GroupeDePromesses = {
  garantie: GARANTIES[2], mode: 'dark', fond: { variable: 'surface/hover' }, seuil: 4.5,
  resultats: [promesse('soft', 4.62), promesse('vivid', 4.31)], manquees: 1,
};

const sortes = (carte: CarteDeConstat): string[] => carte.ou.map((mention) => mention.sorte);
const texte = (carte: CarteDeConstat, rang: number): string => carte.ou[rang]!.segments.map((s) => s.texte).join(' ');

for (const [langue, i18n] of [['fr', francais], ['en', anglais]] as const) {
  test(`[${langue}] le contraste d’un groupe : palette, thème et variables en objets, une ligne de mesure par intensité`, () => {
    const carte = carteDeConstat(i18n.constatDeGroupe(GROUPE, 'Bleu'), 'promesse');
    assert.deepEqual(erreursDeCarte(carte), []);
    assert.equal(carte.tete.gravite, 'corriger');
    assert.deepEqual(sortes(carte), ['palette', 'mode', 'variable', 'variable']);
    assert.equal(texte(carte, 0), 'Bleu');
    assert.equal(texte(carte, 2), 'surface/foreground');
    assert.equal(texte(carte, 3), 'surface/hover');
    assert.ok(aplatirLesMorceaux(carte.quoi ?? []).length > 0);
    assert.equal(carte.encart?.forme, 'mesure');
    if (carte.encart?.forme !== 'mesure') return;
    assert.deepEqual(carte.encart.lignes.map((l) => [l.gauche.segments.map((s) => s.texte).join(' '), l.tenu, l.fond, l.encre]), [
      ['Bleu Soft', true, '#102030', '#ffffff'],
      ['Bleu Vivid', false, '#102030', '#ffffff'],
    ]);
    assert.ok(carte.encart.seuil.startsWith('4'));
    assert.ok(Object.values(carte.encart.titres).every((titre) => titre.length > 0));
  });

  test(`[${langue}] la garantie d’une courbe : thème, variable et intensité en objets`, () => {
    const manque = { mode: 'light', cran: 700, profil: 'vivid', teinte: 10, contraste: 2.9, seuil: 3, contre: 'cranLeger' } as const;
    const carte = carteDeConstat(i18n.constatDeGarantie(manque, 'noir'), 'alerte');
    assert.deepEqual(erreursDeCarte(carte), []);
    assert.deepEqual(sortes(carte), ['mode', 'variable', 'mode']);
    assert.equal(texte(carte, 2), 'Vivid');
  });

  test(`[${langue}] une alerte de proximité cite les deux palettes`, () => {
    const alerte: Alerte = { code: 'palettes-proches', palettes: ['p-0000000a', 'p-0000000b'], proximite: { score: 0.6, rapportDeChroma: 1, mode: 'light', seuil: 0.05, tropProche: true, presqueIdentiques: false }, seuil: 0.05 };
    const carte = carteDeConstat(i18n.constatDAlerte(alerte, CONTEXTE), 'alerte');
    assert.deepEqual(erreursDeCarte(carte), []);
    assert.deepEqual(sortes(carte), ['palette', 'palette']);
    assert.deepEqual([texte(carte, 0), texte(carte, 1)], ['Bleu', 'Violet']);
    assert.ok(aplatirLesMorceaux(carte.quoi ?? []).length > 0);
  });

  test(`[${langue}] une alerte de référence cite la palette et la couleur`, () => {
    const alerte: Alerte = { code: 'reference-plus-vive', palette: 'p-0000000a', part: 0.983, partVivid: 0.95 };
    const carte = carteDeConstat(i18n.constatDAlerte(alerte, CONTEXTE), 'alerte');
    assert.deepEqual(erreursDeCarte(carte), []);
    assert.deepEqual(sortes(carte), ['palette', 'en-dur']);
    assert.equal(texte(carte, 1), '#1E6FD9');
  });

  test(`[${langue}] un fond hors de la courbe cite la variable de la page, le thème et le fond`, () => {
    const alerte: Alerte = { code: 'fond-hors-courbe', mode: 'light', clarte: 0.949, cran: 0.975 };
    const carte = carteDeConstat(i18n.constatDAlerte(alerte, CONTEXTE), 'alerte');
    assert.deepEqual(erreursDeCarte(carte), []);
    assert.deepEqual(sortes(carte), ['variable', 'mode', 'en-dur']);
    assert.equal(texte(carte, 0), 'elevation/page');
    assert.equal(texte(carte, 2), '#F7F7F7');
  });

  test(`[${langue}] une issue d’écriture cite la palette, et son titre ouvre la phrase`, () => {
    const carte = carteDeConstat(i18n.nomDejaPris('OceanBlue', 'Color/OceanBlue/Soft/Light/50', 'Ocean-Blue'), 'alerte');
    assert.deepEqual(erreursDeCarte(carte), []);
    assert.deepEqual(sortes(carte), ['palette']);
    assert.equal(texte(carte, 0), 'OceanBlue');
    assert.ok('emphase' in carte.quoi![0]!, 'le titre est en gras, en tête de la phrase');
  });

  test(`[${langue}] un refus de destination cite la collection`, () => {
    const carte = carteDeConstat(i18n.refusDeLaDestination('couche', 'Theme'), 'alerte');
    assert.deepEqual(erreursDeCarte(carte), []);
    assert.deepEqual(sortes(carte), ['collection']);
    assert.equal(texte(carte, 0), 'Theme');
  });

  test(`[${langue}] un constat sans objet garde son titre en tête de la phrase, sans ligne Où`, () => {
    const carte = carteDeConstat(i18n.suiviFutur(), 'bloquant');
    assert.deepEqual(carte.ou, []);
    assert.equal(carte.tete.gravite, 'bloquant');
    assert.ok('emphase' in carte.quoi![0]!);
  });

  test(`[${langue}] un détail technique et des calques passent à l’encart liste, les cibles aux actions`, () => {
    const interrompue = carteDeConstat(i18n.gesteInterrompu('Boom'), 'alerte', { titreDuDetail: 'Détail', actions: [{ id: 'fonds', libelle: 'Ouvrir', principale: true }] });
    assert.equal(interrompue.encart?.forme, 'liste');
    assert.deepEqual(interrompue.actions, [{ id: 'fonds', libelle: 'Ouvrir', principale: true }]);
    const calques = carteDeConstat(i18n.constatDesCalquesEtrangers('Bleu', [{ nom: 'Note', type: 'TEXT' }]), 'alerte');
    assert.equal(calques.encart?.forme, 'liste');
    assert.deepEqual(erreursDeCarte(calques), []);
  });
}

test('la comparaison : pas de ligne Où, chaque palette citée une fois dans la phrase, la tête suit le ton', () => {
  const nomDe = (id: string) => id;
  const separee = carteDuConstatDeComparaison({ ton: 'succes', genre: 'separee', palettes: ['Bleu', 'Azur'] }, ['', 'Bleu et Azur', ' se distinguent maintenant.'], nomDe);
  assert.equal(separee.tete.gravite, 'tenu');
  assert.deepEqual(separee.ou, []);
  assert.deepEqual(separee.quoi?.flatMap((m) => ('mention' in m ? [m.mention.segments[0]!.texte] : [])), ['Bleu', 'Azur']);
  const paire = carteDuConstatDeComparaison({ ton: 'avertissement', genre: 'paire', palettes: ['Bleu', 'Azur'], sansSortie: false }, ['', 'Bleu et Azur', ' : rampes trop proches.'], nomDe);
  assert.equal(paire.tete.gravite, 'corriger');
  const distinctes = carteDuConstatDeComparaison({ ton: 'succes', genre: 'distinctes' }, ['Ces palettes se distinguent.'], nomDe);
  assert.equal(distinctes.tete.gravite, 'tenu');
  const luminosite = carteDuConstatDeComparaison({ ton: 'info', genre: 'luminosite', intensite: 'vivid', palette: 'Bleu', sens: 'claire' }, ['En Vivid, ', 'Bleu', ' est plus claire que les autres.'], nomDe);
  assert.equal(luminosite.tete.gravite, 'info');
  for (const carte of [separee, paire, distinctes, luminosite]) {
    assert.deepEqual(erreursDeCarte(carte), []);
    assert.deepEqual(objetsRepetes(carte), [], carte.id);
  }
});

test('aucune carte de Palettes ne cite un objet deux fois, en français et en anglais', () => {
  for (const i18n of [francais, anglais]) {
    const alerte: Alerte = { code: 'palettes-proches', palettes: ['p-0000000a', 'p-0000000b'], proximite: { score: 0.6, rapportDeChroma: 1, mode: 'light', seuil: 0.05, tropProche: true, presqueIdentiques: false }, seuil: 0.05 };
    const cartes = [
      carteDeConstat(i18n.constatDeGroupe(GROUPE, 'Bleu'), 'promesse'),
      carteDeConstat(i18n.constatDAlerte(alerte, CONTEXTE), 'alerte'),
      carteDeConstat(i18n.constatDAlerte({ code: 'reference-plus-vive', palette: 'p-0000000a', part: 0.983, partVivid: 0.95 }, CONTEXTE), 'alerte'),
      carteDeConstat(i18n.constatDAlerte({ code: 'fond-hors-courbe', mode: 'light', clarte: 0.949, cran: 0.975 }, CONTEXTE), 'alerte'),
      carteDeConstat(i18n.nomDejaPris('OceanBlue', 'Color/OceanBlue/Soft/Light/50', 'Ocean-Blue'), 'alerte'),
      carteDeConstat(i18n.modeDisparu('Bleu', 'Dark'), 'alerte'),
      carteDeConstat(i18n.refusDeLaDestination('couche', 'Theme'), 'alerte'),
    ];
    for (const carte of cartes) assert.deepEqual(objetsRepetes(carte), [], carte.id);
  }
});

test('les mentions de palette d’un constat portent leurs couleurs quand la recette connaît la palette', () => {
  const rampe = rampeDeLaRecette(RECETTE, (palette) => palette.nom ?? '');
  const carte = colorierLaCarte(carteDeConstat(francais.constatDeGroupe(GROUPE, 'Bleu'), 'promesse'), rampe);
  assert.ok(carte.ou[0]!.couleurs, 'la ligne Où');
  if (carte.encart?.forme !== 'mesure') throw new Error('encart attendu');
  assert.ok(carte.encart.lignes.every((ligne) => ligne.gauche.couleurs !== undefined), 'l’encart de mesure');
  const proche = colorierLaCarte(carteDuConstatDeComparaison({ ton: 'info', genre: 'luminosite', intensite: 'vivid', palette: 'Bleu', sens: 'claire' }, ['', 'Bleu', ''], (id) => id), rampe);
  assert.ok(proche.quoi!.some((m) => 'mention' in m && m.mention.couleurs !== undefined), 'la phrase de la comparaison');
  const inconnue = colorierLaCarte(carteDeConstat(francais.constatDeGroupe(GROUPE, 'Inconnue'), 'promesse'), rampe);
  assert.equal(inconnue.ou[0]!.couleurs, undefined, 'une palette hors recette reste neutre');
});

test('la tête d’une carte de Palettes s’écrit dans la langue du plugin', () => {
  poserLeDom();
  for (const [i18n, mot] of [[anglais, 'To fix'], [francais, 'À corriger']] as const) {
    const racine = comme(creerCarteDeConstat(carteDeConstat(i18n.constatDeGroupe(GROUPE, 'Bleu'), 'promesse'), {}, i18n.TEXTES_DE_LA_CARTE));
    assert.equal(racine.querySelector('.carte-constat-tete')!.children[0]!.textContent, mot);
  }
});
