/** Les textes déjà posés restent lisibles après les changements de modèle de P22. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { generer, tirerSpec } from './generateur/generateur';
import { doubleDuDocument } from './generateur/double';
import { extractRules } from '../src/composant/contract/extractRules';
import { cibleCompacte, modeleDeRegles, reglesManquantes } from '../src/composant/template/modele';

// ac1f5384 change la comparaison des cibles ; c808c1a0 filtre la surface ;
// f6656417 ajoute description au modèle. Aucun ne versionne le texte existant.
for (const nom of ['Button', ' B u t t o n ', 'BUT_TON', 'But-ton']) {
  test(`un ancien component-name ${JSON.stringify(nom)} garde ses textes`, async (t) => {
    const doc = generer(4242, { ...tirerSpec(4242), nom: 'Button', construction: ['direct'], anatomie: ['texte'] });
    const champ = doc.noeuds.find((n) => n.name === 'component-name' && n.props.characters === 'Button')!;
    champ.props.characters = nom;
    const avant = JSON.stringify(doc);
    const double = doubleDuDocument(doc);
    const precedent = (globalThis as any).figma;
    t.after(() => { (globalThis as any).figma = precedent; });
    (globalThis as any).figma = double.figma;
    const lu = await extractRules(double.calque('jeu') as never, double.calque('page') as never);
    assert.equal(lu.sectionFound, true);
    assert.ok(Object.keys(lu.propDescriptions).length > 0);
    assert.ok(JSON.stringify(lu.propDescriptions).includes('Comportement de Button'));
    assert.equal(JSON.stringify(doc), avant);
    assert.ok(double.journal.every((appel) => /^(find|get|load|on|off)/.test(appel)));
  });
}

for (const cible of ['size.small', 'Size.Small', ' Size . Small ', 's_i-z e.small#1:2']) {
  test(`une cible ancienne ${JSON.stringify(cible)} ne crée pas une règle en double`, () => {
    const modele = modeleDeRegles('Button', { props: { size: { type: 'enum', values: ['small'] } } });
    assert.deepEqual(reglesManquantes(modele, new Set([cibleCompacte(cible)])).sections, []);
  });
}
