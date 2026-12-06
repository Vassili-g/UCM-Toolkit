/**
 * Un nom de layer s'écrit « ou » dans tout texte d'Architect : sans guillemets, un layer nommé « ou » se lit comme un mot de la phrase.
 * Le premier test lit des cartes réelles, le second refuse un gabarit de `src/ui/textes/` qui insère le nom sans l'aide `nomDeLayer`.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import type { Constat } from '../src/messages/commun';
import { poserLeDom } from './domDeTest';

poserLeDom();

import { carteDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { carteDeQuestion } from '../src/ui/questions/modele';
import { nomDeLayer } from '../src/ui/textes/commun';

const constat = (code: Constat['code'], faits: Constat['faits'], reste: Partial<Constat> = {}): Constat =>
  ({ id: code, code, type: 'verifier', famille: 'contraste', variants: [], layers: ['L1'], faits, ...reste } as Constat);

const CONTEXTE_DE_QUESTIONS = { composant: 'Boite', layers: new Map([['L1', 'ou']]), variants: [] } as never;
const CONTEXTE_A_FAIRE: ContexteDAFaire = { composant: 'Button', variants: [], layers: new Map([['L1', 'ou']]) };

test('l’aide écrit le nom entre guillemets français', () => {
  assert.equal(nomDeLayer('ou'), '« ou »');
});

test('la question C86 sur un layer « ou » le met entre guillemets, dans le titre, l’olive, le nom accessible et la ligne grise', () => {
  const carte = carteDeQuestion(
    constat('C86', { calque: 'ou', ancienne: 'Boite/Info/Colors/Text', token: 'Boite/Info/Colors/Text' }, { famille: 'structure', question: { id: 'q', candidats: [{ cle: 'k', nom: 'Boite/Info/Color/text' }] } } as never),
    CONTEXTE_DE_QUESTIONS,
  );
  assert.ok(carte);
  assert.equal(carte.titreEnTexte, 'Lier le layer « ou » à Info/Color/text ?');
  assert.ok(carte.titre.some((morceau) => typeof morceau === 'object' && 'olive' in morceau && morceau.olive === '« ou »'));
  assert.match(carte.meta, /^Layer « ou » lié à /);
  assert.equal(carte.reponseEnTexte({ apres: { nom: 'Boite/Info/Color/text' } } as never), '« ou » sera lié à `Info/Color/text`.');
});

test('la question C29 proche sur un layer « ou » met le nom entre guillemets dans le titre', () => {
  const carte = carteDeQuestion(
    constat('C29', { calque: 'ou', champ: 'width', valeur: 10, proche: 1 }, { famille: 'structure', question: { id: 'q', candidats: [{ cle: 'a', nom: 'Boite/Size/w-8', valeur: 8 }] } } as never),
    CONTEXTE_DE_QUESTIONS,
  );
  assert.ok(carte);
  assert.match(carte.titreEnTexte, /^Le width de « ou » vaut 10 px/);
});

test('la carte du texte trop petit et sa ligne de lieu nomment le layer entre guillemets', () => {
  const carte = carteDAFaire(constat('C49', { calque: 'ou', fontSize: 10, seuil: 12 }), CONTEXTE_A_FAIRE);
  assert.equal(carte.phrase, 'Le layer « ou » a un font size de 10 px. UCM recommande au moins 12 px.');
  const [composant, ...reste] = carte.lieu;
  assert.equal(typeof composant === 'object' && 'mention' in composant && composant.mention.sorte, 'composant', 'sans variants, le lieu cite le composant');
  assert.deepEqual(reste, [', ', 'layer « ou »']);
});

test('un libellé traduit en mot courant reste sans guillemets', () => {
  const carte = carteDAFaire(constat('C49', { calque: 'label', fontSize: 10, seuil: 12 }), CONTEXTE_A_FAIRE);
  assert.match(carte.phrase, /^Le libellé a un font size/);
});

test('aucun gabarit de src/ui/textes n’insère un nom de layer sans l’aide nomDeLayer', () => {
  const dossier = join(import.meta.dirname ?? __dirname, '..', 'src', 'ui', 'textes');
  const fautes: string[] = [];
  for (const fichier of readdirSync(dossier).filter((nom) => nom.endsWith('.ts'))) {
    readFileSync(join(dossier, fichier), 'utf8').split(/\r?\n/).forEach((ligne, rang) => {
      if (/\b[Ll]ayer\s+\$\{(?!nomDeLayer\()|\b[Ll]ayer\s+«\s*\$\{/.test(ligne)) {
        fautes.push(`${fichier}:${rang + 1} insère un nom de layer sans l’aide : écrire \`layer \${nomDeLayer(nom)}\` (src/ui/textes/commun.ts).`);
      }
    });
  }
  assert.deepEqual(fautes, []);
});
