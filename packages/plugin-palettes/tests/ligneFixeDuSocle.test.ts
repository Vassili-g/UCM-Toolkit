/**
 * [P49, 4.7] La forme d'une ligne fixe vit dans le socle, que Palettes et la zone de publication emploient toutes deux. Palettes rend
 * le même DOM et les mêmes règles qu'avant : les chaînes ci-dessous sont celles de `ligneFixe.ts` et de `styles.css` avant le
 * déplacement.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { feuilleDuLangage } from 'ucm-plugin-socle/lois/styles';
import { ElementDeTest, NoeudDeTest, poserLeDom, TexteDeTest } from '../../plugin-socle/tests/aides/domDeTest';
import { creerVuesLigneFixe } from '../src/ui/ligneFixe';
import { lireTexte, type Localisation, type Texte } from '../src/ui/localisation';

poserLeDom();
Object.assign(globalThis.document, { addEventListener() {}, body: new ElementDeTest('BODY') });
Object.assign(globalThis, { window: { addEventListener() {}, innerWidth: 380, innerHeight: 600 } });

const i18n = {
  lier(element: ElementDeTest, propriete: string, texte: Texte | null) {
    const valeur = texte === null ? '' : lireTexte(texte);
    if (propriete === 'textContent') element.textContent = valeur;
    else if (propriete === 'title') element.title = valeur;
    else element.setAttribute(propriete, valeur);
  },
} as unknown as Localisation;

/** Le DOM du faux navigateur en texte : balise, classes, attributs, champs posés par propriété, enfants. */
function serialiser(noeud: NoeudDeTest): string {
  if (noeud instanceof TexteDeTest) return noeud.data;
  if (!(noeud instanceof ElementDeTest)) return '';
  const champs = [
    noeud.type && `type=${noeud.type}`,
    noeud.title && `title=${noeud.title}`,
    noeud.disabled && 'disabled',
    noeud.hidden && 'hidden',
    ...Object.entries(noeud.dataset).map(([nom, valeur]) => `data-${nom}=${valeur}`),
    ...[...noeud.attributs].map(([nom, valeur]) => `${nom}=${valeur}`),
  ].filter(Boolean);
  const interieur = noeud.childNodes.map(serialiser).join('');
  return `<${noeud.tagName.toLowerCase()} class="${[...noeud.classes].join(' ')}" ${champs.join(' ')}>${interieur}</${noeud.tagName.toLowerCase()}>`;
}

const { createLigneFixe } = creerVuesLigneFixe(i18n);
function geste(): ElementDeTest {
  const bouton = new ElementDeTest('BUTTON');
  bouton.className = 'lien-de-constat';
  bouton.textContent = 'Reprendre';
  return bouton;
}

/** Le rendu de `ligneFixe.ts` avant le déplacement, pour un message de ton donné ; `{icone}` est l'icône du ton. */
const AVANT = {
  neutre: '<div class="ligne-fixe" data-ton=neutre><span class="ligne-fixe-icone" aria-hidden=true></span><button class="ligne-fixe-texte" type=button title=Message neutre aria-expanded=false aria-controls=bulle-de-ligne>Message neutre</button><span class="ligne-fixe-gestes" ></span></div>',
  avertissement: '<div class="ligne-fixe" data-ton=avertissement><span class="ligne-fixe-icone" aria-hidden=true><span class="ico ton-corriger" aria-hidden=true><svg class="" viewBox=0 0 12 12><path class="" d=M6 .6l5.6 10.4H.4z fill=currentColor></path><path class="" d=M6 4.2v3.3 stroke-width=1.4 style=stroke:var(--texte-sur-ton);fill:none></path><circle class="" cx=6 cy=9.1 r=.8 style=fill:var(--texte-sur-ton)></circle></svg></span></span><button class="ligne-fixe-texte" type=button title=Message avertissement aria-expanded=false aria-controls=bulle-de-ligne>Message avertissement</button><span class="ligne-fixe-gestes" ></span></div>',
  danger: '<div class="ligne-fixe" data-ton=danger><span class="ligne-fixe-icone" aria-hidden=true><span class="ico ton-bloquant" aria-hidden=true><svg class="" viewBox=0 0 12 12><path class="" d=M4 .5h4L11.5 4v4L8 11.5H4L.5 8V4z fill=currentColor></path><path class="" d=M3.3 6h5.4 stroke-width=1.6 style=stroke:var(--texte-sur-ton);fill:none></path></svg></span></span><button class="ligne-fixe-texte" type=button title=Message danger aria-expanded=false aria-controls=bulle-de-ligne>Message danger</button><span class="ligne-fixe-gestes" ><button class="lien-de-constat" >Reprendre</button></span></div>',
  butee: '<div class="ligne-fixe" data-ton=butee><span class="ligne-fixe-icone" aria-hidden=true><svg class="" viewBox=0 0 16 16 width=12 height=12 fill=none stroke=currentColor stroke-width=1.4 stroke-linecap=round stroke-linejoin=round aria-hidden=true><path class="" d=M2.5 8h9M12.5 3.5v9></path></svg></span><button class="ligne-fixe-texte" type=button title=Message butee aria-expanded=false aria-controls=bulle-de-ligne>Message butee</button><span class="ligne-fixe-gestes" ></span></div>',
  vide: '<div class="ligne-fixe" data-ton=neutre><span class="ligne-fixe-icone" aria-hidden=true></span><button class="ligne-fixe-texte" type=button disabled aria-expanded=false aria-controls=bulle-de-ligne></button><span class="ligne-fixe-gestes" ></span></div>',
};

test('Palettes rend la même ligne fixe qu’avant le déplacement dans le socle, pour chaque ton, avec ou sans geste', () => {
  const rendus: Record<string, string> = {};
  for (const ton of ['neutre', 'avertissement', 'danger', 'butee'] as const) {
    const ligne = createLigneFixe();
    ligne.poser(`Message ${ton}`, ton, ton === 'danger' ? [geste() as unknown as HTMLElement] : []);
    rendus[ton] = serialiser(ligne.element as unknown as NoeudDeTest);
  }
  const vide = createLigneFixe();
  vide.poser('');
  rendus.vide = serialiser(vide.element as unknown as NoeudDeTest);
  assert.deepEqual(rendus, AVANT);
});

/** Les règles de `styles.css` avant le déplacement : sélecteurs, puis déclarations. */
const REGLES_D_AVANT: ReadonlyArray<readonly [readonly string[], string]> = [
  [['.ligne-fixe'], 'display: flex; min-width: 0; height: 24px; align-items: center; gap: var(--espace-serre); color: var(--texte-second)'],
  [[".ligne-fixe[data-ton='avertissement']", ".ligne-fixe[data-ton='danger']"], 'padding: 0 var(--espace-controle); border-radius: var(--rayon)'],
  [[".ligne-fixe[data-ton='avertissement']"], 'background: var(--fond-avertissement); color: var(--texte-avertissement)'],
  [[".ligne-fixe[data-ton='danger']"], 'background: var(--fond-danger); color: var(--texte-danger)'],
  [[".ligne-fixe[data-ton='butee']"], 'color: var(--texte)'],
  [['.ligne-fixe-icone'], 'display: inline-flex; flex: 0 0 auto; align-items: center'],
  [['.ligne-fixe-icone:empty', '.ligne-fixe-gestes:empty'], 'display: none'],
  [['.ligne-fixe-texte'], 'min-width: 24px; height: 24px; flex: 0 1 auto; padding: 0; overflow: hidden; border: 0; background: none; color: inherit; cursor: pointer; font: inherit; line-height: 24px; text-align: left; text-overflow: ellipsis; white-space: nowrap'],
  [['.ligne-fixe-texte:disabled'], 'cursor: default'],
  [['.ligne-fixe-texte:focus-visible'], 'outline: 2px solid var(--bordure-marque); outline-offset: -2px'],
  [['.ligne-fixe-gestes'], 'display: flex; min-width: 0; flex: 0 1 auto; gap: var(--espace-controle); overflow: hidden'],
  [['.ligne-fixe-gestes > *'], 'min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap'],
];

/** Les règles d'une feuille hors commentaires : sélecteurs séparés, déclarations normalisées. */
function reglesDe(feuille: string): Array<{ selecteurs: string[]; declarations: string }> {
  const sansCommentaires = feuille.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...sansCommentaires.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selecteurs, declarations]) => ({
    selecteurs: selecteurs.split(',').map((selecteur) => selecteur.trim().replace(/\s+/g, ' ')),
    declarations: declarations.split(';').map((declaration) => declaration.trim().replace(/\s+/g, ' ')).filter(Boolean).join('; '),
  }));
}

test('les règles de la ligne fixe sont dans le langage du socle avec leurs déclarations d’avant, et plus dans la feuille de Palettes', () => {
  const langage = reglesDe(feuilleDuLangage());
  for (const [selecteurs, declarations] of REGLES_D_AVANT) {
    const trouvee = langage.some((regle) => selecteurs.every((selecteur) => regle.selecteurs.includes(selecteur)) && regle.declarations === declarations);
    assert.ok(trouvee, `${selecteurs.join(', ')} { ${declarations} }`);
  }
  const palettes = reglesDe(fs.readFileSync(path.resolve(__dirname, '..', 'src', 'ui', 'styles.css'), 'utf8'));
  assert.deepEqual(palettes.filter((regle) => regle.selecteurs.some((selecteur) => selecteur.startsWith('.ligne-fixe'))), []);
});
