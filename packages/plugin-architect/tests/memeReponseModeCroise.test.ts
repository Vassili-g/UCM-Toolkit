/** « La même réponse » ne propose pas un composant dont la réponse nomme un autre dossier. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { lireLesCartesDAlias } from '../src/ui/structure/alias';
import { gesteDesMemesCas, lireLesMemesCas, reponseDonnee } from '../src/ui/structure/memeReponse';
import { brute, catalogueDe, deuxModes, regle } from './outils/cataloguesDAlias';
import { constatsDAlias, nomsDuCatalogue } from './outils/ecranDesAlias';

const DOSSIERS = [{ collection: 'Ambiance', dossier: 'comp' }];

test('« Relier à sombre » n’est pas proposé à un composant dont la réponse est « Relier à clair »', () => {
  const nuances = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k'];
  const catalogue = catalogueDe(
    ...nuances.flatMap((nuance, rang) => [brute(`clair/ton/${nuance}`, `#${(0x90 + rang * 8).toString(16)}b0f0`), brute(`sombre/ton/${nuance}`, `#0${rang.toString(16)}2040`)]),
    ...nuances.map((nuance) => deuxModes(`bloc/${nuance}`, `clair/ton/${nuance}`, `sombre/ton/${nuance}`)),
    deuxModes('comp/carte/bord', 'clair/ton/a', 'clair/ton/a'),
    deuxModes('comp/bouton/bord', 'sombre/ton/b', 'sombre/ton/b'),
  );
  const tous = lireLesCartesDAlias(constatsDAlias(catalogue, [regle], [], DOSSIERS), DOSSIERS, nomsDuCatalogue(catalogue));
  const carte = tous.find(({ composant }) => composant?.nom === 'carte')!;
  const bouton = tous.find(({ composant }) => composant?.nom === 'bouton')!;
  assert.ok(carte && bouton, 'deux cartes de composant');
  const [defautCarte] = carte.defauts;
  const [defautBouton] = bouton.defauts;
  const texte = (d: typeof defautCarte, id: string) => d.reponses.find((r) => r.id === id)!.texte.map((m) => ('texte' in m ? m.texte : '')).join('');
  assert.equal(texte(defautCarte, 'relier'), 'Relier à sombre');
  assert.equal(texte(defautBouton, 'relier'), 'Relier à clair');

  const donnee = reponseDonnee(carte, defautCarte, defautCarte.reponses.find(({ id }) => id === 'relier')!);
  assert.ok(donnee, 'la question de carte a un cas');
  const restantes = tous.filter((c) => c !== carte);
  const memes = lireLesMemesCas(donnee, restantes);
  if (memes !== null) {
    const geste = gesteDesMemesCas(memes);
    assert.fail(`bouton est proposé avec « ${donnee!.texte} » ; le geste écrit ${JSON.stringify(geste)}`);
  }
});
