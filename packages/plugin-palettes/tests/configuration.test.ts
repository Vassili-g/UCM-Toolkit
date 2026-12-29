/** Ce que la configuration de la recette modifie (section 8.3, [ENT-05], [ENT-07], [ENT-10], V9.4, V9.5, V9.7). */
import assert from 'node:assert/strict';
import test from 'node:test';

import { PROFILS_PAR_DEFAUT, classerRecette, courbesParDefaut, garantieDesCourbes, grilleAuPrereglage, nuancesReglees, recetteParDefaut, validerRecette, type Mode, type NombreDeNuances, type Recette } from 'ucm-couleur';

import {
  CARTES_DES_REGLAGES,
  carteDuGroupe,
  estParDefaut,
  lireNombre,
  palettesModifiees,
  poserFond,
  poserTexteDesBoutons,
  poserValeur,
  retablir,
  valeurDe,
  type CarteDesReglages,
} from '../src/configuration';
import { ajouter, nouvellePalette, passerEnLibre } from '../src/edition';
import { empreinteDuModele } from '../src/planche/modele';
import { constatDeGarantie as constatEn } from '../src/i18n/en';
import { constatDeGarantie, palettesConcernees, resumeDesEcarts, resumeDesMinimums } from '../src/i18n/fr';
import { TRAME_DU_TRACE, geometrieDesCourbes } from '../src/ui/traceDesCourbes';
import { temoinDeRecette } from './temoinsDeRecette';

const DEFAUT = recetteParDefaut();

test('DER-08 : un nombre se saisit à virgule ou à point, et une saisie inachevée n’en est pas un', () => {
  assert.equal(lireNombre('0,56'), 0.56);
  assert.equal(lireNombre(' 0.56 '), 0.56);
  assert.equal(lireNombre('1'), 1);
  for (const saisie of ['0,', ',5', '0,5,6', 'a', '']) assert.equal(lireNombre(saisie), null, saisie);
});

test('chaque champ pose sa valeur à sa place, et la relit', () => {
  const champs = [
    { courbe: 'light' as const, rang: 7 },
    { part: 'soft' as const },
    ...(['texte', 'nonTexte', 'profilsConfondus', 'palettesProches'] as const).map((seuil) => ({ seuil })),
  ];
  for (const champ of champs) {
    const suivante = poserValeur(DEFAUT, champ, 0.123);
    assert.equal(valeurDe(suivante, champ), 0.123, JSON.stringify(champ));
    assert.notEqual(valeurDe(DEFAUT, champ), 0.123, 'la recette de départ reste intacte');
  }
  assert.deepEqual(poserValeur(DEFAUT, champs[0], 0.123).courbes.dark, DEFAUT.courbes.dark);
});

test('[ENT-07] une courbe touche toutes les palettes, une part épargne les parts propres, le seuil des profils confondus les profils ternes', () => {
  let recette: Recette = DEFAUT;
  recette = ajouter(recette, nouvellePalette(recette, 'p-0000000a', '#1E6FD9', 2)!);
  recette = ajouter(recette, { ...nouvellePalette(recette, 'p-0000000b', '#FACC15', 2)!, parts: { soft: 0.3, vivid: 0.8, origine: 'designer' } });
  // #6B7280 est sous la part commune de Soft : ses deux parts suivent les parts communes, et « Profils confondus » s'y tait.
  recette = ajouter(recette, nouvellePalette(recette, 'p-0000000c', '#6B7280', 2)!);
  assert.equal(recette.palettes[2].parts, undefined);
  const groupes = ['courbes', 'parts', 'fonds', 'contraste', 'profilsConfondus', 'palettesProches'] as const;
  // La grise #6B7280 n'entre pas dans la comparaison des palettes proches, réservée aux palettes colorées.
  assert.deepEqual(groupes.map((groupe) => palettesModifiees(recette, groupe)), [3, 2, 3, 3, 2, 2]);
  const seule = ajouter(DEFAUT, nouvellePalette(DEFAUT, 'p-0000000a', '#1E6FD9', 2)!);
  assert.equal(palettesModifiees(seule, 'palettesProches'), 0, 'une palette seule n’a aucune voisine');
  // Une palette à une intensité n'a qu'un profil : le seuil des profils confondus ne la touche pas (revue G0.1).
  const avecUne = ajouter(recette, nouvellePalette(recette, 'p-0000000d', '#16A34A', 1)!);
  assert.equal(palettesModifiees(avecUne, 'profilsConfondus'), 2);
  assert.deepEqual([palettesConcernees(0), palettesConcernees(1), palettesConcernees(3)], ['Aucune palette concernée', '1 palette concernée', '3 palettes concernées']);
});

test('[ENT-10] une courbe trop proche de la nuance la plus claire nomme sa variable, le cran, le mode, le profil, la teinte et le contraste', () => {
  const constat = constatDeGarantie({ mode: 'light', cran: 700, profil: 'soft', teinte: 147, contraste: 4.189, seuil: 4.5, contre: 'cranLeger' }, 'blanc');
  assert.equal(constat.ou, 'Thème Light, nuance 700 (page/foreground), intensité soft');
  assert.equal(constat.quoi, 'Le contraste avec la nuance la plus claire est de 4,18:1. Il faut au moins 4,5:1. Ce résultat concerne la teinte 147°.');
  assert.equal(constat.geste, 'Éloignez la luminosité de la nuance 700 de celle de la nuance la plus claire.');
  // En Light inversé, l'anneau de focus est la 700 et le texte coloré la 800.
  assert.equal(constatDeGarantie({ mode: 'light', cran: 700, profil: 'vivid', teinte: 10, contraste: 2.9, seuil: 3, contre: 'cranLeger' }, 'noir').ou, 'Thème Light, nuance 700 (ring), intensité vivid');
  assert.equal(constatDeGarantie({ mode: 'light', cran: 800, profil: 'vivid', teinte: 10, contraste: 4.1, seuil: 4.5, contre: 'cranLeger' }, 'noir').ou, 'Thème Light, nuance 800 (page/foreground), intensité vivid');
  for (const texte of ['blanc', 'noir'] as const) {
    const brut = JSON.stringify(constatDeGarantie({ mode: 'dark', cran: 700, profil: 'vivid', teinte: 60, contraste: 4.12, seuil: 4.5, contre: 'cranLeger' }, texte));
    assert.ok(!/nuance 50|border-control|text/.test(brut), 'aucun mot de l’ancienne table');
  }
});

test('Y1 : un minimum posé dans le champ, sous le niveau AA ou au-delà de 21, est refusé par la validation', () => {
  for (const [seuil, valeur] of [['texte', 4.4], ['texte', 21.5], ['nonTexte', 2.9]] as const) {
    const lue = validerRecette(poserValeur(recetteParDefaut(), { seuil }, valeur));
    assert.ok('refus' in lue, `${seuil} ${valeur}`);
    assert.deepEqual(lue.refus, [{ regle: 'seuils-positifs', chemin: `seuils.${seuil}`, valeur }]);
  }
  for (const [seuil, valeur] of [['texte', 4.5], ['texte', 21], ['nonTexte', 3]] as const) {
    assert.ok('recette' in validerRecette(poserValeur(recetteParDefaut(), { seuil }, valeur)), `${seuil} ${valeur}`);
  }
});

test('[ENT-10] la 700 qui ne porte pas le texte des boutons le dit, et le geste suit sa couleur', () => {
  const manque = { mode: 'dark' as const, cran: 700, profil: 'vivid' as const, teinte: 60, contraste: 4.129, seuil: 4.5, contre: 'texteDesBoutons' as const };
  const blanc = constatDeGarantie(manque, 'blanc');
  assert.equal(blanc.ou, 'Thème Dark, nuance 700 (solid/default), intensité vivid');
  assert.equal(blanc.quoi, 'Le texte blanc des boutons n’atteint pas le contraste minimum de 4,5:1 pour toutes les teintes. Le contraste descend à 4,12:1 pour une teinte de 60°.');
  assert.equal(blanc.geste, 'Baissez la luminosité de la 700 dans « Luminosité des nuances ».');
  const noir = constatDeGarantie(manque, 'noir');
  assert.equal(noir.quoi, 'Le texte noir des boutons n’atteint pas le contraste minimum de 4,5:1 pour toutes les teintes. Le contraste descend à 4,12:1 pour une teinte de 60°.');
  assert.equal(noir.geste, 'Montez la luminosité de la 700 dans « Luminosité des nuances ».');
  const enBlanc = constatEn(manque, 'blanc');
  assert.equal(enBlanc.quoi, 'The white button text does not reach the minimum contrast of 4.5:1 for every hue. Contrast drops to 4.12:1 at a hue of 60°.');
  assert.equal(enBlanc.geste, 'Lower the lightness of 700 in “Shade lightness”.');
  assert.equal(constatEn(manque, 'noir').geste, 'Raise the lightness of 700 in “Shade lightness”.');
  assert.equal(constatEn({ ...manque, cran: 600, contre: 'cranLeger' }, 'noir').ou, 'Dark theme, shade 600 (ring), intensity vivid');
});

test('[ENT-10] une courbe Dark qui tient la nuance la plus claire sans tenir la carte nomme la carte', () => {
  const manque = { mode: 'dark' as const, cran: 700, profil: 'soft' as const, teinte: 60, contraste: 4.129, seuil: 4.5, contre: 'carte' as const };
  const fr = constatDeGarantie(manque, 'noir');
  assert.equal(fr.ou, 'Thème Dark, nuance 700 (page/foreground), intensité soft');
  assert.equal(fr.quoi, 'Le contraste avec la carte est de 4,12:1. Il faut au moins 4,5:1. Ce résultat concerne la teinte 60°.');
  assert.equal(fr.geste, 'Éloignez la luminosité de la nuance 700 de celle de la carte.');
  const en = constatEn(manque, 'noir');
  assert.equal(en.quoi, 'Contrast against the card is 4.12:1. It must reach at least 4.5:1. This result is for hue 60°.');
  assert.equal(en.geste, 'Move shade 700 further from the card in lightness.');
  // Le texte coloré à 0,60 tient le cran le plus léger, mais plus la carte : le moteur ne rend que ce manque.
  const dark = [...DEFAUT.courbes.dark];
  dark[DEFAUT.crans.indexOf(700)] = 0.6;
  const recette: Recette = { ...DEFAUT, courbes: { ...DEFAUT.courbes, dark } };
  const manques = garantieDesCourbes(recette);
  assert.deepEqual(manques.map((candidat) => [candidat.mode, candidat.cran, candidat.contre]), [['dark', 700, 'carte'], ['dark', 700, 'carte']]);
  const reel = constatDeGarantie(manques[0], recette.texteDesBoutons.dark);
  assert.match(reel.quoi, /^Le contraste avec la carte est de \d,\d\d:1\. Il faut au moins 4,5:1\. Ce résultat concerne la teinte \d+°\.$/);
  assert.ok(!/nuance la plus claire/.test(JSON.stringify(reel)));
});

test('[ENT-05] un fond se saisit en hexa, s’écrit en majuscules, et une saisie qui n’est pas une couleur se refuse', () => {
  assert.deepEqual(poserFond(DEFAUT, 'dark', '#1a1a1a')?.fonds, { light: DEFAUT.fonds.light, dark: '#1A1A1A' });
  assert.equal(poserFond(DEFAUT, 'light', 'gris'), null);
});

/** Une recette où chaque carte s'écarte de ses valeurs par défaut, avec une palette aux parts du designer et une palette forcée. */
function recetteReglee(): Recette {
  let recette: Recette = DEFAUT;
  recette = ajouter(recette, { ...nouvellePalette(recette, 'p-0000000a', '#1E6FD9', 2)!, base: 'soft' });
  recette = ajouter(recette, { ...nouvellePalette(recette, 'p-0000000b', '#FACC15', 2)!, parts: { soft: 0.3, vivid: 0.8, origine: 'designer' } });
  recette = ajouter(recette, nouvellePalette(recette, 'p-0000000c', '#6B7280', 2)!);
  recette = poserFond(recette, 'light', '#FFFFFF')!;
  recette = poserValeur(recette, { part: 'soft' }, 0.3);
  recette = poserValeur(recette, { courbe: 'light', rang: 7 }, 0.48);
  recette = poserValeur(recette, { seuil: 'texte' }, 7);
  recette = { ...recette, contenuDesPlanches: { ...recette.contenuDesPlanches, grilles: false } };
  return poserValeur(recette, { seuil: 'profilsConfondus' }, 0.03);
}

const CARTES = Object.keys(CARTES_DES_REGLAGES) as CarteDesReglages[];

test('V9.5 : « Par défaut » remet une carte aux valeurs par défaut, sans toucher aux autres cartes ni aux palettes', () => {
  const reglee = recetteReglee();
  for (const carte of CARTES) {
    const retablie = retablir(reglee, carte)!;
    assert.ok(!('refus' in validerRecette(retablie)), carte);
    assert.equal(estParDefaut(retablie, carte), true, carte);
    for (const autre of CARTES.filter((candidate) => candidate !== carte)) {
      assert.equal(estParDefaut(retablie, autre), estParDefaut(reglee, autre), `${carte} laisse ${autre}`);
    }
    assert.deepEqual(retablie.palettes, reglee.palettes, `${carte} garde les palettes, base forcée et parts du designer comprises`);
  }
  assert.deepEqual(CARTES.map((carte) => estParDefaut(reglee, carte)), [false, false, false, false, false, false]);
  assert.deepEqual(CARTES.map((carte) => estParDefaut(DEFAUT, carte)), [true, true, true, true, true, true]);
  assert.equal(estParDefaut(poserValeur(DEFAUT, { fondsSombres: true }, 0.5), 'parts'), false, 'les fonds du thème Dark comptent dans les intensités');
  assert.equal(estParDefaut(poserValeur(DEFAUT, { courbe: 'dark', rang: 3 }, 0.34), 'courbes'), false, 'la courbe sombre compte aussi');
});

test('[REC-12] une saisie de part garde l’enveloppe du profil, et les parts par défaut de Soft et de Vivid sont 0,85 et 0,95', () => {
  assert.equal(valeurDe(DEFAUT, { part: 'soft' }), 0.85);
  assert.equal(valeurDe(DEFAUT, { part: 'vivid' }), 0.95);
  for (const profil of ['soft', 'vivid'] as const) {
    const saisie = poserValeur(DEFAUT, { part: profil }, 0.5);
    assert.equal(saisie.profils[profil].part, 0.5);
    assert.deepEqual(saisie.profils[profil].enveloppe, PROFILS_PAR_DEFAUT[profil].enveloppe);
    const autre = profil === 'soft' ? 'vivid' : 'soft';
    assert.deepEqual(saisie.profils[autre], PROFILS_PAR_DEFAUT[autre]);
  }
  // `p0` ne suit pas la part commune.
  assert.equal(poserValeur(DEFAUT, { part: 'soft' }, 0.5).profils.soft.enveloppe.p0, 0.85);
});

test('[REC-12] « Par défaut » des intensités pose les parts et les enveloppes, et une enveloppe modifiée n’est plus par défaut', () => {
  const profils = { soft: { ...PROFILS_PAR_DEFAUT.soft, enveloppe: { ...PROFILS_PAR_DEFAUT.soft.enveloppe, p0: 0.5 } }, vivid: { ...PROFILS_PAR_DEFAUT.vivid, part: 0.9 } };
  const reglee: Recette = { ...DEFAUT, profils };
  assert.equal(estParDefaut(reglee, 'parts'), false);
  assert.equal(estParDefaut({ ...DEFAUT, profils: { ...DEFAUT.profils, soft: profils.soft } }, 'parts'), false, 'l’enveloppe seule suffit à écarter la carte des valeurs par défaut');
  const retablie = retablir(reglee, 'parts')!;
  assert.deepEqual(retablie.profils, PROFILS_PAR_DEFAUT);
  assert.equal(estParDefaut(retablie, 'parts'), true);
  assert.notEqual(retablie.profils.soft.enveloppe, PROFILS_PAR_DEFAUT.soft.enveloppe, 'la recette ne partage aucun objet avec la constante');
});

test('[REC-12] une recette migrée du format 10 est « par défaut » pour la carte des intensités', () => {
  const lue = classerRecette(temoinDeRecette('format-10'));
  assert.ok(lue.etat === 'courante');
  assert.equal(estParDefaut(lue.recette, 'parts'), true);
  // Jaune porte ses parts, Ardoise et Rouge repris sont figées : seule Bleu marque change.
  assert.equal(palettesModifiees(lue.recette, 'parts'), 1);
});

test('V9.5 : les courbes par défaut ne se rétablissent pas sur une autre liste de nuances', () => {
  const importee: Recette = { ...DEFAUT, crans: DEFAUT.crans.slice(0, 10), courbes: { light: DEFAUT.courbes.light.slice(0, 10), dark: DEFAUT.courbes.dark.slice(0, 10) } };
  assert.equal(retablir(importee, 'courbes'), null);
  assert.notEqual(retablir(importee, 'fonds'), null);
});

test('V9.7 : chaque groupe a une carte, celle qu’un lien ouvre', () => {
  const groupes = ['courbes', 'parts', 'fonds', 'contraste', 'profilsConfondus', 'palettesProches'] as const;
  assert.deepEqual(groupes.map(carteDuGroupe), ['courbes', 'parts', 'fonds', 'minimums', 'proches', 'proches']);
});

test('V9.2 : les cartes repliées résument leurs seuils, avec leur unité', () => {
  assert.equal(resumeDesMinimums(4.5, 3), 'Texte 4,5:1 · Éléments graphiques 3:1');
  assert.equal(resumeDesEcarts(0.02, 0.05), 'Soft et Vivid 0,02 · Deux palettes 0,05');
});

test('V9.4 : le tracé place chaque nuance dans sa colonne, la luminosité 1 en haut, et le ◆ à la nuance où la référence est insérée', () => {
  const { pas, hauteur, marge } = TRAME_DU_TRACE;
  const geometrie = geometrieDesCourbes(DEFAUT.courbes, { clarte: 0.5, rangs: { light: 7, dark: 3 } });
  assert.equal(geometrie.largeur, 11 * pas);
  assert.deepEqual(geometrie.courbes.light[0], { x: pas / 2, y: marge + (1 - 0.975) * (hauteur - 2 * marge) });
  assert.ok(geometrie.courbes.light[0].y < geometrie.courbes.light[10].y, 'la nuance 50 claire est plus haute que la 950');
  assert.ok(geometrie.courbes.dark[0].y > geometrie.courbes.dark[10].y, 'en sombre, la 950 est la plus haute');
  assert.deepEqual(geometrie.references, [
    { mode: 'light', x: 7 * pas + pas / 2, y: hauteur / 2 },
    { mode: 'dark', x: 3 * pas + pas / 2, y: hauteur / 2 },
  ]);
  assert.deepEqual(geometrieDesCourbes(DEFAUT.courbes, null).references, [], 'sans palette, aucun ◆ inventé');
});

const COMBINAISONS = [
  { light: 'blanc', dark: 'noir' },
  { light: 'noir', dark: 'noir' },
  { light: 'blanc', dark: 'blanc' },
  { light: 'noir', dark: 'blanc' },
] as const;
const MODES_DE_TEST: readonly Mode[] = ['light', 'dark'];
const INVERSEES = { light: [0.745, 0.69, 0.61, 0.42], dark: [0.45, 0.5, 0.55, 0.7] };

/** Une recette du préréglage, au texte des boutons de la combinaison. */
function recetteAuTexte(nombre: NombreDeNuances, combinaison: (typeof COMBINAISONS)[number]): Recette {
  let recette: Recette = { ...DEFAUT, ...grilleAuPrereglage(DEFAUT, nombre) };
  for (const mode of ['light', 'dark'] as const) {
    const posee = poserTexteDesBoutons(recette, mode, combinaison[mode]);
    assert.ok('recette' in posee, `${nombre} ${mode} ${combinaison[mode]}`);
    recette = posee.recette;
  }
  return recette;
}

test('le texte des boutons se pose par thème, et un refus rend la pose telle quelle', () => {
  const posee = poserTexteDesBoutons(DEFAUT, 'dark', 'blanc');
  assert.ok('recette' in posee);
  assert.deepEqual(posee.recette.texteDesBoutons, { light: 'blanc', dark: 'blanc' });
  assert.deepEqual(posee.remplacees, [500, 600, 700, 800]);
  assert.deepEqual(poserTexteDesBoutons(DEFAUT, 'dark', 'noir'), { recette: DEFAUT, remplacees: [] });
});

test('V9.5 : « Par défaut » les fonds remet le texte par défaut et le sens normal des nuances 500 à 800, dans les quatre combinaisons', () => {
  for (const nombre of [11, 13] as const) {
    for (const combinaison of COMBINAISONS) {
      const quand = `${nombre} nuances, light ${combinaison.light}, dark ${combinaison.dark}`;
      const reglee = poserFond(recetteAuTexte(nombre, combinaison), 'dark', '#1A1A1A')!;
      assert.equal(estParDefaut(reglee, 'fonds'), false, quand);
      const retablie = retablir(reglee, 'fonds')!;
      assert.ok(!('refus' in validerRecette(retablie)), quand);
      assert.deepEqual(retablie.fonds, DEFAUT.fonds, quand);
      assert.deepEqual(retablie.texteDesBoutons, DEFAUT.texteDesBoutons, quand);
      assert.deepEqual(retablie.courbes, courbesParDefaut(nombre, DEFAUT.texteDesBoutons), quand);
      assert.equal(estParDefaut(retablie, 'fonds'), true, quand);
      assert.equal(estParDefaut(retablie, 'courbes'), true, quand);
      assert.deepEqual(MODES_DE_TEST.map((mode) => nuancesReglees(retablie, mode)), [[], []], quand);
    }
  }
});

test('V9.5 : le texte des boutons par défaut est exigé pour que les fonds soient par défaut', () => {
  for (const combinaison of COMBINAISONS.slice(1)) assert.equal(estParDefaut(recetteAuTexte(11, combinaison), 'fonds'), false);
  assert.equal(estParDefaut(recetteAuTexte(11, COMBINAISONS[0]), 'fonds'), true);
});

test('V9.5 : « Par défaut » les courbes garde le sens du texte des boutons, dans les quatre combinaisons', () => {
  for (const nombre of [11, 13] as const) {
    for (const combinaison of COMBINAISONS) {
      const quand = `${nombre} nuances, light ${combinaison.light}, dark ${combinaison.dark}`;
      let reglee = recetteAuTexte(nombre, combinaison);
      reglee = poserValeur(reglee, { courbe: 'light', rang: 3 }, 0.8);
      reglee = poserValeur(reglee, { courbe: 'dark', rang: 9 }, 0.9);
      assert.equal(estParDefaut(reglee, 'courbes'), false, quand);
      const retablie = retablir(reglee, 'courbes')!;
      assert.deepEqual(retablie.courbes, courbesParDefaut(nombre, combinaison), quand);
      assert.deepEqual(retablie.texteDesBoutons, combinaison, quand);
      assert.equal(estParDefaut(retablie, 'courbes'), true, quand);
      assert.ok(!('refus' in validerRecette(retablie)), quand);
      for (const mode of MODES_DE_TEST) {
        const inverse = combinaison[mode] !== DEFAUT.texteDesBoutons[mode];
        const valeurs = [5, 6, 7, 8].map((rang) => retablie.courbes[mode][rang]);
        assert.deepEqual(valeurs, inverse ? INVERSEES[mode] : [5, 6, 7, 8].map((rang) => DEFAUT.courbes[mode][rang]), `${quand}, ${mode}`);
      }
    }
  }
});

test('V9.5 : une courbe réglée refuse le passage du texte des boutons quand elle ne resterait pas monotone, et la recette reste intacte', () => {
  const reglee = poserValeur(DEFAUT, { courbe: 'dark', rang: 4 }, 0.47);
  assert.deepEqual(nuancesReglees(reglee, 'dark'), []);
  const avant = JSON.stringify(reglee);
  assert.deepEqual(poserTexteDesBoutons(reglee, 'dark', 'blanc'), { refus: 'courbe-non-monotone' });
  assert.equal(JSON.stringify(reglee), avant, 'la recette ne change pas');
  assert.deepEqual(reglee.texteDesBoutons, DEFAUT.texteDesBoutons);
});

test('V9.5 : « Par défaut » les fonds rend null quand le retour au sens normal rend une courbe non monotone', () => {
  const inversee = poserTexteDesBoutons(DEFAUT, 'dark', 'blanc');
  assert.ok('recette' in inversee);
  // La 900 à 0,72 suit la 800 inversée (0,70) mais passerait sous la 800 normale (0,76).
  const reglee = poserValeur(inversee.recette, { courbe: 'dark', rang: 9 }, 0.72);
  assert.ok(!('refus' in validerRecette(reglee)));
  const avant = JSON.stringify(reglee);
  assert.equal(retablir(reglee, 'fonds'), null);
  assert.equal(JSON.stringify(reglee), avant, 'la recette ne change pas');
});

test('[ENT-10] la garantie des courbes rend le message du texte des boutons pour un 700 trop clair en Light blanc', () => {
  const light = [...DEFAUT.courbes.light];
  light[DEFAUT.crans.indexOf(700)] = 0.6;
  const recette: Recette = { ...DEFAUT, courbes: { ...DEFAUT.courbes, light } };
  const manque = garantieDesCourbes(recette).find((candidat) => candidat.contre === 'texteDesBoutons' && candidat.mode === 'light');
  assert.ok(manque, 'le 700 à 0,60 ne porte plus le blanc à 4,5:1 sur toutes les teintes');
  const constat = constatDeGarantie(manque, recette.texteDesBoutons[manque.mode]);
  assert.match(constat.quoi, /^Le texte blanc des boutons n’atteint pas le contraste minimum de 4,5:1 pour toutes les teintes\. Le contraste descend à \d,\d\d:1 pour une teinte de \d+°\.$/);
  assert.equal(constat.geste, 'Baissez la luminosité de la 700 dans « Luminosité des nuances ».');
  assert.deepEqual(garantieDesCourbes(DEFAUT), [], 'les courbes par défaut tiennent');
});

// Régression de l'audit palettes-lecture-edition-017 : le compte d'un groupe est celui des palettes dont le cadre change.
test('[ENT-07] une palette figée n’est comptée ni par les courbes, ni par les parts, ni par les fonds sombres', () => {
  const lue = classerRecette(temoinDeRecette('format-10'));
  assert.ok(lue.etat === 'courante');
  for (const [groupe, champ, valeur] of [['courbes', { courbe: 'light', rang: 0 }, 0.98], ['parts', { part: 'soft' }, 0.35], ['fondsSombres', { fondsSombres: true }, 0.7]] as const) {
    const suivante = poserValeur(lue.recette, champ, valeur);
    const changees: number = lue.recette.palettes.filter((palette) => empreinteDuModele(suivante, palette, 'SRGB') !== empreinteDuModele(lue.recette, palette, 'SRGB')).length;
    assert.equal(palettesModifiees(lue.recette, groupe), changees, groupe);
  }
});

test('[ENT-07] le seuil des palettes proches ne compte rien sans deux palettes comparables', () => {
  const bleu = nouvellePalette(DEFAUT, 'p-0000000a', '#1E6FD9', 2)!;
  const libre = passerEnLibre(DEFAUT, nouvellePalette(DEFAUT, 'p-0000000b', '#16A34A', 2)!);
  assert.equal(palettesModifiees([bleu, libre].reduce(ajouter, DEFAUT), 'palettesProches'), 0);
});
