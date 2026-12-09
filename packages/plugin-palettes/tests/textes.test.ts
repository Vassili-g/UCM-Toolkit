/** Les textes validés : blocages, refus de validation, messages, aperçu et niveaux WCAG. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

import { FORMAT_RECETTE, GARANTIES, classerRecette, recetteParDefaut, verifierPromesses, type Alerte, type Promesse } from 'ucm-couleur';

import { nouvellePalette } from '../src/edition';
import { sansCarte } from './aides/sansCarte';

import type { GroupeDePromesses } from '../src/presentation';
import {
  LIBELLES_DES_CIBLES,
  TEXTES_DES_GARANTIES,
  consequenceSurLaPlanche,
  constatDAlerte,
  constatDeGroupe,
  dessinInterrompu,
  ecartDePeinture,
  ligneDesValeurs,
  garantiesManqueesDeLaReference,
  etatDeLaFicheEcrit,
  etatDeLaPlancheEcrit,
  bilanDeLEtat,
  planchesDeLaPage,
  synchroniseIlYA,
  mettreAJourNCouleurs,
  texteDesCouleursAMettreAJour,
  titreDesCouleursAMettreAJour,
  jugementDuSeuil,
  lignesDeNature,
  niveauEcrit,
  nommerChamp,
  recetteFuture,
  recetteIllisible,
  resultatDuProfil,
  resultatDuProfilEnMots,
  resumeDeLaDerive,
  resumeDesReglages,
  texteDuRefus,
  titreDeGroupe,
  verdict,
} from '../src/i18n/fr';
import { constatDeGroupe as constatEn } from '../src/i18n/en';
import * as anglais from '../src/i18n/en';
import * as francais from '../src/i18n/fr';
import type { Catalogue } from '../src/i18n/catalogue';

test('les textes français du catalogue évitent les termes refusés par le designer', () => {
  const source = ts.createSourceFile('fr.ts', fs.readFileSync(path.resolve(__dirname, '../src/i18n/fr.ts'), 'utf8'), ts.ScriptTarget.Latest, true);
  const refus: string[] = [];
  function visiter(noeud: ts.Node): void {
    if (ts.isStringLiteralLike(noeud) || ts.isTemplateHead(noeud) || ts.isTemplateMiddle(noeud) || ts.isTemplateTail(noeud)) {
      if (/(?:^|[^\p{L}])(?:attend|peinture|mélange|indiqué|indiquée|listés)(?=$|[^\p{L}])/iu.test(noeud.text)) refus.push(noeud.text);
    }
    ts.forEachChild(noeud, visiter);
  }
  visiter(source);
  assert.deepEqual(refus, []);
});

test('la phrase de contraste ne répète pas le minimum de son encart', () => {
  const manque = groupe(1, { variable: 'solid/pressed' }, [promesse('vivid', 4.1)]);
  for (const catalogue of [francais, anglais]) {
    const constat = catalogue.constatDeGroupe(manque, 'Pervenche');
    assert.ok(constat.mesure?.seuil);
    assert.doesNotMatch(constat.quoi, /\d+[.,]\d+:1/);
  }
});

test('les refus de couleur liée expliquent la liaison sans jargon UCM', () => {
  for (const catalogue of [francais, anglais]) {
    for (const constat of [catalogue.copieSansCouleur(), catalogue.refusDeLaDestination('couche', 'Theme')]) {
      assert.doesNotMatch(constat.quoi + constat.geste, /alias|architecture/i);
    }
  }
});

test('[VAR-08] un nom tenu par une autre palette de la recette nomme cette palette, et la ligne des tokens aussi', () => {
  assert.deepEqual(sansCarte(francais.nomDejaPris('OceanBlue', 'Color/OceanBlue/Soft/Light/50', 'Ocean-Blue')), {
    ou: 'Tokens non écrits : OceanBlue',
    quoi: 'La variable « Color/OceanBlue/Soft/Light/50 » appartient déjà à Ocean-Blue.',
    geste: 'Renommez l’une des deux palettes, ou changez le groupe de la destination des tokens.',
  });
  assert.deepEqual(sansCarte(anglais.nomDejaPris('OceanBlue', 'Color/OceanBlue/Soft/Light/50', 'Ocean-Blue')), {
    ou: 'Tokens not written: OceanBlue',
    quoi: 'The variable “Color/OceanBlue/Soft/Light/50” already belongs to Ocean-Blue.',
    geste: 'Rename one of the two palettes, or change the group in the token destination.',
  });
  // Sans autre palette, le texte d'avant : la variable vient d'un tiers.
  assert.equal(francais.nomDejaPris('Ardoise', 'color/ardoise/50').quoi, 'La collection contient déjà une variable « color/ardoise/50 ». Cette variable appartient à une autre palette ou ne fait pas partie des variables à écrire.');
  assert.equal(francais.nomsPrisPar('Ocean-Blue'), 'Noms déjà pris par Ocean-Blue');
  assert.equal(anglais.nomsPrisPar('Ocean-Blue'), 'Names already taken by Ocean-Blue');
});

test('[VAR-07] une écriture défaite dit si le fichier est comme avant, ou ce qui reste changé et le retour par Ctrl+Z', () => {
  const sansReste = francais.ecritureDefaite('rangement refusé', []);
  assert.deepEqual(sansReste, {
    ou: 'Écriture des tokens annulée',
    quoi: 'Figma a refusé d’enregistrer les tokens. Le fichier est revenu à son état précédent.',
    geste: 'Synchronisez dans l’onglet Gestion, puis réessayez.',
    detail: 'Détail de l’erreur : rangement refusé',
  });
  assert.deepEqual(anglais.ecritureDefaite('refused', []), {
    ou: 'Token writing cancelled',
    quoi: 'Figma refused to save the tokens. The file has returned to its previous state.',
    geste: 'Sync in the Manage tab, then retry.',
    detail: 'Error details: refused',
  });
  const une = [{ nom: 'Color/Ocean/50', variable: true }];
  const plusieurs = [{ nom: 'Color/Ocean/50', variable: true }, { nom: 'Color/Ocean/100', variable: true }];
  assert.equal(francais.ecritureDefaite('x', une).quoi, 'Figma a refusé d’enregistrer les tokens. Certains changements n’ont pas pu être annulés. La variable Color/Ocean/50 reste changée.');
  assert.equal(francais.ecritureDefaite('x', plusieurs).quoi, 'Figma a refusé d’enregistrer les tokens. Certains changements n’ont pas pu être annulés. 2 variables restent changées, dont Color/Ocean/50.');
  assert.equal(francais.ecritureDefaite('x', une).geste, 'Faites Ctrl+Z dans Figma pour revenir à l’état d’avant, puis réessayez.');
  assert.equal(anglais.ecritureDefaite('x', une).quoi, 'Figma refused to save the tokens. Some changes could not be undone. The variable Color/Ocean/50 remains changed.');
  assert.equal(anglais.ecritureDefaite('x', plusieurs).quoi, 'Figma refused to save the tokens. Some changes could not be undone. 2 variables remain changed, including Color/Ocean/50.');
  assert.equal(anglais.ecritureDefaite('x', une).geste, 'Press Ctrl+Z in Figma to return to the previous state, then retry.');
  // Un mode ou une collection restés ne passent pas pour des variables.
  assert.match(francais.ecritureDefaite('x', [{ nom: 'Dark', variable: false }]).quoi, /L’élément Dark reste changé\.$/);
  assert.match(anglais.ecritureDefaite('x', [{ nom: 'Dark', variable: false }, ...une]).quoi, /2 items remain changed, including Dark\.$/);
});

test('[VAR-07] une palette interrompue dont des variables restent nomme la première et propose de les remplacer', () => {
  assert.equal(francais.ecritureInterrompue('Bleu', 'x').quoi, 'Figma a interrompu l’écriture. Les variables créées pour cette palette ont été retirées.');
  const plusieurs = [{ nom: 'Color/Bleu/50', variable: true }, { nom: 'Color/Bleu/100', variable: true }];
  assert.deepEqual(sansCarte(francais.ecritureInterrompue('Bleu', 'refusé', plusieurs)), {
    ou: 'Écriture interrompue : Bleu',
    quoi: 'Figma a interrompu l’écriture. 2 variables restent modifiées, dont Color/Bleu/50.',
    geste: 'Écrivez de nouveau la palette, puis confirmez le remplacement de ces variables.',
    detail: 'Détail de l’erreur : refusé',
  });
  assert.deepEqual(sansCarte(anglais.ecritureInterrompue('Bleu', 'refused', plusieurs)), {
    ou: 'Writing interrupted: Bleu',
    quoi: 'Figma interrupted the writing. 2 variables remain changed, including Color/Bleu/50.',
    geste: 'Write the palette again, then confirm replacing these variables.',
    detail: 'Error details: refused',
  });
  assert.equal(francais.ecritureInterrompue('Bleu', 'x', plusieurs.slice(0, 1)).quoi, 'Figma a interrompu l’écriture. La variable Color/Bleu/50 reste modifiée.');
  assert.equal(anglais.ecritureInterrompue('Bleu', 'x', plusieurs.slice(0, 1)).geste, 'Write the palette again, then confirm replacing this variable.');
});

test('un chemin de champ s’écrit en mots du designer', () => {
  assert.equal(nommerChamp('crans[3]'), '4e nuance');
  assert.equal(nommerChamp('crans[0]'), '1re nuance');
  assert.equal(nommerChamp('courbes.light[5]'), 'Luminosité du thème Light, 6e nuance');
  assert.equal(nommerChamp('fonds.dark'), 'Fond de la page, thème Dark');
  assert.equal(nommerChamp('palettes[1].derive.soft.clair'), 'Palette 2, Color shift, soft, teinte, nuances claires');
  assert.equal(nommerChamp('palettes[1].derive.vivid.clarte.sombre'), 'Palette 2, Color shift, vivid, luminosité, nuances sombres');
  assert.equal(nommerChamp('seuils.texte'), 'Minimum ou seuil : texte');
  assert.equal(nommerChamp(''), 'Palettes et réglages');
});

test('W6.3 : un refus du format 3 nomme la palette, la nuance fautive et le geste', () => {
  assert.equal(nommerChamp('palettes[1].crans[2]'), 'Palette 2, 3e nuance');
  assert.equal(nommerChamp('palettes[0].originale'), 'Palette 1, couleur de référence d’origine');
  assert.equal(
    texteDuRefus({ regle: 'crans-libres-numeros', chemin: 'palettes[0].crans[1]', valeur: 225 }),
    'Palette 1, 2e nuance : « 225 » n’est pas accepté. Utilisez un multiple de 50 entre 50 et 1050, plus grand que le numéro précédent.',
  );
  assert.equal(texteDuRefus({ regle: 'crans-libres-nombre', chemin: 'palettes[0].crans', valeur: 3 }), 'Palette 1, nuances de la palette libre : 3 nuances. Choisissez un nombre entre 4 et 13.');
});

test('Y1 : le refus d’un minimum hors des bornes dit les bornes du référentiel, en français et en anglais', () => {
  const refus = { regle: 'seuils-positifs', chemin: 'seuils.texte', valeur: 3 } as const;
  assert.equal(texteDuRefus(refus), 'Minimum ou seuil : texte : 3. Saisissez un nombre entre 4,5 pour le texte, ou 3 pour les éléments graphiques, et 21.');
  assert.equal(anglais.texteDuRefus(refus), 'Minimum or threshold: text: 3. Enter a number between 4.5 for text, or 3 for graphics, and 21.');
});

test('Y1 : un écart de détection refusé garde le texte « supérieur à 0 », sans les bornes des contrastes', () => {
  const refus = { regle: 'ecarts-positifs', chemin: 'seuils.palettesProches', valeur: 0 } as const;
  assert.doesNotMatch(texteDuRefus(refus), /4,5|21/);
  assert.match(texteDuRefus(refus), /Saisissez un nombre supérieur à 0\.$/);
  assert.match(anglais.texteDuRefus(refus), /Enter a number greater than 0\.$/);
});

test('Y7 : les nuances du bouton dans les textes du texte des boutons viennent des tables, et les phrases restent les mêmes', () => {
  const clair = { nuances: [500, 600, 700], valeurs: [0.745, 0.69, 0.61] };
  const sombre = { nuances: [500, 600, 700, 800], valeurs: [0.45, 0.5, 0.55, 0.7] };
  assert.equal(
    francais.TEXTES_DU_TEXTE_DES_BOUTONS.effetDuTheme('light', clair.nuances, clair.valeurs),
    'Light inversé. Les nuances 500 à 700 passent à 0,745 · 0,69 · 0,61. Le bouton reste la 700 ; son survol et son appui vont vers la page : 600, 500.',
  );
  assert.equal(
    francais.TEXTES_DU_TEXTE_DES_BOUTONS.effetDuTheme('dark', sombre.nuances, sombre.valeurs),
    'Dark inversé. Les nuances 500 à 800 passent à 0,45 · 0,50 · 0,55 · 0,70. Le bouton reste la 700 ; son survol et son appui vont vers la page : 600, 500.',
  );
  assert.equal(
    anglais.TEXTES_DU_TEXTE_DES_BOUTONS.effetDuTheme('light', clair.nuances, clair.valeurs),
    'Light inverted. Shades 500 to 700 move to 0.745 · 0.69 · 0.61. The button stays at 700; its hover and pressed states move toward the page: 600, 500.',
  );
  assert.equal(
    francais.TEXTES_DU_TEXTE_DES_BOUTONS.confirmation('light', 'inverse'),
    'Vos luminosités des nuances 500 à 800 en Light seront remplacées par celles de la courbe inversée. Les autres nuances gardent vos valeurs.',
  );
  assert.equal(
    anglais.TEXTES_DU_TEXTE_DES_BOUTONS.confirmation('dark', 'normal'),
    'Your Dark lightness values for shades 500 to 800 will be replaced by the normal curve. Other shades keep your values.',
  );
});

test('un refus porte le champ et la valeur, virgule décimale', () => {
  assert.equal(
    texteDuRefus({ regle: 'courbe-claire-decroissante', chemin: 'courbes.light[5]', valeur: 0.8 }),
    'Luminosité du thème Light, 6e nuance : 0,8. Choisissez une luminosité plus basse que la nuance précédente.',
  );
});

test('une recette illisible compte ses erreurs de validation et nomme la première', () => {
  const recette = recetteParDefaut();
  const light = [...recette.courbes.light];
  light[5] = 0.8;
  const cassee = { ...recette, courbes: { ...recette.courbes, light }, fonds: { ...recette.fonds, dark: '#12121' } };
  const classement = classerRecette(JSON.stringify(cassee));
  assert.ok(classement.etat === 'illisible');
  const constat = recetteIllisible(classement.refus);
  assert.equal(constat.ou, 'Palettes et réglages illisibles');
  assert.match(constat.quoi, /^La génération est indisponible : 2 erreurs de validation\. Première erreur : Luminosité du thème Light, 6e nuance/);
  assert.ok(constat.geste.length > 0);
});

test('une recette future nomme son format et celui que le plugin lit', () => {
  const constat = recetteFuture(FORMAT_RECETTE + 1);
  assert.equal(constat.ou, `Sauvegarde au format ${FORMAT_RECETTE + 1}`);
  assert.ok(constat.quoi.includes(`accepte le format ${FORMAT_RECETTE}`));
});

const RECETTE = {
  ...recetteParDefaut(),
  palettes: [{
    id: 'p-0000000a',
    nom: 'Bleu',
    reference: '#1E6FD9',
    derive: {
      lien: false,
      soft: { clair: -7.53, sombre: 5.11, origine: 'tailwind' as const },
      vivid: { clair: 6, sombre: 0, origine: 'libre' as const },
    },
  }],
};
const CONTEXTE = { recette: RECETTE, nomDe: (id: string) => (id === 'p-0000000a' ? 'Bleu' : 'Violet') };

/** Une alerte de chaque code : `Record` refuse à la compilation un code oublié. */
const ALERTES: Record<Alerte['code'], Alerte> = {
  'profils-confondus': { code: 'profils-confondus', palette: 'p-0000000a', crans: [{ mode: 'light', cran: 100, distance: 0.012 }], seuil: 0.02 },
  'palettes-proches': { code: 'palettes-proches', palettes: ['p-0000000a', 'p-0000000b'], proximite: { score: 0.6, rapportDeChroma: 1, mode: 'light', seuil: 0.05, tropProche: true, presqueIdentiques: false }, seuil: 0.05 },
  'reference-plus-terne': { code: 'reference-plus-terne', palette: 'p-0000000a', part: 0.226, partSoft: 0.45 },
  'reference-plus-vive': { code: 'reference-plus-vive', palette: 'p-0000000a', part: 0.983, partVivid: 0.95 },
  'fond-hors-courbe': { code: 'fond-hors-courbe', mode: 'light', clarte: 0.949, cran: 0.975 },
};

test('[VER-09] chaque alerte a ses trois parties, où, quoi et geste', () => {
  for (const alerte of Object.values(ALERTES)) {
    const constat = constatDAlerte(alerte, CONTEXTE);
    for (const partie of [constat.ou, constat.quoi, constat.geste]) assert.ok(partie.trim().length > 0, alerte.code);
    assert.ok(!/undefined|NaN/.test(JSON.stringify(constat)), `${alerte.code} : ${JSON.stringify(constat)}`);
  }
});

test('[VER-08] une alerte ne donne aucune ligne de mesure : une proximité se lit sans ΔEok', () => {
  for (const alerte of Object.values(ALERTES)) {
    const constat = constatDAlerte(alerte, CONTEXTE);
    assert.equal(constat.mesure, undefined, alerte.code);
    assert.ok(!/ΔEok/.test(constat.ou + constat.quoi + constat.geste), alerte.code);
  }
});

test('[VER-15] le geste d’une alerte cite la carte que son lien ouvre', () => {
  const geste = (code: Alerte['code']) => constatDAlerte(ALERTES[code], CONTEXTE).geste;
  for (const code of ['profils-confondus', 'reference-plus-terne', 'reference-plus-vive'] as const) assert.match(geste(code), /« Réglage global »/, code);
  assert.match(geste('fond-hors-courbe'), /« Couleurs de fond »/);
  assert.match(geste('palettes-proches'), /couleur de référence/);
  assert.equal(LIBELLES_DES_CIBLES['saturation-palette'], 'Ajuster la saturation');
});

test('[VER-22] une paire trop proche nomme les rampes et leur ressemblance, sans mesure', () => {
  const alerte = (presqueIdentiques: boolean): Alerte => ({
    code: 'palettes-proches',
    palettes: ['p-0000000a', 'p-0000000b'],
    proximite: { score: presqueIdentiques ? 0.08 : 0.6, rapportDeChroma: 1, mode: 'light', seuil: 0.05, tropProche: true, presqueIdentiques },
    seuil: 0.05,
  });
  assert.equal(constatDAlerte(alerte(false), CONTEXTE).quoi, 'Ces palettes sont trop proches.');
  assert.equal(constatDAlerte(alerte(true), CONTEXTE).quoi, 'Ces palettes sont presque identiques.');
  assert.equal(anglais.constatDAlerte(alerte(false), CONTEXTE).quoi, 'These palettes are too close.');
  assert.equal(anglais.constatDAlerte(alerte(true), CONTEXTE).quoi, 'These palettes are almost identical.');
});

test('[VER-22] le bilan écrit « trop proche de » ou « trop proche d’ » selon l’initiale du nom, sans mesure', () => {
  const { procheDe } = francais.TEXTES_DU_BILAN_DES_PALETTES;
  for (const nom of ['Azur', 'Émeraude', 'Ocre', 'Ivoire', 'Ulm', 'Yeuse', 'Hélice', 'azur']) assert.equal(procheDe(nom), `trop proche d’${nom}`, nom);
  for (const nom of ['Bleu', 'Cyan', 'Rose', 'Violet']) assert.equal(procheDe(nom), `trop proche de ${nom}`, nom);
  assert.equal(anglais.TEXTES_DU_BILAN_DES_PALETTES.procheDe('Azure'), 'too close to Azure');
});

test('un fond hors de la courbe nomme son thème et son hexa', () => {
  assert.equal(constatDAlerte(ALERTES['fond-hors-courbe'], CONTEXTE).ou, 'Fond de la page, thème Light : #F7F7F7');
});

/** Une promesse de G3, `surface/foreground` sur `surface/hover`, en Dark. */
function promesse(profil: 'soft' | 'vivid', contraste: number): Promesse {
  return {
    garantie: GARANTIES[2],
    mode: 'dark',
    profil,
    premier: { nature: 'cran', cran: 800, couleur: [0, 0, 0] },
    second: { nature: 'cran', cran: 200, couleur: [0, 0, 0] },
    seuil: 4.5,
    contraste,
    verdict: contraste >= 4.5 ? 'tenue' : 'manquee',
  };
}

function groupe(numero: number, fond: GroupeDePromesses['fond'], resultats: Promesse[]): GroupeDePromesses {
  return { garantie: GARANTIES[numero - 1], mode: 'dark', fond, seuil: 4.5, resultats, manquees: resultats.filter((p) => p.verdict === 'manquee').length };
}

test('[VER-06] un groupe de promesses nomme la garantie par son langage courant puis ses variables, le fond, le thème, et le résultat de chaque profil', () => {
  const manque = groupe(3, { variable: 'surface/hover' }, [promesse('soft', 4.62), promesse('vivid', 4.319)]);
  const constat = constatDeGroupe(manque, 'Bleu');
  assert.equal(constat.ou, 'Texte sur fond teinté, sur le fond teinté survolé (surface/foreground sur surface/hover) · Bleu, thème Dark');
  assert.equal(constat.quoi, 'Le contraste est insuffisant.');
  assert.deepEqual(constat.mesure?.lignes.map((ligne) => [ligne.gauche.segments.map((segment) => segment.texte).join(' '), ligne.ratio, ligne.tenu]), [['Bleu Soft', '4,62:1', true], ['Bleu Vivid', '4,31:1', false]]);
  assert.equal(constat.mesure?.seuil, '4,5:1');
  assert.equal(constat.geste, 'Modifiez le réglage global ou le Color shift, puis vérifiez le contraste.');
  assert.equal(constatEn(manque, 'Blue').ou, 'Text on tinted fill, on the tinted fill, hovered (surface/foreground on surface/hover) · Blue, Dark theme');
});

test('[VER-06] le fond de la page se nomme elevation/page, et chaque garantie se dit par ses libellés dans les deux langues', () => {
  const page = constatDeGroupe(groupe(5, { fondDeLaPage: true }, [promesse('vivid', 4.1)]), 'Bleu').ou;
  assert.equal(page, 'Texte coloré, sur le fond de la page (page/foreground sur elevation/page) · Bleu, thème Dark');
  assert.equal(constatEn(groupe(5, { fondDeLaPage: true }, [promesse('vivid', 4.1)]), 'Blue').ou, 'Colored text, on the page background (page/foreground on elevation/page) · Blue, Dark theme');
  assert.equal(constatDeGroupe(groupe(1, { variable: 'solid/pressed' }, [promesse('vivid', 4.1)]), 'Bleu').ou, 'Texte des boutons, sur le bouton appuyé (solid/foreground sur solid/pressed) · Bleu, thème Dark');
  assert.equal(constatEn(groupe(7, { variable: 'surface/default' }, [promesse('vivid', 2.1)]), 'Blue').ou, 'Focus ring, on the tinted fill (ring on surface/default) · Blue, Dark theme');
  // La carte se nomme elevation/raised ([VER-21]).
  assert.equal(constatDeGroupe(groupe(7, { fondDeLaCarte: true }, [promesse('vivid', 2.1)]), 'Bleu').ou, 'Anneau de focus, sur le fond de la carte (ring sur elevation/raised) · Bleu, thème Dark');
  assert.equal(constatEn(groupe(7, { fondDeLaCarte: true }, [promesse('vivid', 2.1)]), 'Blue').ou, 'Focus ring, on the card background (ring on elevation/raised) · Blue, Dark theme');
  // Aucun numéro de garantie dans un message du designer.
  for (const g of GARANTIES) {
    for (const fond of g.fonds) {
      const textes = [constatDeGroupe(groupe(g.numero, fond, [promesse('vivid', 1)]), 'Bleu'), constatEn(groupe(g.numero, fond, [promesse('vivid', 1)]), 'Blue')];
      for (const constat of textes) assert.ok(!/G[1-7]/.test(JSON.stringify(constat)), `G${g.numero}`);
    }
  }
});

test('[VER-07] « Prête » quand tout est respecté, sinon le nombre de contrastes à corriger', () => {
  assert.equal(verdict(0), 'Prête');
  assert.equal(verdict(1), '1 contraste à corriger');
  assert.equal(verdict(3), '3 contrastes à corriger');
  assert.equal(titreDeGroupe('Promesses à corriger', 3), 'Promesses à corriger · 3');
});

test('[VER-13] le badge d’un texte courant suit les seuils du WCAG à la frontière : 4,49 et 4,5, 6,99 et 7', () => {
  const lire = (valeur: number) => niveauEcrit(valeur, 'texte').ecrit;
  assert.deepEqual([4.49, 4.5, 6.99, 7].map(lire), ['AA ✗', 'AA', 'AA', 'AAA']);
  assert.equal(niveauEcrit(4.49, 'texte').atteint, false);
  assert.equal(niveauEcrit(6.99, 'texte').etiquette, 'Texte courant : AA atteint, AAA non atteint');
  assert.equal(niveauEcrit(7, 'texte').etiquette, 'Texte courant : AAA atteint');
  assert.equal(niveauEcrit(4.49, 'texte').etiquette, 'Texte courant : AA non atteint');
});

test('[VER-13] un grand texte atteint AA dès 3:1 et AAA dès 4,5:1', () => {
  assert.deepEqual([2.99, 3, 4.49, 4.5].map((valeur) => niveauEcrit(valeur, 'grandTexte').ecrit), ['AA ✗', 'AA', 'AA', 'AAA']);
});

test('[VER-13] un élément graphique n’a que AA, à 3:1, même au-delà de 7:1', () => {
  assert.deepEqual([2.99, 3, 21].map((valeur) => niveauEcrit(valeur, 'graphique').ecrit), ['AA ✗', 'AA', 'AA']);
  assert.equal(niveauEcrit(21, 'graphique').etiquette, 'Éléments graphiques : AA atteint');
  assert.equal(jugementDuSeuil('nonTexte'), 'graphique');
  assert.equal(jugementDuSeuil('texte'), 'texte');
});

test('[VER-13] Q4.2 : un minimum réglé à 6:1 manque la promesse, et le badge dit toujours AA atteint', () => {
  const recette = recetteParDefaut();
  const exigeante = { ...recette, seuils: { ...recette.seuils, texte: 6 } };
  const bleu = nouvellePalette(exigeante, 'p-0000000a', '#1E6FD9', 2)!;
  const entre = verifierPromesses(exigeante, bleu).filter((promesse) => promesse.garantie.seuil === 'texte' && promesse.contraste >= 4.5 && promesse.contraste < 6);
  assert.ok(entre.length > 0, 'une garantie de texte entre 4,5:1 et 6:1');
  for (const promesse of entre) {
    assert.equal(promesse.verdict, 'manquee');
    assert.equal(niveauEcrit(promesse.contraste, jugementDuSeuil(promesse.garantie.seuil)).ecrit, 'AA');
  }
});

test('[UI-26] la ligne « Planche » et la pastille d’une fiche disent leur état dans les mots de la direction', () => {
  assert.deepEqual((['jamais-dessinee', 'a-jour', 'perimee', 'introuvable', 'illisible'] as const).map(etatDeLaPlancheEcrit), ['Pas encore créée', 'À jour', 'À actualiser', 'Introuvable', 'Lecture impossible']);
  assert.deepEqual((['modifiee', 'a-mettre-a-jour', 'pas-encore', 'synchronisee'] as const).map(etatDeLaFicheEcrit), ['Modifiée dans Figma', 'À mettre à jour', 'Pas encore sur Figma', 'Synchronisée']);
});

test('[UI-24] le bilan accorde chaque compte, et la synchronisation se dit en durée relative', () => {
  assert.equal(bilanDeLEtat('synchronisee', 1), '1 synchronisée');
  assert.equal(bilanDeLEtat('synchronisee', 2), '2 synchronisées');
  assert.equal(bilanDeLEtat('modifiee', 2), '2 modifiées dans Figma');
  assert.equal(bilanDeLEtat('a-mettre-a-jour', 1), '1 à mettre à jour');
  assert.equal(bilanDeLEtat('pas-encore', 3), '3 pas encore sur Figma');
  assert.deepEqual([0, 59, 60, 3599, 3600, 7300].map(synchroniseIlYA), ['Synchronisé à l’instant', 'Synchronisé à l’instant', 'Synchronisé il y a 1 min', 'Synchronisé il y a 59 min', 'Synchronisé il y a 1 h', 'Synchronisé il y a 2 h']);
  assert.deepEqual([0, 1, 2].map(planchesDeLaPage), ['', '1 planche', '2 planches']);
});

test('[UI-31] l’encart des couleurs à mettre à jour dit le singulier et le pluriel, et son bouton les compte', () => {
  assert.equal(titreDesCouleursAMettreAJour(1, 'Bleu'), '1 couleur de Bleu a changé dans le plugin.');
  assert.equal(titreDesCouleursAMettreAJour(2, 'Bleu'), '2 couleurs de Bleu ont changé dans le plugin.');
  assert.equal(texteDesCouleursAMettreAJour(1), 'Figma porte encore la couleur de la dernière écriture. La mise à jour la remplace par celle du plugin.');
  assert.equal(texteDesCouleursAMettreAJour(3), 'Figma porte encore les couleurs de la dernière écriture. La mise à jour les remplace par celles du plugin.');
  assert.equal(mettreAJourNCouleurs(1), 'Mettre à jour 1 couleur');
  assert.equal(mettreAJourNCouleurs(4), 'Mettre à jour 4 couleurs');
});

test('l’exception de Figma et l’exemple d’écart se lisent dans le détail, pas dans le message', () => {
  const interrompu = dessinInterrompu('Bleu', 'in set_characters: font not loaded');
  assert.ok(!interrompu.quoi.includes('set_characters'));
  assert.equal(interrompu.detail, 'Détail de l’erreur : in set_characters: font not loaded');
  const ecart = ecartDePeinture('Bleu', [{ nom: 'soft/light/50', apercu: null, peint: '#FAF5F5' }]);
  assert.equal(ecart.quoi, '1 couleur ne correspond pas à l’aperçu.');
  assert.match(ecart.detail ?? '', /soft\/light\/50 : couleur absente dans l’aperçu, #FAF5F5 sur la planche/);
});

test('[UI-12] [DER-25] une carte repliée se résume par son état, sans valeurs, puis la synchronisation et les points à vérifier (recette v7)', () => {
  assert.equal(resumeDeLaDerive([], null, 0), 'Par défaut');
  assert.equal(resumeDeLaDerive([], true, 0), 'Par défaut · synchronisé');
  assert.equal(resumeDeLaDerive(['teinte', 'clarte'], false, 0), 'Modifié : teinte, luminosité · désynchronisé');
  assert.equal(resumeDeLaDerive(['saturation'], true, 1), 'Modifié : saturation · synchronisé · 1 point à vérifier');
});

test('[UI-38] le résumé du Réglage global dit « Par défaut », ou nomme les réglages modifiés, sans valeurs', () => {
  const soft = { grandeur: 'teinte', profil: 'soft' } as const;
  const vivid = { grandeur: 'luminosite', profil: 'vivid' } as const;
  assert.equal(resumeDesReglages([], 0), 'Par défaut');
  assert.equal(resumeDesReglages([soft, vivid], 0), 'Modifié : teinte de Soft, luminosité de Vivid');
  assert.equal(resumeDesReglages([{ grandeur: 'teinte', profil: null }, { grandeur: 'luminosite', profil: null }], 2), 'Modifié : teinte, luminosité · 2 points à vérifier');
  assert.equal(anglais.resumeDesReglages([], 0), 'Default');
  assert.equal(anglais.resumeDesReglages([soft, vivid], 1), 'Changed: Soft hue, Vivid lightness · 1 point to check');
});

test('[UI-09] le résultat d’un profil se lit en signe et en mots', () => {
  assert.equal(resultatDuProfil('soft', 0), 'Soft ✓');
  assert.equal(resultatDuProfil('vivid', 2), 'Vivid ✗ 2');
  assert.equal(resultatDuProfilEnMots('vivid', 1), 'Vivid : 1 garantie manquée');
  assert.equal(resultatDuProfilEnMots('soft', 0), 'Soft : toutes les garanties sont respectées');
  assert.equal(TEXTES_DES_GARANTIES.noteDuTexteDesBoutons('light', 'blanc'), ' suit le réglage « Texte des boutons » du thème Light : blanc.');
  assert.equal(TEXTES_DES_GARANTIES.filet(300), ' 300 · filet, sans minimum de contraste');
});

test('[UI-09] les garanties 8 et 9 ont leur libellé, dans les deux langues', () => {
  assert.equal(TEXTES_DES_GARANTIES.texteALAppui, 'Texte des fonds teintés à l’appui');
  assert.equal(TEXTES_DES_GARANTIES.texteDeLaPageSurUnFondTeinte, 'Texte de la page sur un fond teinté');
  assert.equal(anglais.TEXTES_DES_GARANTIES.texteALAppui, 'Tinted fill text, pressed');
  assert.equal(anglais.TEXTES_DES_GARANTIES.texteDeLaPageSurUnFondTeinte, 'Page text on a tinted fill');
  assert.deepEqual(Object.keys(TEXTES_DES_GARANTIES.colonnes), ['page', 'carte', 'subtle', 'default', 'hover', 'pressed']);
  assert.deepEqual(Object.keys(anglais.TEXTES_DES_GARANTIES.colonnes), ['page', 'carte', 'subtle', 'default', 'hover', 'pressed']);
  for (const catalogue of [francais, anglais]) {
    assert.ok(catalogue.LIBELLE_DE_LA_VARIABLE['surface/subtle'] && catalogue.LIBELLE_DE_LA_VARIABLE['surface/divider'], 'le lexique du kit nomme les deux variables');
    assert.ok(catalogue.TEXTES_DE_L_APERCU.noms.leger, 'le nom sous le code de surface/subtle');
  }
});

test('V12.2 : l’écart d’import nomme les valeurs modifiées, la nature de l’effet et la conséquence sur la planche', () => {
  assert.equal(ligneDesValeurs([{ nom: 'Bleu', champs: ['reference', 'base'] }]), 'Palette à modifier : Bleu (couleur de référence, palette de base).');
  assert.deepEqual(lignesDeNature({ couleurs: false, minimums: true, detection: false }), ['Contrastes minimums : les garanties peuvent changer, et un autre minimum du texte change les nuances de texte.']);
  assert.equal(consequenceSurLaPlanche([], []), 'Sur la planche : aucun cadre à jour n’est touché.');
  assert.equal(consequenceSurLaPlanche(['Marine', 'Vert'], ['Ambre']), 'Sur la planche : 2 cadres passeront « À actualiser » (Marine, Vert) ; 1 cadre restera sans palette (Ambre).');
});

test('Z5.1 [UI-17] : sous le code, les garanties manquées se comptent, au singulier pour une, et les deux thèmes ensemble ; le ✗ est l’icône de la ligne fixe', () => {
  assert.equal(garantiesManqueesDeLaReference({ light: 2, dark: 0 }), '2 garanties manquées en Thème Light');
  assert.equal(garantiesManqueesDeLaReference({ light: 0, dark: 1 }), '1 garantie manquée en Thème Dark');
  assert.equal(garantiesManqueesDeLaReference({ light: 2, dark: 1 }), '3 garanties manquées en Thème Light et en Thème Dark');
});

test('[UI-10] I5 : la case tiretée est solid/foreground, le texte des boutons, et n’est plus décrite comme le fond', () => {
  assert.equal(francais.TEXTES_DU_NUANCIER.etiquetteDuTexteDesBoutons('#FFFFFF'), 'solid/foreground, texte des boutons, couleur #FFFFFF');
  assert.equal(anglais.TEXTES_DU_NUANCIER.etiquetteDuTexteDesBoutons('#000000'), 'solid/foreground, button text, colour #000000');
  assert.equal(francais.TEXTES_DU_DETAIL.texteDesBoutons('dark', 'noir', 700, 900), 'Texte des boutons du thème Dark : noir pur. Il se pose sur solid/default, solid/hover et solid/pressed, nuances 700 à 900.');
  assert.equal(anglais.TEXTES_DU_DETAIL.texteDesBoutons('light', 'noir', 500, 700), 'Button text, Light theme: pure black. It sits on solid/default, solid/hover and solid/pressed, shades 500 to 700.');
  assert.equal(francais.TEXTES_DU_DETAIL.fondDuTheme, 'Fond de la page');
  assert.equal(anglais.TEXTES_DU_DETAIL.fondDuTheme, 'Page background');
  for (const catalogue of [francais, anglais]) {
    assert.ok(!('NOM_DU_ROLE' in catalogue) && !('NOM_DE_L_EMPLOI' in catalogue) && !('NOM_DE_L_ETAT' in catalogue), 'le lexique des variables remplace celui des emplois');
    assert.ok(!('titreDuFond' in catalogue.TEXTES_DU_DETAIL) && !('fondDePage' in catalogue.TEXTES_DU_DETAIL));
  }
});

test('[ENT-12] I1 : la modale « Ajuster la référence » nomme la variable manquée par son libellé, puis son code', () => {
  assert.equal(
    francais.pourquoiAjuster([{ mode: 'light', variable: 'page/foreground' }, { mode: 'dark', variable: 'solid/foreground' }]),
    'La palette utilise votre couleur telle quelle. En Thème Light, elle est trop claire pour « texte coloré » (page/foreground). En Thème Dark, elle est trop sombre pour « texte des boutons » (solid/foreground).',
  );
  assert.equal(
    anglais.pourquoiAjuster([{ mode: 'light', variable: 'page/foreground' }]),
    'The palette uses your colour as it is. In the Light theme, it is too light for “colored text” (page/foreground).',
  );
});

test('[DER-22] la butée nomme les deux variables que la garantie oppose, sans numéro de garantie', () => {
  const recette = recetteParDefaut();
  const bleu = nouvellePalette(recette, 'p-0000000a', '#1E6FD9', 2)!;
  const promesses = verifierPromesses({ ...recette, palettes: [bleu] }, bleu);
  const pourPage = promesses.find((promesse) => promesse.garantie.numero === 5 && promesse.mode === 'light' && promesse.profil === 'vivid')!;
  const pourSurface = promesses.find((promesse) => promesse.garantie.numero === 3 && promesse.mode === 'dark' && promesse.profil === 'soft' && promesse.second.nature === 'cran' && promesse.second.cran === 300)!;
  const butee = (catalogue: Catalogue, promesse: Promesse) => catalogue.buteeDuColorShift('clarte', 'clair', 0.04, { nature: 'promesse', promesse });
  assert.match(butee(francais, pourPage), /Au-delà, page\/foreground sur elevation\/page \(Vivid, Light\) tomberait à \d+,\d\d:1, sous 4,5:1\.$/);
  assert.match(butee(francais, pourSurface), /Au-delà, surface\/foreground sur surface\/hover \(Soft, Dark\) tomberait à /);
  assert.match(butee(anglais, pourSurface), /Beyond it, surface\/foreground on surface\/hover \(Soft, Dark\) would drop to \d+\.\d\d:1, below 4\.5:1\.$/);
});
