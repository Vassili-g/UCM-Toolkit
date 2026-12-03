/** Écriture puis lecture des règles sur un arbre mutable propre à ces cas. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { creerLesRegles, ajouterLesRegles } from '../src/composant/template/ecriture';
import { modeleDeRegles } from '../src/composant/template/modele';
import { extractRules } from '../src/composant/contract/extractRules';
import { offreDeCreation } from '../src/composant/template/sources';
import type { SourcesDeCreation } from '../src/composant/template/sources';
import type { ModeleDeRegles } from '../src/composant/template/modele';

function atelier(t: any) {
  let numero = 0;
  const registre = new Map<string, any>();
  const fabriquer = (type: string, name: string, children: any[] = [], extra: any = {}): any => {
    const n: any = { id: `regles-${++numero}`, type, name, children, visible: true, locked: false, ...extra };
    registre.set(n.id, n);
    n.findAll = (predicat: (n: any) => boolean) => children.flatMap((c) => [...(predicat(c) ? [c] : []), ...c.findAll(predicat)]);
    n.findOne = (predicat: (n: any) => boolean) => n.findAll(predicat)[0] ?? null;
    n.appendChild = (c: any) => { c.remove(); children.push(c); c.parent = n; c.removed = false; };
    n.insertChild = (i: number, c: any) => { c.remove(); children.splice(i, 0, c); c.parent = n; c.removed = false; };
    n.remove = () => { const fratrie = n.parent?.children; if (fratrie?.includes(n)) fratrie.splice(fratrie.indexOf(n), 1); n.parent = null; n.removed = true; };
    for (const c of children) c.parent = n;
    return n;
  };
  const texte = (nom: string, valeur: string) => fabriquer('TEXT', nom, [], {
    characters: valeur, hasMissingFont: false, fontName: { family: 'Inter', style: 'Regular' },
    getRangeAllFontNames: () => [{ family: 'Inter', style: 'Regular' }],
  });
  const page = fabriquer('PAGE', 'Atelier');
  const copier = (n: any): any => fabriquer(n.type, n.name, n.children.map(copier), n.type === 'TEXT' ? {
    characters: n.characters, hasMissingFont: false, fontName: n.fontName, getRangeAllFontNames: n.getRangeAllFontNames,
  } : {});
  const maitre = (nom: string, enfants: any[]) => {
    const m = fabriquer('COMPONENT', nom, enfants);
    m.createInstance = () => {
      const instance = fabriquer('INSTANCE', m.name, m.children.map(copier), { getMainComponentAsync: async () => m, componentProperties: {} });
      page.appendChild(instance);
      return instance;
    };
    return m;
  };
  const regle = maitre('Type=@prop', [texte('@prop', '@prop'), texte('prop', '[À compléter]'), texte('content', '[À compléter]')]);
  regle.parent = fabriquer('COMPONENT_SET', '.ruleItem', [regle]);
  const section = maitre('Section=props', [fabriquer('SLOT', 'Rules-Wrapper')]);
  const conteneur = maitre('.componentRules', [texte('component-name', '[À compléter]'), fabriquer('SLOT', 'Sections-Wrapper')]);
  const composant = fabriquer('COMPONENT_SET', '.Lanterne', [], { absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 100 } });
  page.appendChild(composant);
  const avant = (globalThis as any).figma;
  const figma = { currentPage: page, root: fabriquer('DOCUMENT', 'Document', [page]), mixed: Symbol('mixed'), loadFontAsync: async () => {}, getNodeByIdAsync: async (id: string) => registre.get(id) ?? null };
  (globalThis as any).figma = figma;
  t.after(() => { (globalThis as any).figma = avant; });
  const sources = { maitre: conteneur, aRemplir: null, sections: new Map([['prop', section]]), regles: new Map([['prop', regle]]), separateur: null } as SourcesDeCreation;
  const modele: ModeleDeRegles = { nom: composant.name, sections: [{ tag: 'prop', elements: [
    { genre: 'regle', tag: 'prop', cible: 'tone.doux', description: 'Pour les avis ordinaires.' },
    { genre: 'regle', tag: 'prop', cible: 'tone.fort', description: 'Pour les avis urgents.' },
  ] }] };
  const creer = () => creerLesRegles(composant, modele, sources, () => {});
  return { page, composant, sources, modele, creer, figma };
}

test('les cibles et descriptions écrites se relisent sans perte', async (t) => {
  const m = atelier(t); await m.creer();
  const lu = await extractRules(m.composant);
  assert.equal(lu.propDescriptions.tone?.doux, 'Pour les avis ordinaires.');
  assert.equal(lu.propDescriptions.tone?.fort, 'Pour les avis urgents.');
  assert.equal(offreDeCreation(lu.releve), null);
});

test('une seconde création est retirée de l’offre après lecture', async (t) => {
  const m = atelier(t); await m.creer();
  for (let i = 0; i < 2; i++) assert.equal(offreDeCreation((await extractRules(m.composant)).releve), null);
  assert.equal(m.page.children.filter((n: any) => n.name === '.componentRules').length, 1);
});

for (const etat of ['visible', 'locked', 'remote']) {
  test(`le conteneur ${etat} conserve ses textes rédigés`, async (t) => {
    const m = atelier(t); const { conteneur } = await m.creer();
    (conteneur as any)[etat] = etat !== 'visible';
    if (etat === 'remote') (m.sources.maitre as any).remote = true;
    const lu = await extractRules(m.composant);
    assert.equal(lu.propDescriptions.tone?.doux, 'Pour les avis ordinaires.');
  });
}

for (const valeur of ['', 'tone.inconnu', 'tone.doux']) {
  test(`une cible retouchée (${valeur || 'vide'}) se relit sans exception`, async (t) => {
    const m = atelier(t); const { conteneur } = await m.creer();
    const cibles = conteneur.findAll((n: any) => n.type === 'TEXT' && n.name === 'prop');
    (cibles[1] as any).characters = valeur;
    const lu = await extractRules(m.composant);
    assert.ok(lu.releve.conteneurDuComposant);
    assert.equal(lu.propDescriptions.tone?.fort, undefined);
  });
}

test('un renommage exige de renommer aussi le bloc de règles', async (t) => {
  const m = atelier(t); const { conteneur } = await m.creer();
  m.composant.name = '.Flambeau';
  assert.equal((await extractRules(m.composant)).releve.conteneurDuComposant, false);
  (conteneur.findOne((n: any) => n.name === 'component-name') as TextNode).characters = '.Flambeau';
  assert.equal(offreDeCreation((await extractRules(m.composant)).releve), null);
});

test('un variant supprimé ne supprime pas le texte rédigé de son ancienne valeur', async (t) => {
  const m = atelier(t); const { conteneur } = await m.creer();
  const avant = (await extractRules(m.composant)).propDescriptions;
  const modele = modeleDeRegles(m.composant.name, { props: { tone: { type: 'enum', values: ['doux'] } } });
  assert.ok(modele.sections.some((s) => s.tag === 'prop'));
  await ajouterLesRegles(conteneur, { nom: m.modele.nom, sections: [] }, m.sources, () => {});
  assert.deepEqual((await extractRules(m.composant)).propDescriptions, avant);
});

test('un refus de chargement de police ne laisse aucun conteneur', async (t) => {
  const m = atelier(t); m.figma.loadFontAsync = async () => { throw new Error('Police indisponible'); };
  await assert.rejects(m.creer(), /Police indisponible/);
  assert.equal(m.page.children.filter((n: any) => n.name === '.componentRules').length, 0);
});
