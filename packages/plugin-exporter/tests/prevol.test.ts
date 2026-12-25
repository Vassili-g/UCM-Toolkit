
/**
 * Le verdict du pré-vol.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { verdictDePrevol } from '../src/prevol';

test('un contenu identique ne propose aucune action', () => {
  const verdict = verdictDePrevol({
    code: 'identique',
    genre: 'component',
    ou: 'branche main',
  });
  assert.equal(verdict.action, null);
  assert.match(verdict.texte, /branche main/);
  assert.match(verdict.texte, /Rien à publier/);
});

test('un contenu à publier propose la publication, et dit où', () => {
  const verdict = verdictDePrevol({
    code: 'a-publier',
    genre: 'component',
    chemin: 'src/components/Button/Button.contract.json',
  });
  assert.equal(verdict.action, 'Publier le composant');
  assert.match(verdict.texte, /src\/components\/Button\/Button\.contract\.json/);
});

test('la publication nomme ce qu’elle publie, et distingue les deux commandes', () => {
  const contrat = verdictDePrevol({ code: 'a-publier', genre: 'component', chemin: 'x' });
  const tokens = verdictDePrevol({ code: 'a-publier', genre: 'tokens', chemin: 'y' });

  assert.equal(contrat.action, 'Publier le composant');
  assert.equal(tokens.action, 'Publier les tokens');
  assert.notEqual(contrat.action, tokens.action);
});

test('sans repository, l’action est le téléchargement, et elle nomme l’artefact', () => {
  const contrat = verdictDePrevol({ code: 'sans-depot', genre: 'component' });
  const tokens = verdictDePrevol({ code: 'sans-depot', genre: 'tokens' });

  assert.equal(contrat.action, 'Télécharger le contrat');
  assert.equal(tokens.action, 'Télécharger les tokens');
  assert.match(contrat.texte, /Le contrat sera téléchargé sur votre poste\.$/);
  assert.match(tokens.texte, /Les tokens seront téléchargés sur votre poste\.$/);
});

test('seul le verdict « identique » se passe d’action', () => {
  const codes = ['a-publier', 'identique', 'sans-depot'] as const;
  for (const code of codes) {
    const { action } = verdictDePrevol({ code, genre: 'tokens', chemin: 'x', ou: 'y' });
    assert.equal(action === null, code === 'identique', code);
  }
});

/**
 * L'état du verdict suit la consigne sur les tokens : la galerie et le routeur
 * l'étalent sans recopier la condition.
 */
test('le verdict passe en warning quand il porte une consigne sur les tokens', () => {
  const composant = (tokens: 'fusionnes' | 'en-attente' | 'absents' | null) =>
    verdictDePrevol({ code: 'a-publier', genre: 'component', chemin: 'x', tokens });

  assert.equal(composant('absents').etat, 'warning');
  assert.equal(composant('en-attente').etat, 'warning');
  assert.equal(composant('fusionnes').etat, '');
  assert.equal(composant(null).etat, '');
  assert.equal(
    verdictDePrevol({ code: 'a-publier', genre: 'tokens', chemin: 'x', tokens: 'absents' }).etat,
    '',
  );
  for (const code of ['a-publier', 'identique', 'sans-depot'] as const) {
    assert.equal(verdictDePrevol({ code, genre: 'component', chemin: 'x', ou: 'y' }).etat, '', code);
  }
});

test('le verdict à publier nomme le dépôt de destination avant le chemin', () => {
  const { texte } = verdictDePrevol({
    code: 'a-publier',
    genre: 'component',
    chemin: 'src/components/Button/Button.contract.json',
    source: 'ucm.config.json',
    nom: 'design-system-v3',
  });
  assert.equal(texte, 'Prêt à publier dans design-system-v3 : src/components/Button/Button.contract.json (d’après ucm.config.json).');
});
