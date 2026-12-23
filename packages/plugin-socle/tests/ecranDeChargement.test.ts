/**
 * L'écran de chargement commun : l'étape, son compte et sa jauge, la sortie, puis la feuille (délai, fondus, boucle, couleurs) et les
 * logos que ses rangs recolorent. Chaque plugin teste quand son écran cède.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test, { mock } from 'node:test';

import { createEcranDeChargement, DELAI_D_APPARITION_MS, DUREE_DU_FONDU_MS } from '../src/ui/EcranDeChargement';
import { comme, ElementDeTest, poserLeDom } from './aides/domDeTest';

poserLeDom();

const creer = () => createEcranDeChargement({ logo: '<svg></svg>', marque: 'architect', nomDeLaJauge: 'Avancement de la lecture' });

test('l’écran montre le logo seul avant la première étape', () => {
  const element = comme(creer().element);
  assert.equal(element.getAttribute('data-logo'), 'architect');
  assert.equal(comme(element.querySelector('.ecran-chargement-logo')).getAttribute('aria-hidden'), 'true');
  assert.equal(comme(element.querySelector('.ecran-chargement-suivi')).hidden, true);
});

test('une étape sans total fait aller et venir la jauge, une étape comptée la remplit', () => {
  const ecran = creer();
  const element = comme(ecran.element);
  const jauge = () => comme(element.querySelector('.jauge'));
  ecran.suivre({ texte: 'Lecture…', fait: 0, total: 0 });
  assert.equal(comme(element.querySelector('.ecran-chargement-suivi')).hidden, false);
  assert.equal(element.querySelector('.ecran-chargement-texte')?.textContent, 'Lecture…');
  assert.ok(jauge().classes.has('indeterminee'));
  const enMouvement = jauge();
  ecran.suivre({ texte: 'Lecture suivante…', fait: 0, total: 0 });
  assert.equal(jauge(), enMouvement, 'la même jauge continue : son mouvement ne repart pas');
  ecran.suivre({ texte: 'Lecture, 1 sur 4', fait: 1, total: 4 });
  assert.equal(jauge().getAttribute('aria-valuenow'), '0.25');
  assert.equal(jauge().getAttribute('aria-label'), 'Avancement de la lecture');
});

test('l’écran sort sans fondu avant son délai, par un fondu après, et une seule fois', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  try {
    for (const attente of [DELAI_D_APPARITION_MS - 1, DELAI_D_APPARITION_MS]) {
      const hote = new ElementDeTest('DIV');
      const ecran = creer();
      hote.append(ecran.element as unknown as ElementDeTest);
      mock.timers.tick(attente);
      ecran.terminer();
      ecran.terminer();
      assert.equal(hote.querySelector('.ecran-chargement') === null, attente < DELAI_D_APPARITION_MS);
      mock.timers.tick(DUREE_DU_FONDU_MS);
      assert.equal(hote.querySelector('.ecran-chargement'), null);
    }
  } finally {
    mock.timers.reset();
  }
});

/* ---------- La feuille ---------- */

const feuille = readFileSync(join(__dirname, '../src/ui/langage.css'), 'utf8');
const debut = feuille.indexOf("/* ---------- L'écran de chargement ---------- ".trimEnd());
const fin = feuille.indexOf('/* ---------- La carte de constat ----------');
assert.ok(debut > 0 && fin > debut, 'la section « L’écran de chargement » est dans la feuille');
const section = feuille.slice(debut, fin).replace(/\/\*[\s\S]*?\*\//g, '');
/** Les déclarations de toutes les règles de ce sélecteur, la première en tête. */
const regle = (selecteur: string) => {
  const litteral = selecteur.replace(/[.*+?^${}()|[\]\\]/g, (caractere) => `\\${caractere}`);
  const trouvees = [...section.matchAll(new RegExp(`(?:^|\\n)\\s*${litteral}\\s*\\{([^}]*)\\}`, 'g'))];
  assert.ok(trouvees.length > 0, `la règle ${selecteur} existe`);
  return trouvees.map((m) => m[1]).join('\n');
};

test('la feuille : l’écran apparaît par un fondu de 150 ms après 120 ms, et cède par un fondu de 150 ms', () => {
  assert.match(regle('.ecran-chargement'), /animation:\s*fondu 150ms ease-out 120ms both/);
  assert.match(regle('.ecran-chargement[data-fini]'), /animation:\s*ecran-chargement-sortie 150ms /);
  assert.equal(DELAI_D_APPARITION_MS, 120);
  assert.equal(DUREE_DU_FONDU_MS, 150);
});

test('la feuille : une boucle de 1,6 s, des grandes formes décalées de 0,2 s, les intérieures 0,1 s plus tard, un centre qui pulse', () => {
  assert.match(regle('.ecran-chargement path'), /animation:\s*ecran-faisceau 1\.6s [^;]*infinite/);
  const delai = (selecteur: string) => Number(regle(selecteur).match(/animation-delay:\s*([\d.]+)s/)?.[1]);
  assert.deepEqual([1, 2, 3].map((rang) => delai(`.ecran-chargement path:nth-of-type(${rang})`)), [0, 0.2, 0.4]);
  assert.deepEqual([4, 5, 6].map((rang) => delai(`[data-logo='exporter'] path:nth-of-type(${rang})`)), [0.1, 0.3, 0.5]);
  assert.ok(delai("[data-logo='exporter'] path:nth-of-type(7)") >= 0.5, 'le foyer pulse après la vague');
  assert.match(regle("[data-logo='exporter'] path:nth-of-type(7)"), /animation-name:\s*ecran-foyer[\s\S]*transform-origin:\s*70px 50px/);
  assert.match(regle("[data-logo='architect'] circle"), /animation:\s*ecran-foyer 1\.6s [^;]*0\.6s infinite[\s\S]*transform-origin:\s*50px 51px/);
  const image = (nom: string) => section.match(new RegExp(`@keyframes ${nom} \\{([\\s\\S]*?)\\n\\}`))![1];
  assert.match(image('ecran-faisceau'), /opacity:\s*0\.35[\s\S]*opacity:\s*1;/);
  assert.match(image('ecran-foyer'), /opacity:\s*0\.6; transform:\s*scale\(0\.9\)[\s\S]*opacity:\s*1; transform:\s*scale\(1\)/);
  for (const nom of ['ecran-faisceau', 'ecran-foyer']) assert.doesNotMatch(image(nom).replace(/opacity:[^;]*;|transform:[^;]*;/g, ''), /\w+\s*:/, 'seuls l’opacité et transform bougent');
});

test('la feuille : prefers-reduced-motion rend un logo entier, immobile, sans fondu de sortie', () => {
  const reduit = section.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*)\n\}\s*$/);
  assert.ok(reduit, 'le mouvement réduit a sa règle');
  assert.match(reduit[1], /\.ecran-chargement \{\s*animation: fondu 1ms linear 120ms both/);
  assert.match(reduit[1], /:is\(path:nth-of-type\(n\), circle\) \{\s*animation: none;\s*opacity: 1;\s*transform: none;/);
  assert.match(reduit[1], /\[data-fini\] \{\s*display: none/);
});

test('la feuille : aucune couleur en dur, chaque variable existe dans le socle ou le langage', () => {
  assert.doesNotMatch(section, /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\bcolor-mix\(/i);
  const couleurs = [...section.matchAll(/(?:fill|background|color):\s*([^;}]+);/g)].map((m) => m[1]);
  assert.ok(couleurs.length >= 11);
  for (const valeur of couleurs) assert.match(valeur, /^var\(--[a-z-]+\)$/);
  const sources = ['socle.css', 'langage.css'].map((nom) => readFileSync(join(__dirname, '../src/ui', nom), 'utf8')).join('\n');
  for (const [, nom] of section.matchAll(/var\((--[a-z-]+)\)/g)) assert.match(sources, new RegExp(`${nom}:`), nom);
});

test('les logos de la marque ont les formes que la feuille recolore par rang', () => {
  const logo = (nom: string) => readFileSync(join(__dirname, '../../../docs/marque/logos', nom), 'utf8');
  const exporter = logo('ucm-exporter.svg');
  const architect = logo('ucm-token-explorer.svg');
  assert.equal([...exporter.matchAll(/<path /g)].length, 7);
  assert.equal([...architect.matchAll(/<path /g)].length, 3);
  assert.match(architect, /<circle cx="50" cy="51"/);
  for (const svg of [exporter, architect]) assert.match(svg, /<g mask="url\(#decoupe\)"><rect /);
});
