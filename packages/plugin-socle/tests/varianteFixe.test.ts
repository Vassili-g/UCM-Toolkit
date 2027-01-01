/** La variante @fixed naît à Appliquer, après les relectures, et se retire sur une pose refusée. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ajouterLesRegles } from '../src/composant/template/ecriture';
import { resoudreLesSources } from '../src/composant/template/sources';
import { reglesManquantes, regleFixeDuBloc } from '../src/composant/template/modele';
import { CALQUES_DU_KIT_DE_REGLES } from '@ucm-kit/core/referentiel';
import { cleDeRegle } from '../src/composant/contract/rulesModel';
import { extractRules, releveVide } from '../src/composant/contract/extractRules';
import { atelierDeVarianteFixe } from './atelierDeVarianteFixe';

const modele = (...cibles: string[]): any => ({ nom: 'Astre', sections: [{ tag: 'fixed', elements: cibles.map((cible) => ({ genre: 'regle', tag: 'fixed', cible })) }] });
const installer = (t: any) => {
  const a = atelierDeVarianteFixe();
  const avant = (globalThis as any).figma;
  (globalThis as any).figma = a.api;
  t.after(() => { (globalThis as any).figma = avant; });
  return a;
};

test('résoudre trouve une variante fixed hors des exemples sans créer de variante', async (t) => {
  const a = installer(t);
  const fixed = a.variante('fixed', 180);
  const { sources } = await resoudreLesSources({ ...releveVide(), maitreLocal: a.maitre });
  assert.equal(sources?.regles.get('fixed'), fixed);
  assert.equal(sources?.sections.get('fixed'), a.section);
  assert.equal(a.copies(), 0);
});

test('deux règles créent une seule variante, sous les autres, dans la section default, sans changer les textes', async (t) => {
  const a = installer(t);
  a.poser('default', 'tone.doux');
  const hauteur = a.catalogue.height;
  const r = await ajouterLesRegles(a.conteneur, modele('signe-size', 'signe-glyph'), a.sources, () => {});
  assert.equal(r.regles, 2);
  assert.equal(a.copies(), 1);
  const fixed = a.catalogue.children.find((n: any) => n.name.includes('@fixed'));
  assert.ok(fixed);
  assert.equal(fixed.parent, a.catalogue);
  assert.equal(a.page.children.some((n: any) => n.name.includes('@fixed')), false, 'aucune copie ne reste sur la page');
  assert.equal(fixed.name, 'Kind=@fixed, Density=air');
  assert.equal(fixed.findOne((n: any) => n.name === '@fixed').characters, '@fixed');
  assert.equal(fixed.findOne((n: any) => n.name === 'content').characters, 'Écrivez dans « prop » le nom de la propriété qui reste toujours la même, par exemple icon-left-size.');
  assert.ok(fixed.y >= 160);
  assert.ok(a.catalogue.height > hauteur);
  assert.equal(a.conteneur.children[1].children.length, 1);
  const composant = a.node('COMPONENT', 'Astre'); a.page.appendChild(composant);
  const lues = await extractRules(composant);
  assert.deepEqual(lues.fixedProps, ['signeSize', 'signeGlyph']);
  assert.equal(lues.warnings.some((m: string) => /contradi/.test(m)), false);
  assert.equal(a.conteneur.findOne((n: any) => n.name === 'content').characters, 'Texte conservé');
});

for (const raison of ['distant', 'sans-default']) test(`un catalogue ${raison} ne reçoit aucune écriture`, async (t) => {
  const a = installer(t);
  if (raison === 'distant') a.catalogue.remote = true;
  else a.sources.regles.delete('default');
  await assert.rejects(ajouterLesRegles(a.conteneur, modele('signe-size'), a.sources, () => {}), /la library des règles n’a pas de variante @fixed/);
  assert.equal(a.copies(), 0);
  assert.equal(a.conteneur.children[1].children.length, 0);
});

test('une pose qui lève retire la variante créée et garde les anciennes règles', async (t) => {
  const a = installer(t);
  const initiale = a.poser('default', 'tone.doux');
  a.section.createInstance = () => { throw new Error('pose refusée'); };
  await assert.rejects(ajouterLesRegles(a.conteneur, modele('signe-size'), a.sources, () => {}), /pose refusée/);
  assert.equal(a.copies(), 1);
  assert.equal(a.catalogue.children.some((n: any) => n.name.includes('@fixed')), false);
  assert.equal(a.conteneur.children[1].children[0].children[0].children[0], initiale);
  assert.equal(initiale.findOne((n: any) => n.name === 'content').characters, 'Texte conservé');
});

test('une règle prop ou default de même cible ne masque pas une règle fixed manquante', () => {
  assert.equal(reglesManquantes(modele('signe-size'), new Set(['signesize'])).sections.length, 1);
  assert.equal(reglesManquantes(modele('signe-size'), new Set(['fixed:signeSize'])).sections.length, 0);
  assert.equal(reglesManquantes(modele('signe-size'), new Set(['fixed:signesize'])).sections.length, 1);
});

test('une variante fixed existante se réutilise sans clone et une section absente naît du maître default', async (t) => {
  const a = installer(t); a.variante('fixed', 180);
  await ajouterLesRegles(a.conteneur, modele('signe-size'), a.sources, () => {});
  assert.equal(a.copies(), 0);
  const nouvelle = a.conteneur.children[1].children[0];
  assert.equal(await nouvelle.getMainComponentAsync(), a.section);
  const { sources } = await resoudreLesSources({ ...releveVide(), maitreLocal: a.maitre });
  assert.ok(sources?.regles.get('fixed'));
});

test('une relecture qui change avant la création ne clone rien', async (t) => {
  const a = installer(t);
  await assert.rejects(ajouterLesRegles(a.conteneur, modele('signe-size'), a.sources, () => {}, () => { throw new Error('objet changé'); }), /objet changé/);
  assert.equal(a.copies(), 0);
});

test('la dernière garde qui lève garde l’ancienne section et retire la variante créée', async (t) => {
  const a = installer(t); const initiale = a.poser('default', 'tone.doux');
  let relectures = 0;
  await assert.rejects(ajouterLesRegles(a.conteneur, modele('signe-size'), a.sources, () => {}, () => {
    relectures += 1;
    if (relectures === 4) throw new Error('dernière garde refusée');
  }), /dernière garde refusée/);
  assert.equal(a.copies(), 1);
  assert.equal(a.catalogue.children.some((n: any) => n.name.includes('@fixed')), false);
  assert.equal(a.conteneur.children[1].children.length, 1);
  assert.equal(a.conteneur.findOne((n: any) => n.id === initiale.id), initiale);
});

test('seul l’axe qui porte le tag change de valeur ; deux axes possibles ne créent rien', async (t) => {
  const a = installer(t);
  a.defaut.name = 'Kind=@default, State=Default';
  await ajouterLesRegles(a.conteneur, modele('signe-size'), a.sources, () => {});
  assert.ok(a.catalogue.children.some((n: any) => n.name === 'Kind=@fixed, State=Default'));
  const b = installer(t);
  b.defaut.name = 'Kind=default, State=Default';
  await assert.rejects(ajouterLesRegles(b.conteneur, modele('signe-size'), b.sources, () => {}), /la library des règles n’a pas de variante @fixed/);
  assert.equal(b.copies(), 0);
});

const textes = (a: any): string[] => {
  const vus: string[] = [];
  const parcourir = (n: any) => {
    if (n.removed) return;
    if (n.type === 'TEXT' && n.name === 'prop') vus.push(n.characters);
    for (const enfant of n.children ?? []) parcourir(enfant);
  };
  parcourir(a.conteneur.children[1]);
  return vus;
};

test('prop et fixed ajoutés ensemble conservent tone.doux et ajoutent les deux règles', async (t) => {
  const a = installer(t);
  a.poser('default', 'tone.doux');
  const modele: any = { nom: 'Astre', sections: [
    { tag: 'prop', elements: [{ genre: 'regle', tag: 'prop', cible: 'tone.vif' }] },
    { tag: 'fixed', elements: [{ genre: 'regle', tag: 'fixed', cible: 'signe-size' }] },
  ] };
  let erreur: unknown = null;
  try {
    await ajouterLesRegles(a.conteneur, modele, a.sources, () => {});
  } catch (e) { erreur = e; }
  const restes = textes(a);
  assert.ok(restes.includes('tone.doux'), `tone.doux perdu ; erreur : ${erreur instanceof Error ? erreur.message : erreur} ; restes : ${JSON.stringify(restes)}`);
  assert.equal(erreur, null);
  assert.ok(restes.includes('tone.vif'));
  assert.ok(restes.includes('signe-size'));
});

test('regleFixeDuBloc reconnaît le calque de tag avec la tolérance de l’analyse (casse et espaces)', () => {
  const calque = (name: string, extra: object = {}): any => ({ name, type: 'FRAME', ...extra });
  const bloc = (tag: string): any => {
    const texte = calque(CALQUES_DU_KIT_DE_REGLES.cible, { type: 'TEXT', characters: 'Taille' });
    const regle: any = calque('regle', { id: 'r1', type: 'INSTANCE' });
    regle.findOne = (f: (n: any) => boolean) => [calque(tag), texte].find(f) ?? null;
    return { findOne: (f: (n: any) => boolean) => (f(regle) ? regle : null) };
  };
  for (const tag of ['@fixed', ' @FIXED ']) assert.ok(regleFixeDuBloc(bloc(tag), 'r1', cleDeRegle('Taille')), tag);
  assert.equal(regleFixeDuBloc(bloc('@default'), 'r1', cleDeRegle('Taille')), null);
});
