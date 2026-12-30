/** L'import d'une recette et son écart avec la recette du fichier ([REC-08], [REC-03], V12.2). */
import assert from 'node:assert/strict';
import test from 'node:test';

import { FORMAT_RECETTE, classerRecette, jsonCanonique, rampesDe, recetteParDefaut, type Recette } from 'ucm-couleur';

import { ajouter, nouvellePalette, reglerClarte, renommer } from '../src/edition';
import { ligneDesValeurs, texteDuRefus } from '../src/i18n/fr';
import { ecartDImport, lireLImport, natureDeLEcart } from '../src/importation';
import { temoinDeRecette } from './temoinsDeRecette';

const VIDE = recetteParDefaut();
const BLEU = { ...nouvellePalette(VIDE, 'p-0000000a', '#1E6FD9', 2)!, nom: 'Bleu' };
const AMBRE = { ...nouvellePalette(VIDE, 'p-0000000b', '#F2A900', 2)!, nom: 'Ambre' };
const VERT = { ...nouvellePalette(VIDE, 'p-0000000c', '#16A34A', 2)!, nom: 'Vert' };
const ACTUELLE: Recette = [BLEU, AMBRE].reduce(ajouter, VIDE);

test('[REC-12] une recette 8 importée se lit au format courant avec le texte par défaut', () => {
  const texte = temoinDeRecette('format-8');
  const resultat = lireLImport(texte, ACTUELLE);
  assert.ok(resultat.issue === 'prete');
  const lue = classerRecette(texte);
  assert.ok(lue.etat === 'courante');
  assert.deepEqual(resultat.recette, lue.recette);
  assert.equal(resultat.recette.formatVersion, FORMAT_RECETTE);
  assert.deepEqual(resultat.recette.texteDesBoutons, { light: 'blanc', dark: 'noir' });
});

test('[REC-03] I11 : une recette 9 se lit telle quelle ; son texte des boutons change l’écart et les couleurs, et une valeur autre que blanc ou noir se refuse', () => {
  const inversee: Recette = { ...ACTUELLE, texteDesBoutons: { light: 'noir', dark: 'blanc' } };
  const resultat = lireLImport(jsonCanonique(inversee), ACTUELLE);
  assert.ok(resultat.issue === 'prete');
  assert.deepEqual(resultat.recette.texteDesBoutons, { light: 'noir', dark: 'blanc' });
  assert.deepEqual(resultat.ecart.parametres, ['texteDesBoutons']);
  assert.equal(natureDeLEcart(resultat.ecart).couleurs, true);
  const refusee = lireLImport(jsonCanonique({ ...ACTUELLE, texteDesBoutons: { light: 'gris', dark: 'noir' } }), ACTUELLE);
  assert.ok(refusee.issue === 'invalide' && refusee.refus.some((refus) => refus.regle === 'texte-des-boutons'), JSON.stringify(refusee));
});

test('Y1 : une recette importée avec un minimum sous le niveau AA est refusée par le message de seuils-positifs', () => {
  for (const [seuil, valeur] of [['texte', 3], ['texte', 30], ['nonTexte', 2]] as const) {
    const refusee = lireLImport(jsonCanonique({ ...ACTUELLE, seuils: { ...ACTUELLE.seuils, [seuil]: valeur } }), ACTUELLE);
    assert.ok(refusee.issue === 'invalide', `${seuil} ${valeur}`);
    assert.deepEqual(refusee.refus, [{ regle: 'seuils-positifs', chemin: `seuils.${seuil}`, valeur }]);
    assert.match(texteDuRefus(refusee.refus[0]), /Saisissez un nombre entre 4,5 pour le texte, ou 3 pour les éléments graphiques, et 21\.$/);
  }
});

test('[REC-08] l’écart nomme les palettes ajoutées, retirées et modifiées, par identifiant, et les paramètres communs changés', () => {
  const importee: Recette = {
    ...ACTUELLE,
    fonds: { ...ACTUELLE.fonds, dark: '#1C1C1C' },
    seuils: { ...ACTUELLE.seuils, texte: 7 },
    palettes: [renommer(AMBRE, 'Or'), VERT],
  };
  const ecart = ecartDImport(ACTUELLE, importee);
  assert.deepEqual(ecart.ajoutees.map(({ id }) => id), [VERT.id]);
  assert.deepEqual(ecart.retirees.map(({ id }) => id), [BLEU.id]);
  assert.deepEqual(ecart.modifiees.map(({ nom }) => nom), ['Or']);
  assert.deepEqual(ecart.parametres, ['fonds', 'seuils']);
});

test('[REC-08] une palette déplacée mais identique n’est pas modifiée ; une recette identique n’a aucun écart', () => {
  const ecart = ecartDImport(ACTUELLE, { ...ACTUELLE, palettes: [AMBRE, BLEU] });
  assert.deepEqual(ecart, { ajoutees: [], retirees: [], modifiees: [], champs: {}, parametres: [], seuils: [] });
});

test('[REC-11] sans recette lisible dans le fichier, tout l’import est un ajout', () => {
  const ecart = ecartDImport(null, ACTUELLE);
  assert.deepEqual(ecart.ajoutees.map(({ id }) => id), [BLEU.id, AMBRE.id]);
  assert.deepEqual(ecart.parametres, ['crans', 'courbes', 'profils', 'intensiteDesFondsSombres', 'fonds', 'texteDesBoutons', 'seuils', 'derives', 'gamut', 'contenuDesPlanches']);
});

test('[REC-03] un fichier cassé, vide, invalide ou futur se refuse ; un fichier valide est prêt, avec son écart', () => {
  assert.deepEqual(lireLImport('{pas du json', ACTUELLE), { issue: 'invalide', refus: [{ regle: 'forme', chemin: '' }] });
  assert.equal(lireLImport('  ', ACTUELLE).issue, 'invalide');
  const invalide = lireLImport(jsonCanonique({ ...ACTUELLE, fonds: { ...ACTUELLE.fonds, light: '#12' } }), ACTUELLE);
  assert.ok(invalide.issue === 'invalide' && invalide.refus.some((refus) => refus.chemin === 'fonds.light'), JSON.stringify(invalide));
  assert.deepEqual(lireLImport(jsonCanonique({ ...ACTUELLE, formatVersion: FORMAT_RECETTE + 1 }), ACTUELLE), { issue: 'future', version: FORMAT_RECETTE + 1 });
  const prete = lireLImport(jsonCanonique({ ...ACTUELLE, palettes: [BLEU] }), ACTUELLE);
  assert.ok(prete.issue === 'prete');
  assert.deepEqual(prete.ecart.retirees.map(({ id }) => id), [AMBRE.id]);
});

test('V12.2 : l’écart nomme les champs modifiés de chaque palette, palette de base comprise, et les seuils un à un', () => {
  const importee: Recette = {
    ...ACTUELLE,
    seuils: { ...ACTUELLE.seuils, texte: 7, palettesProches: 0.08 },
    palettes: [{ ...BLEU, base: 'soft' }, renommer(AMBRE, 'Or')],
  };
  const ecart = ecartDImport(ACTUELLE, importee);
  assert.deepEqual(ecart.champs, { [BLEU.id]: ['base'], [AMBRE.id]: ['nom'] });
  assert.deepEqual(ecart.seuils, ['texte', 'palettesProches']);
});

test('V12.2 : la nature d’un import distingue les couleurs, les minimums et les seuls signalements', () => {
  const nature = (importee: Recette) => natureDeLEcart(ecartDImport(ACTUELLE, importee));
  assert.deepEqual(nature({ ...ACTUELLE, palettes: [renommer(BLEU, 'Marine'), AMBRE] }), { couleurs: false, minimums: false, detection: false });
  assert.deepEqual(nature({ ...ACTUELLE, seuils: { ...ACTUELLE.seuils, texte: 7 } }), { couleurs: false, minimums: true, detection: false });
  assert.deepEqual(nature({ ...ACTUELLE, seuils: { ...ACTUELLE.seuils, palettesProches: 0.08 } }), { couleurs: false, minimums: false, detection: true });
  assert.deepEqual(nature({ ...ACTUELLE, palettes: [{ ...BLEU, reference: '#1D6DDB' }, AMBRE] }), { couleurs: true, minimums: false, detection: false });
  assert.deepEqual(nature({ ...ACTUELLE, fonds: { ...ACTUELLE.fonds, dark: '#1C1C1C' } }), { couleurs: true, minimums: false, detection: false });
});

test('W6.3 : une liste libre et une originale importées se nomment dans l’écart ; seule la liste change les couleurs', () => {
  const libre = { ...BLEU, crans: [100, 300, 500, 700, 900] };
  const ajustee = { ...AMBRE, originale: '#F2B000' };
  const ecart = ecartDImport(ACTUELLE, { ...ACTUELLE, palettes: [libre, ajustee] });
  assert.deepEqual(ecart.champs, { [BLEU.id]: ['crans'], [AMBRE.id]: ['originale'] });
  assert.equal(natureDeLEcart(ecart).couleurs, true);
  assert.equal(natureDeLEcart(ecartDImport(ACTUELLE, { ...ACTUELLE, palettes: [BLEU, ajustee] })).couleurs, false);
});

test('[MOT-30] C1 : l’écart nomme le Color shift par grandeur, et chaque grandeur change les couleurs', () => {
  const saturation = { soft: { ...BLEU.derive.soft, saturation: { clair: -0.4, sombre: 0 } }, vivid: { ...BLEU.derive.vivid, saturation: { clair: -0.4, sombre: 0 } } };
  const sature = { ...BLEU, derive: { ...BLEU.derive, ...saturation } };
  const eclairci = { ...AMBRE, derive: { ...AMBRE.derive, lien: false, vivid: { ...AMBRE.derive.vivid, clarte: { clair: 0.02, sombre: 0 } } } };
  const ecart = ecartDImport(ACTUELLE, { ...ACTUELLE, palettes: [sature, eclairci] });
  assert.deepEqual(ecart.champs, { [BLEU.id]: ['deriveSaturation'], [AMBRE.id]: ['deriveTeinte', 'deriveClarte'] });
  assert.equal(natureDeLEcart(ecart).couleurs, true);
  assert.equal(ligneDesValeurs([{ nom: 'Bleu', champs: ecart.champs[BLEU.id] }]), 'Palette à modifier : Bleu (Color shift, saturation).');
});

test('[REC-08] l’écart nomme les couleurs figées qui changent, et dit que les couleurs changent', () => {
  const figee = { ...nouvellePalette(VIDE, 'p-0000000d', '#336699', 1)!, nom: 'Figée', crans: [100, 300, 600, 900], figees: { light: ['#FFFFFF', '#CCCCCC', '#336699', '#000000'] } };
  const actuelle = ajouter(VIDE, figee);
  const importee: Recette = { ...actuelle, palettes: [{ ...figee, figees: { light: ['#FFFFFF', '#AAAAAA', '#336699', '#000000'] } }] };
  const lue = lireLImport(jsonCanonique(importee), actuelle);
  assert.equal(lue.issue, 'prete', JSON.stringify(lue));
  const ecart = ecartDImport(actuelle, importee);
  assert.deepEqual(ecart.champs[figee.id], ['figees']);
  assert.equal(natureDeLEcart(ecart).couleurs, true);
});

/** palettes-lecture-edition-018 : `departDe` lit l'originale comme départ dès qu'un réglage du porteur existe, donc son changement peint. */
test('une originale importée sous un réglage du porteur change les couleurs, et sans réglage elle ne les change pas', () => {
  const neuve = nouvellePalette(VIDE, 'p-00000001', '#0891B2', 2)!;
  const avecNeuve = ajouter(VIDE, neuve);
  const reglee = reglerClarte(avecNeuve, neuve, 'vivid', 0.02);
  const actuelle: Recette = { ...avecNeuve, palettes: [reglee] };
  const lue = lireLImport(jsonCanonique({ ...actuelle, palettes: [{ ...reglee, originale: '#FACC15' }] }), actuelle);
  assert.ok(lue.issue === 'prete');
  assert.deepEqual(lue.ecart.champs['p-00000001'], ['originale']);
  assert.notDeepEqual(rampesDe(lue.recette, lue.recette.palettes[0]!), rampesDe(actuelle, actuelle.palettes[0]!), 'les nuances changent bien');
  assert.equal(natureDeLEcart(lue.ecart, lue.recette).couleurs, true);
  const sansReglage = lireLImport(jsonCanonique({ ...avecNeuve, palettes: [{ ...neuve, originale: '#FACC15' }] }), avecNeuve);
  assert.ok(sansReglage.issue === 'prete');
  assert.equal(natureDeLEcart(sansReglage.ecart, sansReglage.recette).couleurs, false);
});
