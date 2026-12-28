import assert from 'node:assert/strict';
import test from 'node:test';
import { noeud, porteurDeNom } from './aides/noeudsDeParcours';
import type { Contract } from '@ucm-kit/core/format';
import { extractRules } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import { creerLesRegles, creerLesReglesEnUnGeste } from 'ucm-plugin-socle/src/composant/template/ecriture';
import type { CibleDeCreation } from 'ucm-plugin-socle/src/composant/template/ecriture';
import { modeleDeRegles, nombreDeRegles, restreindreAuParent } from 'ucm-plugin-socle/src/composant/template/modele';
import type { ModeleDeRegles } from 'ucm-plugin-socle/src/composant/template/modele';
import { offreDeCreation, resoudreLesSources } from 'ucm-plugin-socle/src/composant/template/sources';
import type { SourcesDeCreation } from 'ucm-plugin-socle/src/composant/template/sources';

type ContratLu = Pick<Contract, 'props' | 'stateModel'>;

/**
 * Une ligne par section : son tag, puis ses éléments. Une règle s'écrit par sa
 * cible, ou par son tag quand elle n'en a pas ; un séparateur s'écrit `|`.
 */
function resume(modele: ModeleDeRegles): string[] {
  return modele.sections.map((section) => `${section.tag} : ${section.elements
    .map((element) => (element.genre === 'separateur' ? '|' : element.cible ?? `@${element.tag}`))
    .join(' ')}`);
}

const contratDeRoot: ContratLu = {
  props: {
    tone: { type: 'enum', values: ['a', 'b'] },
    scale: { type: 'enum', values: ['s', 'm', 'l'] },
    mark: { type: 'boolean', default: false },
  },
};

test('le modèle pose une @usage, une @prop par valeur groupée par axe, une @boolean et une @icons', () => {
  const modele = modeleDeRegles('Root', contratDeRoot);

  assert.equal(modele.nom, 'Root');
  assert.deepEqual(resume(modele), [
    'usage : @usage',
    'prop : tone.a tone.b | scale.s scale.m scale.l',
    'boolean : mark',
    'icons : @icons',
  ]);
  assert.equal(nombreDeRegles(modele), 8);
});

test('les propriétés venues d’un composant à part entière élu wrapper ne sont pas documentées', () => {
  // Un Alert qui contient un Button sans règles : le Button n'est pas une
  // dépendance, rien ne l'écarte de l'élection du wrapper, et ses propriétés
  // entrent dans le contrat de l'Alert. Les poser ferait documenter l'API du
  // Button sous le nom de l'Alert. Une pièce interne, elle, entre dans la
  // surface que l'appelant passe ici.
  const contratAbsorbe: ContratLu = {
    props: {
      severity: { type: 'enum', values: ['info', 'error'] },
      action: { type: 'boolean', default: true },
      size: { type: 'enum', values: ['small', 'medium'] },
      label: { type: 'boolean', default: true },
      iconRight: { type: 'boolean', default: true },
    },
  };
  const declareesParLAlert = new Set(['severity', 'action']);

  const modele = modeleDeRegles('Alert', restreindreAuParent(contratAbsorbe, declareesParLAlert));

  assert.deepEqual(resume(modele), [
    'usage : @usage',
    'prop : severity.info severity.error',
    'boolean : action',
    'icons : @icons',
  ]);
});

test('restreindre au parent garde l’axe d’états, qui vient des variants du parent', () => {
  const contrat: ContratLu = {
    props: { size: { type: 'enum', values: ['small'] } },
    stateModel: {
      axis: 'state',
      states: { default: {}, hover: { selector: ':hover' } },
      precedence: ['hover', 'default'],
    },
  };

  const modele = modeleDeRegles('Alert', restreindreAuParent(contrat, new Set()));

  assert.deepEqual(resume(modele), [
    'usage : @usage',
    'prop : state.default state.hover',
    'icons : @icons',
  ]);
});

test('un axe renommé par la couche sémantique écrit sa clé publiée, jamais son nom Figma', () => {
  const modele = modeleDeRegles('Root', {
    props: { size: { type: 'enum', values: ['small', 'medium'], figmaName: 'Scale' } },
  });

  assert.deepEqual(resume(modele)[1], 'prop : size.small size.medium');
});

test('l’axe d’états vient en dernier groupe, et son disabled ne donne aucune @boolean', () => {
  const modele = modeleDeRegles('Root', {
    props: {
      tone: { type: 'enum', values: ['a', 'b'] },
      disabled: { type: 'boolean', default: false },
      mark: { type: 'boolean', default: true },
    },
    stateModel: {
      axis: 'states',
      states: { default: {}, hover: { selector: ':hover' }, disable: { selector: '[disabled]' } },
      precedence: ['disable', 'hover', 'default'],
    },
  });

  assert.deepEqual(resume(modele), [
    'usage : @usage',
    'prop : tone.a tone.b | states.default states.hover states.disable',
    'boolean : mark',
    'icons : @icons',
  ]);
});

test('un booléen disabled sans axe d’états reste une @boolean', () => {
  const modele = modeleDeRegles('Root', { props: { disabled: { type: 'boolean', default: false } } });

  assert.deepEqual(resume(modele)[1], 'boolean : disabled');
});

test('un composant sans propriété donne les sections générale et icônes seules', () => {
  assert.deepEqual(resume(modeleDeRegles('Root', {})), ['usage : @usage', 'icons : @icons']);
});

test('TEXT, INSTANCE_SWAP, SLOT et icône runtime ne donnent aucune règle', () => {
  const modele = modeleDeRegles('Root', {
    props: {
      label: { type: 'string', default: 'Texte' },
      glyph: { type: 'instance-swap', default: '1:2' },
      content: { type: 'slot', default: true },
      leadName: { type: 'icon', policy: 'modifiable' },
    },
  });

  assert.deepEqual(resume(modele), ['usage : @usage', 'icons : @icons']);
  const tags = modele.sections.flatMap((section) => section.elements)
    .flatMap((element) => (element.genre === 'regle' ? [element.tag] : []));
  for (const absent of ['default', 'do', 'dont', 'pairs']) {
    assert.equal(tags.includes(absent as never), false, absent);
  }
});

/**
 * Monte une page comme page courante, et la démonte à la sortie du test.
 *
 * Les deux appels que la recherche s'interdit lèvent : un module qui quitterait
 * la page active, ou irait chercher un maître par sa clé, fait rougir le test
 * qui l'emploie, quel qu'il soit.
 */
function monterPage(t: { after: (fn: () => void) => void }, enfants: any[]) {
  const precedent = (globalThis as { figma?: unknown }).figma;
  t.after(() => {
    (globalThis as { figma?: unknown }).figma = precedent;
  });
  const interdit = (appel: string) => () => {
    throw new Error(`${appel} est interdit ici`);
  };
  (globalThis as any).figma = {
    currentPage: noeud('PAGE', 'Composants', enfants),
    loadAllPagesAsync: interdit('loadAllPagesAsync'),
    importComponentByKeyAsync: interdit('importComponentByKeyAsync'),
  };
}

/** L'offre que la page rend pour un composant nommé « Root ». */
async function offreDeLaPage(t: Parameters<typeof monterPage>[0], enfants: any[]) {
  monterPage(t, enfants);
  const rules = await extractRules({ name: 'Root' } as ComponentSetNode);
  return offreDeCreation(rules.releve);
}

test('un conteneur qui écrit le nom du composant ne donne aucune offre', async (t) => {
  assert.equal(await offreDeLaPage(t, [porteurDeNom('INSTANCE', 'Root')]), null);
});

test('une instance dont le nom porte le marqueur se remplit plutôt que de se doubler', async (t) => {
  assert.equal(
    await offreDeLaPage(t, [porteurDeNom('INSTANCE', '[À compléter] Nom du composant')]),
    'remplir',
  );
});

test('une instance qui documente un autre composant sert de source à une création', async (t) => {
  assert.equal(await offreDeLaPage(t, [porteurDeNom('INSTANCE', 'Chip')]), 'creer');
});

test('le maître « .componentRules » de la page sert de source à une création', async (t) => {
  assert.equal(await offreDeLaPage(t, [porteurDeNom('COMPONENT', 'Chip', '.componentRules')]), 'creer');
});

test('une page sans aucun modèle à copier laisse le bouton sans source', async (t) => {
  assert.equal(await offreDeLaPage(t, [noeud('FRAME', 'Root')]), 'sans-source');
});

test('le maître prime, et le conteneur vierge prime sur les deux', async (t) => {
  // Une instance vierge est le geste du designer, qui l'a posée où il la
  // voulait : la remplir passe avant toute création ailleurs.
  const offre = await offreDeLaPage(t, [
    porteurDeNom('COMPONENT', 'Chip', '.componentRules'),
    porteurDeNom('INSTANCE', '[à compléter] Nom du composant', 'Collé ici'),
  ]);
  assert.equal(offre, 'remplir');
});

/** Une instance de règle qui écrit `texte` dans son calque « content ». */
function regleEcrite(texte: string) {
  return noeud('INSTANCE', 'Règle', [noeud('TEXT', 'content', [], { characters: texte })]);
}

test('un conteneur au nom marqué dont une règle est rédigée n’est pas vierge', async (t) => {
  // Le remplir détruirait ce que le designer y a écrit : le plugin en crée un
  // autre à côté du composant plutôt que d'écraser celui-là.
  const conteneur = porteurDeNom('INSTANCE', '[À compléter] Nom du composant');
  conteneur.children.push(regleEcrite('Action principale du formulaire.'));

  assert.equal(await offreDeLaPage(t, [conteneur]), 'creer');
});

test('un conteneur au nom marqué dont les règles portent toutes le marqueur est vierge', async (t) => {
  const conteneur = porteurDeNom('INSTANCE', '[À compléter] Nom du composant');
  conteneur.children.push(regleEcrite('[À compléter] Décrivez à quoi sert le composant.'));

  assert.equal(await offreDeLaPage(t, [conteneur]), 'remplir');
});

/** Les textes d'aide de 6.3, ceux que l'écriture ne remplit pas. */
const AIDES = {
  usage: { content: '[À compléter] Décrivez à quoi sert le composant.' },
  prop: {
    prop: '[À compléter] propriété.valeur',
    content: '[À compléter] Décrivez quand choisir cette valeur.',
  },
  boolean: {
    prop: '[À compléter] nom-de-la-propriété',
    content: '[À compléter] Décrivez ce que cette option affiche.',
  },
  icons: { icon: '[À compléter] Nom exact du layer d’icône' },
  default: {
    prop: '[À compléter] propriété.valeur',
    content: 'Écrivez dans prop la valeur par défaut.',
  },
};

/** Les calques d'une règle : celui qui affiche son tag, puis ses textes. */
function calquesDeRegle(tag: string, textes: Record<string, string>) {
  return [
    noeud('TEXT', `@${tag}`, [], { characters: `@${tag}` }),
    ...Object.entries(textes).map(([nom, texte]) => noeud('TEXT', nom, [], { characters: texte })),
  ];
}

/** Une instance, reliée au maître qu'elle copie. */
function instanceDe(maitre: any, nom: string, enfants: any[] = []) {
  return noeud('INSTANCE', nom, enfants, { getMainComponentAsync: async () => maitre });
}

/** Le component set « .ruleItem » : une variante par tag, plus le séparateur. */
function catalogueDeRegles(
  aides: Record<string, Record<string, string>> = AIDES,
  avecSeparateur = true,
) {
  const variantes = Object.entries(aides)
    .map(([tag, textes]) => noeud('COMPONENT', `Type=@${tag}`, calquesDeRegle(tag, textes)));
  if (avecSeparateur) variantes.push(noeud('COMPONENT', 'Type=divider'));
  const catalogue = noeud('COMPONENT_SET', '.ruleItem', variantes);
  for (const variante of variantes) variante.parent = catalogue;
  return catalogue;
}

/** La variante d'un tag dans un catalogue. */
function varianteDe(catalogue: any, tag: string) {
  return catalogue.children.find((variante: any) => variante.name === `Type=@${tag}`);
}

/**
 * Le maître « .componentRules » et ses exemples, rangés par section.
 *
 * Un exemple ne porte que le calque de son tag : les textes d'aide vivent sur
 * la variante, et c'est là que la vérification doit les lire.
 */
function maitreDeRegles(catalogue: any, sections: Record<string, string[]>) {
  const catalogueDeSections = noeud('COMPONENT_SET', '.rulesSection', []);
  const exemples = Object.entries(sections).map(([nom, tags]) => {
    const maitreDeSection = noeud('COMPONENT', `Section=${nom}`);
    maitreDeSection.parent = catalogueDeSections;
    catalogueDeSections.children.push(maitreDeSection);
    return instanceDe(maitreDeSection, '.rulesSection', tags.map((tag) => instanceDe(
      varianteDe(catalogue, tag),
      '.ruleItem',
      [noeud('TEXT', `@${tag}`, [], { characters: `@${tag}` })],
    )));
  });
  return noeud('COMPONENT', '.componentRules', [
    noeud('TEXT', 'component-name', [], { characters: '[À compléter] Nom du composant' }),
    ...exemples,
  ]);
}

/** Les sections du maître mesuré en 3.1, réduites aux tags que le modèle pose. */
const SECTIONS = {
  general: ['usage', 'default'],
  props: ['prop'],
  options: ['boolean'],
  icons: ['icons'],
};

/** Les sources que la page rend pour un composant nommé « Root ». */
async function sourcesDeLaPage(t: Parameters<typeof monterPage>[0], enfants: any[]) {
  monterPage(t, enfants);
  const rules = await extractRules({ name: 'Root' } as ComponentSetNode);
  return resoudreLesSources(rules.releve);
}

/** Les noms des maîtres d'une table de résolution, tag par tag. */
function nomsResolus(table: Map<string, { name: string }> | undefined) {
  return [...(table ?? new Map())].map(([tag, maitre]) => [tag, maitre.name]);
}

test('les maîtres des sections et des règles se lisent sur les exemples du maître', async (t) => {
  const catalogue = catalogueDeRegles();
  const maitre = maitreDeRegles(catalogue, SECTIONS);

  const { sources, refus } = await sourcesDeLaPage(t, [maitre]);

  assert.equal(refus, null);
  assert.equal(sources?.maitre, maitre);
  assert.deepEqual(nomsResolus(sources?.regles as never), [
    ['usage', 'Type=@usage'],
    ['default', 'Type=@default'],
    ['prop', 'Type=@prop'],
    ['boolean', 'Type=@boolean'],
    ['icons', 'Type=@icons'],
  ]);
  assert.deepEqual(nomsResolus(sources?.sections as never), [
    ['usage', 'Section=general'],
    ['default', 'Section=general'],
    ['prop', 'Section=props'],
    ['boolean', 'Section=options'],
    ['icons', 'Section=icons'],
  ]);
});

test('le séparateur est la variante du catalogue qui ne porte aucun layer texte', async (t) => {
  const { sources } = await sourcesDeLaPage(t, [maitreDeRegles(catalogueDeRegles(), SECTIONS)]);

  assert.equal(sources?.separateur?.name, 'Type=divider');
});

test('un catalogue sans variante muette ne donne aucun séparateur', async (t) => {
  // Le template pose alors ses règles à la suite : un groupe de moins se voit,
  // tandis qu'un conteneur refusé ne se rédige pas.
  const catalogue = catalogueDeRegles(AIDES, false);

  const { sources, refus } = await sourcesDeLaPage(t, [maitreDeRegles(catalogue, SECTIONS)]);

  assert.equal(refus, null);
  assert.equal(sources?.separateur, null);
});

test('sans maître sur la page, les exemples se lisent sur celui d’une instance', async (t) => {
  // L'instance documente un autre composant : elle n'est ni lue ni modifiée,
  // elle ne sert qu'à remonter au maître, qui vit sur la page des règles.
  const maitre = maitreDeRegles(catalogueDeRegles(), SECTIONS);
  const instance = instanceDe(maitre, '.componentRules', [
    noeud('TEXT', 'component-name', [], { characters: 'Chip' }),
  ]);

  const { sources, refus } = await sourcesDeLaPage(t, [instance]);

  assert.equal(refus, null);
  assert.equal(sources?.maitre, maitre);
  assert.equal(sources?.regles.get('usage')?.name, 'Type=@usage');
});

test('l’instance vierge à remplir accompagne les maîtres résolus', async (t) => {
  const maitre = maitreDeRegles(catalogueDeRegles(), SECTIONS);
  const vierge = porteurDeNom('INSTANCE', '[À compléter] Nom du composant', 'Collé ici');

  const { sources } = await sourcesDeLaPage(t, [maitre, vierge]);

  assert.equal(sources?.aRemplir, vierge);
});

test('un content d’aide sans marqueur refuse la création', async (t) => {
  // Sans ce refus, le texte d'aide du maître partirait dans le contrat comme
  // la documentation du composant.
  const catalogue = catalogueDeRegles({
    ...AIDES,
    prop: {
      prop: '[À compléter] propriété.valeur',
      content: 'Décrivez quand choisir cette valeur.',
    },
  });

  const { sources, refus } = await sourcesDeLaPage(t, [maitreDeRegles(catalogue, SECTIONS)]);

  assert.equal(sources, null);
  assert.equal(
    refus,
    'Les textes d’aide de « .ruleItem » ne commencent pas par « [À compléter] ». '
      + 'Ajoutez-le dans le composant « .ruleItem », puis recommencez.',
  );
});

test('le layer icon de @icons n’est pas vérifié, et son content non plus', async (t) => {
  // Un maître antérieur écrit `icon-name` sans marqueur. La création l'accepte
  // et pose elle-même le marqueur dans la règle qu'elle crée : voir « avec un
  // maître ancien, la règle @icons créée porte le marqueur ».
  const catalogue = catalogueDeRegles({
    ...AIDES,
    icons: { icon: 'icon-name', content: 'Texte libre' },
  });

  const { sources, refus } = await sourcesDeLaPage(t, [maitreDeRegles(catalogue, SECTIONS)]);

  assert.equal(refus, null);
  assert.equal(sources?.regles.get('icons')?.name, 'Type=@icons');
});

test('un maître sans exemple de règle refuse la création', async (t) => {
  const { sources, refus } = await sourcesDeLaPage(t, [maitreDeRegles(catalogueDeRegles(), {})]);

  assert.equal(sources, null);
  assert.match(refus ?? '', /aucun exemple de règle/);
});

test('une page qui ne porte aucune source refuse la création', async (t) => {
  const { sources, refus } = await sourcesDeLaPage(t, [noeud('FRAME', 'Root')]);

  assert.equal(sources, null);
  assert.match(refus ?? '', /introuvable/);
});

/** Une règle posée par le template : son tag, ses textes, son maître. */
function reglePosee(catalogue: any, tag: string, textes: Record<string, string>) {
  return instanceDe(varianteDe(catalogue, tag), '.ruleItem', calquesDeRegle(tag, textes));
}

/**
 * Le conteneur tel que l'écriture le laissera : le nom du composant écrit, une
 * instance par élément du modèle, et les textes d'aide du maître hérités.
 */
function poserLeModele(modele: ModeleDeRegles, catalogue: any) {
  const aides = AIDES as Record<string, Record<string, string>>;
  const regles = modele.sections.flatMap((section) => section.elements.map((element) => (
    element.genre === 'separateur'
      ? instanceDe(catalogue.children.at(-1), '.ruleItem', [])
      : reglePosee(catalogue, element.tag, {
        ...aides[element.tag],
        ...(element.cible ? { prop: element.cible } : {}),
      })
  )));
  return noeud('INSTANCE', '.componentRules', [
    noeud('TEXT', 'component-name', [], { characters: modele.nom }),
    ...regles,
  ]);
}

test('un conteneur fraîchement posé se relit en avertissements du marqueur, et rien d’autre', async (t) => {
  const conteneur = poserLeModele(modeleDeRegles('Root', contratDeRoot), catalogueDeRegles());
  monterPage(t, [conteneur]);

  const rules = await extractRules({ name: 'Root' } as ComponentSetNode);

  assert.equal(rules.sectionFound, true);
  assert.equal(rules.intent, null);
  assert.deepEqual(rules.propDescriptions, {});
  assert.deepEqual(rules.booleanDescriptions, {});
  assert.deepEqual(rules.iconRules, []);

  const marques = rules.warnings.filter((message) => message.includes('[À compléter]'));
  assert.deepEqual(marques.map((message) => message.slice(0, message.indexOf(' contien'))), [
    'Layer « .ruleItem » : une règle @usage',
    'Layer « .ruleItem » : 5 règles @prop',
    'Layer « .ruleItem » : une règle @boolean',
    'Layer « .ruleItem » : une règle @icons',
  ]);
  // Le séparateur n'écrit rien : il traverse la lecture sans un mot. Le
  // conteneur n'est pas vide non plus. L'export ne redit l'absence d'intention
  // que lorsqu'aucune règle d'intention n'est posée : ici, la ligne du `@usage`
  // marqué demande déjà le geste.
  const autres = rules.warnings.filter((message) => !message.includes('[À compléter]'));
  assert.deepEqual(autres, []);
});

/** Un calque texte dont les polices se chargent, comme `creerLesRegles` l'exige. */
function texteFigma(nom: string, characters: string) {
  const police = { family: 'Inter', style: 'Regular' };
  return noeud('TEXT', nom, [], {
    characters,
    hasMissingFont: false,
    fontName: police,
    getRangeAllFontNames: () => [police],
  });
}

/** Chaîne les parents d'un arbre, et donne à chaque node le retrait de Figma. */
function relier(node: any): any {
  node.remove = () => {
    const freres = node.parent?.children;
    if (freres) freres.splice(freres.indexOf(node), 1);
    node.parent = null;
  };
  for (const enfant of node.children ?? []) {
    enfant.parent = node;
    relier(enfant);
  }
  if (node.type === 'SLOT') {
    node.appendChild = (enfant: any) => {
      enfant.parent?.children?.splice(enfant.parent.children.indexOf(enfant), 1);
      node.children.push(enfant);
      enfant.parent = node;
    };
  }
  return node;
}

/** Un maître dont `createInstance` rend une copie de l'arbre, reliée à lui. */
function maitreInstanciable(maitre: any): any {
  const copier = (node: any): any => noeud(
    node.type,
    node.name,
    (node.children ?? []).map(copier),
    node.type === 'TEXT'
      ? {
        characters: node.characters,
        hasMissingFont: false,
        fontName: node.fontName,
        getRangeAllFontNames: node.getRangeAllFontNames,
      }
      : { visible: node.visible },
  );
  maitre.createInstance = () => relier(noeud('INSTANCE', maitre.name, maitre.children.map(copier), {
    getMainComponentAsync: async () => maitre,
  }));
  return relier(maitre);
}

/**
 * Crée par `creerLesRegles` la seule section `@icons` d'un conteneur, avec un
 * calque `icon` qui écrit `texteDuMaitre`, puis relit la page.
 */
async function creerUneRegleDIcone(t: Parameters<typeof monterPage>[0], texteDuMaitre: string) {
  const variante = maitreInstanciable(noeud('COMPONENT', 'Type=@icons', [
    texteFigma('@icons', '@icons'),
    texteFigma('icon', texteDuMaitre),
    noeud('FRAME', 'modifiable', [], { visible: true }),
    noeud('FRAME', 'strict', [], { visible: true }),
  ]));
  variante.parent = noeud('COMPONENT_SET', '.ruleItem', [variante]);
  const section = maitreInstanciable(noeud('COMPONENT', 'Section=icons', [
    noeud('SLOT', 'Rules-Wrapper'),
  ]));
  const maitre = maitreInstanciable(noeud('COMPONENT', '.componentRules', [
    texteFigma('component-name', '[À compléter] Nom du composant'),
    noeud('SLOT', 'Sections-Wrapper'),
  ]));
  monterPage(t, []);
  Object.assign((globalThis as any).figma, {
    getNodeByIdAsync: async () => null,
    loadFontAsync: async () => undefined,
  });

  const { conteneur } = await creerLesRegles(
    { absoluteBoundingBox: null } as unknown as ComponentSetNode,
    { nom: 'Root', sections: [{ tag: 'icons', elements: [{ genre: 'regle', tag: 'icons' }] }] },
    {
      maitre,
      aRemplir: null,
      sections: new Map([['icons', section]]),
      regles: new Map([['icons', variante]]),
      separateur: null,
    },
    () => undefined,
  );
  (globalThis as any).figma.currentPage.children.push(conteneur);
  const regle: any = conteneur.findOne((node: any) => node.name === 'Type=@icons');
  return { icone: regle.findOne((node: any) => node.name === 'icon').characters, conteneur };
}

test('avec un maître ancien, la règle @icons créée porte le marqueur et attend son texte', async (t) => {
  const { icone } = await creerUneRegleDIcone(t, 'icon-name');

  assert.equal(icone, '[À compléter] icon-name');
  const rules = await extractRules({ name: 'Root' } as ComponentSetNode);
  assert.equal(rules.aRediger, 1);
  assert.deepEqual(rules.warnings.map((message) => message.slice(0, message.indexOf(' contien'))), [
    'Layer « .ruleItem » : une règle @icons',
  ]);
});

test('avec le maître courant, la règle @icons créée garde le texte du maître', async (t) => {
  const { icone } = await creerUneRegleDIcone(t, AIDES.icons.icon);

  assert.equal(icone, AIDES.icons.icon);
});

/**
 * Un document à deux pages qui sait créer des instances comme Figma : une instance
 * neuve naît sur la page active, porte un identifiant à elle, et n'existe plus
 * quand sa chaîne de parents ne mène plus à une page.
 */
function monterLeGeste(t: Parameters<typeof monterPage>[0], options: { hoteVierge?: boolean } = {}) {
  const precedent = (globalThis as { figma?: unknown }).figma;
  t.after(() => { (globalThis as { figma?: unknown }).figma = precedent; });
  const registre = new Map<string, any>();
  let compteur = 0;
  const poser = (n: any): any => {
    n.id = `g${compteur += 1}`;
    registre.set(n.id, n);
    for (const enfant of n.children ?? []) poser(enfant);
    return n;
  };
  const vivant = (n: any): boolean => {
    for (let courant = n; courant; courant = courant.parent) if (courant.type === 'PAGE') return true;
    return false;
  };
  const page = (nom: string) => {
    const p: any = noeud('PAGE', nom, []);
    p.id = `page-${nom}`;
    p.appendChild = (enfant: any) => {
      enfant.parent?.children?.splice(enfant.parent.children.indexOf(enfant), 1);
      p.children.push(enfant);
      enfant.parent = p;
    };
    return p;
  };
  const pageHote = page('Hôte');
  const pagePieces = page('Pièces');
  const echecs = { preparation: null as { maitre: string; rang: number } | null, nom: new Set<number>() };
  const copies = new Map<string, number>();
  let conteneursCrees = 0;

  const instanciable = (maitre: any): any => {
    const copier = (n: any): any => {
      const c = noeud(n.type, n.name, (n.children ?? []).map(copier), n.type === 'TEXT'
        ? { characters: n.characters, hasMissingFont: false, fontName: n.fontName, getRangeAllFontNames: n.getRangeAllFontNames }
        : { visible: n.visible });
      return c;
    };
    maitre.createInstance = () => {
      copies.set(maitre.name, (copies.get(maitre.name) ?? 0) + 1);
      const prevu = echecs.preparation as { maitre: string; rang: number } | null;
      if (prevu !== null && prevu.maitre === maitre.name && prevu.rang === copies.get(maitre.name)) {
        throw new Error('Figma refuse la copie.');
      }
      const instance = relier(noeud('INSTANCE', maitre.name, maitre.children.map(copier), { getMainComponentAsync: async () => maitre }));
      poser(instance);
      if (maitre.name === '.componentRules') {
        conteneursCrees += 1;
        const rang = conteneursCrees;
        const nom = instance.findOne((n: any) => n.name === 'component-name');
        if (echecs.nom.has(rang)) Object.defineProperty(nom, 'characters', { get: () => '', set: () => { throw new Error('Figma refuse le nom.'); } });
      }
      (globalThis as any).figma.currentPage.appendChild(instance);
      return instance;
    };
    return relier(maitre);
  };

  const aides = { usage: AIDES.usage, prop: AIDES.prop, icons: AIDES.icons };
  const catalogue = noeud('COMPONENT_SET', '.ruleItem', Object.entries(aides)
    .map(([tag, textes]) => noeud('COMPONENT', `Type=@${tag}`, [
      texteFigma(`@${tag}`, `@${tag}`), ...Object.entries(textes).map(([nom, texte]) => texteFigma(nom, texte)),
    ])));
  const variantes = new Map<string, any>();
  for (const variante of catalogue.children) {
    variante.parent = catalogue;
    variantes.set(variante.name.slice('Type=@'.length), instanciable(variante));
  }
  const sections = new Map<string, any>();
  for (const tag of variantes.keys()) {
    sections.set(tag, instanciable(noeud('COMPONENT', `Section=${tag}`, [noeud('SLOT', 'Rules-Wrapper')])));
  }
  const maitre = instanciable(noeud('COMPONENT', '.componentRules', [
    texteFigma('component-name', '[À compléter] Nom du composant'),
    noeud('SLOT', 'Sections-Wrapper'),
  ]));
  poser(maitre);

  (globalThis as any).figma = {
    currentPage: pageHote,
    loadFontAsync: async () => undefined,
    getNodeByIdAsync: async (id: string) => { const n = registre.get(id); return n && vivant(n) ? n : null; },
    commitUndo: () => { throw new Error('commitUndo est interdit ici'); },
  };

  const composant = (nom: string, parent: any, x: number) => {
    const c: any = noeud('COMPONENT_SET', nom, [], { absoluteBoundingBox: { x, y: 0, width: 100, height: 100 }, parent });
    parent.children.push(c);
    return poser(c);
  };
  const sources = (aRemplir: any = null): SourcesDeCreation => ({
    maitre, aRemplir, sections: sections as SourcesDeCreation['sections'], regles: variantes as SourcesDeCreation['regles'], separateur: null,
  });
  const contrat: ContratLu = { props: { size: { type: 'enum', values: ['s', 'l'] } } };
  const cible = (c: any, aRemplir: any = null, repris = new Map<string, string>()): CibleDeCreation => ({
    composant: c, modele: modeleDeRegles(c.name, contrat, repris), sources: sources(aRemplir),
  });
  /** Un conteneur collé, jamais rempli, avec une section d'exemple que le designer a pu voir. */
  const vierge = () => {
    const exemple = noeud('INSTANCE', 'Section=exemple', [noeud('SLOT', 'Rules-Wrapper')]);
    const v = relier(noeud('INSTANCE', '.componentRules', [
      texteFigma('component-name', '[À compléter] Nom du composant'),
      noeud('SLOT', 'Sections-Wrapper', [exemple]),
    ]));
    poser(v);
    v.parent = pageHote;
    pageHote.children.push(v);
    return v;
  };
  const noms = (node: any) => node.findAll((n: any) => n.type === 'TEXT' && n.name === 'component-name').map((n: any) => n.characters);
  return { pageHote, pagePieces, composant, cible, vierge, echecs, noms, registre, vivant };
}

test('un refus de police interrompt la création sans rien laisser', async (t) => {
  const m = monterLeGeste(t);
  const hote = m.composant('Lanternon', m.pageHote, 0);
  (globalThis as any).figma.loadFontAsync = async () => { throw new Error('Police indisponible'); };
  await assert.rejects(creerLesReglesEnUnGeste([m.cible(hote)], () => undefined), (erreur: any) =>
    erreur.name === 'CreationInterrompue' && erreur.instancesRestantes === 0 && erreur.instancesColleesTouchees === 0);
});

test('un geste pose le bloc de chaque cible sur la page de son maître, à côté de lui', async (t) => {
  const m = monterLeGeste(t);
  const hote = m.composant('Lanternon', m.pageHote, 0);
  const coque = m.composant('.Coque', m.pagePieces, 500);

  const { conteneurs, regles } = await creerLesReglesEnUnGeste([m.cible(hote), m.cible(coque)], () => undefined);

  assert.equal(regles, 2 + 2 + 2 + 2, 'usage, deux valeurs de size et icons, par cible');
  assert.equal(conteneurs[0].parent, m.pageHote);
  assert.equal(conteneurs[1].parent, m.pagePieces);
  assert.deepEqual(m.noms(conteneurs[1]), ['.Coque']);
  assert.ok(conteneurs[1].x >= 500 + 100, 'à droite de son maître');
  assert.equal(m.pageHote.children.filter((n: any) => n.name === '.componentRules').length, 1);
});

test('un texte repris s’écrit dans la règle, et les autres gardent le marqueur du maître', async (t) => {
  const m = monterLeGeste(t);
  const coque = m.composant('.Coque', m.pagePieces, 0);

  const { conteneurs } = await creerLesReglesEnUnGeste(
    [m.cible(coque, null, new Map([['size.s', 'Pour une cellule étroite.']]))], () => undefined,
  );

  const contenus = conteneurs[0].findAll((n: any) => n.type === 'TEXT' && n.name === 'content').map((n: any) => n.characters);
  assert.deepEqual(contenus, [AIDES.usage.content, 'Pour une cellule étroite.', AIDES.prop.content]);
});

for (const [titre, regler] of [
  ['la préparation de la dernière pièce échoue', (m: ReturnType<typeof monterLeGeste>) => { m.echecs.preparation = { maitre: 'Section=icons', rang: 3 }; }],
  ['l’écriture du nom de la dernière pièce échoue', (m: ReturnType<typeof monterLeGeste>) => { m.echecs.nom.add(2); }],
] as const) {
  test(`quand ${titre}, aucun conteneur du geste ne reste et le conteneur collé garde son état`, async (t) => {
    const m = monterLeGeste(t);
    const hote = m.composant('Lanternon', m.pageHote, 0);
    const coqueA = m.composant('.Coque', m.pagePieces, 500);
    const coqueB = m.composant('.Bague', m.pagePieces, 900);
    const vierge = m.vierge();
    const sectionsAvant = [...vierge.findOne((n: any) => n.type === 'SLOT' && n.name === 'Sections-Wrapper').children];
    const lesPages = () => [m.pageHote, m.pagePieces].map((p) => p.children.map((n: any) => n.id));
    const avant = lesPages();
    regler(m);

    await assert.rejects(
      creerLesReglesEnUnGeste([m.cible(hote, vierge), m.cible(coqueA), m.cible(coqueB)], () => undefined),
      (erreur: any) => erreur.name === 'CreationInterrompue' && erreur.instancesRestantes === 0 && erreur.instancesColleesTouchees === 0 && /Figma refuse/.test(erreur.message) && !/collé/.test(erreur.message),
    );

    assert.deepEqual(lesPages(), avant, 'aucun conteneur ni section en attente sur les pages');
    assert.deepEqual(vierge.findOne((n: any) => n.type === 'SLOT' && n.name === 'Sections-Wrapper').children, sectionsAvant);
    assert.deepEqual(m.noms(vierge), ['[À compléter] Nom du composant']);
  });
}

test('quand le conteneur collé échoue à son tour, les conteneurs des pièces disparaissent et le message dit quoi faire de lui', async (t) => {
  const m = monterLeGeste(t);
  const hote = m.composant('Lanternon', m.pageHote, 0);
  const coque = m.composant('.Coque', m.pagePieces, 500);
  const vierge = m.vierge();
  Object.defineProperty(vierge.findOne((n: any) => n.name === 'component-name'), 'characters', {
    get: () => '[À compléter] Nom du composant',
    set: () => { throw new Error('Figma refuse le nom.'); },
  });
  const avant = m.pagePieces.children.map((n: any) => n.id);

  await assert.rejects(
    creerLesReglesEnUnGeste([m.cible(hote, vierge), m.cible(coque)], () => undefined),
    (erreur: any) => erreur.name === 'CreationInterrompue' && erreur.instancesRestantes === 0 && erreur.instancesColleesTouchees === 1 && /Figma refuse le nom\. Le conteneur que vous aviez collé porte des règles créées pendant cette tentative/.test(erreur.message),
  );

  assert.deepEqual(m.pagePieces.children.map((n: any) => n.id), avant);
});

test('P22 10.4e quand le second conteneur collé échoue, le message ne tait pas le premier, déjà rempli', async (t) => {
  const m = monterLeGeste(t);
  const hote = m.composant('Lanternon', m.pageHote, 0);
  const coque = m.composant('.Coque', m.pagePieces, 500);
  const premier = m.vierge();
  const second = m.vierge();
  Object.defineProperty(second.findOne((n: any) => n.name === 'component-name'), 'characters', {
    get: () => '[À compléter] Nom du composant',
    set: () => { throw new Error('Figma refuse le nom.'); },
  });

  await assert.rejects(
    creerLesReglesEnUnGeste([m.cible(hote, premier), m.cible(coque, second)], () => undefined),
    (erreur: Error) => /Figma refuse le nom\./.test(erreur.message) && /2 conteneurs que vous aviez collés/.test(erreur.message),
  );
  assert.deepEqual(m.noms(premier), ['Lanternon'], 'le premier garde ses règles : le message doit le dire');
});

test('P22 10.4e un conteneur du geste que Figma refuse de supprimer reste, et le message le dit', async (t) => {
  const m = monterLeGeste(t);
  const hote = m.composant('Lanternon', m.pageHote, 0);
  const coque = m.composant('.Coque', m.pagePieces, 500);
  m.echecs.nom.add(2);
  const poser = m.pageHote.appendChild;
  let vus = 0;
  m.pageHote.appendChild = (enfant: any) => {
    poser(enfant);
    if (enfant.name === '.componentRules' && (vus += 1) === 1) enfant.remove = () => { throw new Error('Figma refuse la suppression.'); };
  };

  await assert.rejects(
    creerLesReglesEnUnGeste([m.cible(hote), m.cible(coque)], () => undefined),
    (erreur: any) => erreur.name === 'CreationInterrompue' && erreur.instancesRestantes === 1 && erreur.instancesColleesTouchees === 0 && /Figma refuse le nom\. Le conteneur créé pendant cette tentative n’a pas pu être supprimé\. Supprimez-le, puis recommencez\.$/.test(erreur.message),
  );
  assert.equal(m.pageHote.children.filter((n: any) => n.name === '.componentRules').length, 1);
});

test('un conteneur que Figma refuse de supprimer puis de relire compte comme resté (audit contrat-assemblage-publication-014)', async (t) => {
  const m = monterLeGeste(t);
  const hote = m.composant('Lanternon', m.pageHote, 0);
  m.echecs.nom.add(1);
  const poser = m.pageHote.appendChild;
  const { getNodeByIdAsync } = (globalThis as any).figma;
  m.pageHote.appendChild = (enfant: any) => {
    poser(enfant);
    if (enfant.name !== '.componentRules') return;
    enfant.remove = () => {
      (globalThis as any).figma.getNodeByIdAsync = async (id: string) => { if (id === enfant.id) throw new Error('Relecture impossible.'); return getNodeByIdAsync(id); };
      throw new Error('Figma refuse la suppression.');
    };
  };
  await assert.rejects(
    creerLesReglesEnUnGeste([m.cible(hote)], () => undefined),
    (erreur: any) => erreur.name === 'CreationInterrompue' && erreur.instancesRestantes === 1 && !/Rien n’a été laissé/.test(erreur.message),
  );
});

test('un seul conteneur collé, vu par l’hôte et par sa pièce, sert à l’hôte et la pièce reçoit un conteneur neuf', async (t) => {
  const m = monterLeGeste(t);
  const hote = m.composant('Lanternon', m.pageHote, 0);
  const coque = m.composant('.Coque', m.pageHote, 500);
  const colle = m.vierge();
  const { conteneurs } = await creerLesReglesEnUnGeste([m.cible(hote, colle), m.cible(coque, colle)], () => undefined);
  assert.equal(conteneurs[0], colle);
  assert.notEqual(conteneurs[1], colle);
  assert.deepEqual(conteneurs.map((conteneur) => m.noms(conteneur)), [['Lanternon'], ['.Coque']]);
});
