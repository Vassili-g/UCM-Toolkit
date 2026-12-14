/**
 * Le DOM de l'interface et ses feuilles de style doivent parler des mêmes classes.
 *
 * **Ce test existe parce que les deux avaient déjà divergé, dans les deux
 * sens.** `styles.css` portait une règle `.config-title-row` qu'aucun élément
 * ne recevait plus ; à l'inverse, l'UI posait `space-y-1`, `log-panel`,
 * `btn-icon` et surtout `log-info` : cette dernière étant la classe censée
 * distinguer une note d'un avertissement, que rien ne stylisait. Une
 * distinction qu'on croit faire et qu'on ne fait pas est pire qu'une
 * distinction absente : elle se lit comme faite.
 *
 * La loi est celle du socle ; ce test lui donne les sources d'UCM Exporter, ses
 * feuilles et les valeurs de ses gabarits de classe. Les classes fabriquées par
 * gabarit (`btn-` et `log-`) ne sont pas énumérées ici : leurs valeurs sont
 * lues à leur source, pour qu'un niveau de journal ajouté à `LogLevel` réclame
 * sa règle du même geste.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';

import {
  classesSansRegle,
  classesPosees,
  classesDuLangage,
  couleursHorsDesRoles,
  feuilleDuSocle,
  reglesMortes,
  sourcesDuSocle,
  variantesDeBouton,
  type EntreesLoiDesStyles,
} from 'ucm-plugin-socle/lois/styles';

const racine = path.resolve(__dirname, '..');
const dossierUi = path.join(racine, 'src/ui');

function sourcesUi(): string {
  const fichiers = [
    path.join(dossierUi, 'index.ts'),
    path.join(dossierUi, 'textes.ts'),
    ...fs
      .readdirSync(path.join(dossierUi, 'components'))
      .map((nom) => path.join(dossierUi, 'components', nom)),
    ...sourcesDuSocle(),
  ];
  return fichiers.map((fichier) => fs.readFileSync(fichier, 'utf8')).join('\n');
}

/** Les littéraux d'une déclaration, lus au fichier qui la porte. */
function litterauxDe(motif: RegExp, quoi: string, fichier = 'src/messages.ts'): string[] {
  const source = fs.readFileSync(path.join(racine, fichier), 'utf8');
  const declaration = motif.exec(source);
  assert.ok(declaration, `${quoi} introuvable dans ${fichier}`);
  return [...declaration[1].matchAll(/'([^']+)'/g)].map((trouve) => trouve[1]);
}

const source = sourcesUi();

const ENTREES: EntreesLoiDesStyles = {
  source,
  /** Les deux feuilles, dans l'ordre où le build les concatène. */
  feuille: feuilleDuSocle() + fs.readFileSync(path.join(dossierUi, 'styles.css'), 'utf8'),
  valeursDeGabarit: {
    level: () => litterauxDe(/export type LogLevel =([^;]+);/, 'LogLevel'),
    niveau: () => litterauxDe(/export type LogLevel =([^;]+);/, 'LogLevel'),
    variant: () => variantesDeBouton(source),
    ton: () => litterauxDe(/ {2}ton:([^;]+);/, 'ResumeDepot.ton', 'src/connexion.ts'),
  },
  poseesParLHote: new Set(),
};

test('toute classe posée par l’interface a une règle dans les feuilles', () => {
  const sansRegle = classesSansRegle(ENTREES);
  assert.deepEqual(sansRegle, [], `Classes posées que rien ne stylise : ${sansRegle.join(', ')}`);
});

test('toute classe stylisée est posée quelque part par l’interface', () => {
  const mortes = reglesMortes(ENTREES);
  assert.deepEqual(mortes, [], `Règles visant une classe que rien ne pose : ${mortes.join(', ')}`);
});

test('la feuille n’écrit aucune couleur en dur hors de ses rôles', () => {
  const couleurs = couleursHorsDesRoles(ENTREES.feuille);
  assert.deepEqual(couleurs, [], `Couleurs en dur hors du bloc de rôles : ${couleurs.join(', ')}`);
});

test('les classes propres à l’Exporter restent hors du langage partagé', () => {
  const propres = [path.join(dossierUi, 'index.ts'), ...fs.readdirSync(path.join(dossierUi, 'components'))
    .map((nom) => path.join(dossierUi, 'components', nom))]
    .map((fichier) => fs.readFileSync(fichier, 'utf8')).join('\n');
  const reservees = new Set([
    ...classesDuLangage(),
    'bascule', 'bascule-choix', 'carte', 'pastille', 'tete', 'case', 'tete-bouton',
    'pile', 'droite', 'rang', 'ecartee', 'bande-element', 'tenue', 'sommaire-elements',
    'puce-element', 'vc-vide', 'jauge',
  ]);
  const collisions = [...classesPosees({ ...ENTREES, source: propres })].filter((classe) => reservees.has(classe));
  assert.deepEqual(collisions, []);
});

test('le formulaire du tiroir reste sans cadre au repos et au survol, la carte de gestion garde son cadre', async () => {
  const navigateur = await chromium.launch({ headless: true });
  try {
    const page = await navigateur.newPage();
    await page.setContent('<div class="carte-depot">Dépôt</div><div class="carte-depot carte-depot-formulaire">Formulaire</div>');
    await page.addStyleTag({ content: ENTREES.feuille });
    const formulaire = page.locator('.carte-depot-formulaire');
    const lireStyle = () => formulaire.evaluate(element => {
      const style = getComputedStyle(element);
      return { bordure: style.borderTopWidth, fond: style.backgroundColor, ombre: style.boxShadow, espace: style.paddingTop };
    });
    const attendu = { bordure: '0px', fond: 'rgba(0, 0, 0, 0)', ombre: 'none', espace: '0px' };
    assert.deepEqual(await lireStyle(), attendu);
    await formulaire.hover();
    assert.deepEqual(await lireStyle(), attendu);
    assert.equal(await page.locator('.carte-depot').first().evaluate(element => getComputedStyle(element).borderTopWidth), '1px');
  } finally {
    await navigateur.close();
  }
});

// [P49, 4.14] Valeurs de la maquette validée que la revue de conformité a trouvées absentes de la galerie.

test('la bande des changements tient son titre sur une ligne en 600, son compte à 11 px en 600, et la bande tenue garde ses règles', async () => {
  const navigateur = await chromium.launch({ headless: true });
  try {
    const page = await navigateur.newPage();
    await page.setContent('<div class="chg-section"><button class="bande-element"><span class="titre">Titre</span><span class="nombre">56</span></button></div>'
      + '<div class="chg-section"><button class="bande-element tenue"><span class="titre">Rien</span></button></div>');
    await page.addStyleTag({ content: ENTREES.feuille });
    const lire = (selecteur: string) => page.locator(selecteur).evaluate((element) => {
      const style = getComputedStyle(element);
      return { poids: style.fontWeight, taille: style.fontSize, blanc: style.whiteSpace, coupe: style.textOverflow };
    });
    assert.deepEqual(await lire('.chg-section:first-child .titre'), { poids: '600', taille: '13px', blanc: 'nowrap', coupe: 'ellipsis' });
    assert.deepEqual(await lire('.chg-section:first-child .nombre'), { poids: '600', taille: '11px', blanc: 'normal', coupe: 'clip' });
    assert.equal((await lire('.chg-section:last-child .titre')).poids, '500');
  } finally {
    await navigateur.close();
  }
});

test('la liste des destinations espace ses options de 12 px, ses filets de 8 px, et ses actions prennent toute la largeur', async () => {
  const navigateur = await chromium.launch({ headless: true });
  try {
    const page = await navigateur.newPage({ viewport: { width: 520, height: 600 } });
    await page.setContent('<div style="width:400px"><div class="destinations-du-tiroir">'
      + '<button class="option-de-destination">A</button><button class="option-de-destination">B</button><hr class="filet-du-tiroir">'
      + '<button class="option-de-destination">C</button><hr class="filet-du-tiroir">'
      + '<div class="actions-du-tiroir"><button class="btn btn-texte action-du-tiroir">Ajouter</button></div></div></div>');
    await page.addStyleTag({ content: ENTREES.feuille });
    const boites = await page.locator('.destinations-du-tiroir > *, .action-du-tiroir').evaluateAll((elements) => elements.map((element) => {
      const { top, bottom, width } = element.getBoundingClientRect();
      return { top, bottom, width };
    }));
    const [a, b, filet, c, , actions, action] = boites;
    assert.equal(b.top - a.bottom, 12, 'deux options sont à 12 px (écart serré et marge entre options)');
    assert.equal(filet.top - b.bottom, 4 + 8, 'le filet suit son option à l’écart serré plus sa marge');
    assert.equal(c.top - filet.bottom, 4 + 8);
    assert.equal(action.width, actions.width);
  } finally {
    await navigateur.close();
  }
});

test('les cinq filtres des changements tiennent sur une ligne à la largeur minimale de 520 px', async () => {
  const navigateur = await chromium.launch({ headless: true });
  try {
    const page = await navigateur.newPage({ viewport: { width: 520, height: 900 } });
    const filtres = [['Tout', 56], ['Modifiées', 6], ['Renommées', 1], ['Nouvelles', 3], ['Retirées', 46]]
      .map(([nom, compte]) => `<button class="puce-element"><span>${nom}</span><span class="nombre">${compte}</span></button>`).join('');
    await page.setContent(`<div class="feuille-voile feuille-voile-haut"><section class="feuille"><div class="feuille-corps"><div class="sommaire-elements">${filtres}</div></div></section></div>`);
    await page.addStyleTag({ content: ENTREES.feuille });
    const boite = await page.locator('.sommaire-elements').boundingBox();
    assert.ok(boite);
    const boutons = await page.locator('.puce-element').evaluateAll((elements) => elements.map((element) => {
      const { top, right, height } = element.getBoundingClientRect();
      return { top, right, height };
    }));
    assert.deepEqual(boutons.map(({ top }) => top), Array(5).fill(boutons[0].top));
    assert.ok(boutons.every(({ height, right }) => Math.abs(height - 28) < 0.1 && right <= boite.x + boite.width + 0.1), JSON.stringify({ boite, boutons }));
  } finally {
    await navigateur.close();
  }
});
