/** Les corrections R10 sur des styles inventés hors UCM, avec relecture et annulation par le journal. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesJeuxDeStyles, type ChampDeJeu, type StyleDeTexteLu, controlerLesEspaces } from '@ucm-kit/core/controles';
import { erreursDeCarte, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { lireLeJournalDeStructure } from '../src/ecriture/journal';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure, type StyleEcrivable } from '../src/ecriture/structure';
import { atelierDEcriture } from './figmaDeTest';
import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { casesDeLignes } from './outils/casesDeLignes';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const variables = [
  { id: 'V:forte', key: 'forte', name: 'Graisses/forte', type: 'STRING' },
  { id: 'V:moyenne', key: 'moyenne', name: 'Graisses/moyenne', type: 'STRING' },
  { id: 'V:serre', key: 'serre', name: 'Espacements/serré', type: 'FLOAT' },
] as const;

function monde(forme: 1 | 2 | 3 | 4) {
  const champ = forme === 1 ? 'fontStyle' : 'letterSpacing';
  const cle: ChampDeJeu = forme === 1 ? 'graisse' : 'espacement';
  const styles: StyleDeTexteLu[] = ['Petit', 'Moyen', 'Grand'].map((dossier, rang) => {
    const liee = forme === 1 ? variables[rang === 0 ? 1 : 0] : forme === 2 && rang > 0 || forme === 4 && rang === 0 ? variables[2] : undefined;
    return {
      sorte: 'texte', id: `S:${dossier}`, nom: `${dossier}/Titre/Fort`, famille: 'Inter', graisse: 'Medium', taille: 16,
      espacement: { unite: rang === 0 ? 'PIXELS' : 'PERCENT', valeur: rang === 0 ? 0 : -2 },
      liees: liee ? [champ] : [],
      liaisons: liee ? [{ champ, variable: { id: liee.id, cle: liee.key, nom: liee.name, collection: 'Texte', type: liee.type, distante: false } }] : [],
    };
  });
  const [constat] = controlerLesJeuxDeStyles(styles, { champs: [cle], espaces: false, exceptions: [] });
  const a = atelierDEcriture({
    declaration: texteDeLArchitectureDuFichier(false),
    locales: variables.map(v => ({ ...v, collection: 'C:texte', scopes: [], valuesByMode: {} })),
    collections: [{ id: 'C:texte', name: 'Texte', modes: ['Unique'] }],
  });
  const ecritures: string[] = [];
  const polices = new Set<string>();
  const chargements: { family: string; style: string }[] = [];
  let verifierPolices = false;
  const style = {
    id: 'S:Petit', name: 'Petit/Titre/Fort', fontName: { family: 'Inter', style: 'Medium' },
    letterSpacing: { unit: 'PIXELS' as 'PIXELS' | 'PERCENT', value: 0 },
    boundVariables: (forme === 1 ? { fontStyle: alias('V:moyenne') } : forme === 4 ? { letterSpacing: alias('V:serre') } : {}) as Record<string, { type: string; id: string }>,
    setBoundVariable(champLie: string, variable: { id: string } | null) {
      if (verifierPolices && !polices.has(JSON.stringify(this.fontName))) throw new Error('Police non chargée');
      ecritures.push(`${champLie}:${variable?.id ?? 'saisie'}`);
      const copie = { ...this.boundVariables };
      if (variable) copie[champLie] = alias(variable.id);
      else delete copie[champLie];
      this.boundVariables = copie;
      if (variable && champLie === 'letterSpacing') this.letterSpacing = { unit: 'PIXELS', value: 99 };
    },
  };
  for (const champGarde of ['fontName', 'fontSize', 'lineHeight', 'letterSpacing', 'paragraphSpacing', 'paragraphIndent'] as const) {
    let valeur: unknown = (style as StyleEcrivable)[champGarde];
    Object.defineProperty(style, champGarde, { configurable: true, get: () => valeur, set: suivante => {
      const police = champGarde === 'fontName' ? suivante : style.fontName;
      if (verifierPolices && !polices.has(JSON.stringify(police))) throw new Error('Police non chargée');
      valeur = suivante;
    } });
  }
  const api = { ...a.api, getStyleByIdAsync: async () => { verifierPolices = true; return style; },
    loadFontAsync: async (police: { family: string; style: string }) => { chargements.push({ ...police }); polices.add(JSON.stringify(police)); },
  } as unknown as ApiDeStructure;
  const stockage = creerPortDeRegles(a.api as unknown as PluginAPI);
  return { style, constat, ecritures, chargements, polices, options: { api, stockage } };
}

test('R10 montre la valeur et son unité dans une carte avec une case décochée', async () => {
  poserLeDom();
  const { lireLesCorrections, lireLesConstats } = await import('../src/ui/structure/lecture');
  const { monterLesCorrections } = await import('../src/ui/structure/corrections');
  const { carteDeStyleLie } = await import('../src/ui/structure/carte');
  for (const forme of [1, 2, 3, 4] as const) {
    const m = monde(forme);
    assert.ok(m.constat.correction);
    const noms = { nom: () => null, cle: () => null };
    assert.deepEqual(lireLesConstats([m.constat], noms), []);
    const element = () => document.createElement('div');
    const hotes = { manquantes: element(), crans: element(), modes: element(), scopes: element(), textes: element(), ombres: element() };
    const gardes: string[] = [];
    const rendu = monterLesCorrections({ element: element(), hotes, auChangement() {}, garderUnEcartDeJeu: id => gardes.push(id) });
    const lecture = lireLesCorrections([m.constat.correction], noms, [m.constat]);
    assert.deepEqual(erreursDeCarte(carteDeStyleLie(lecture.styles[0], { cochees: new Set(), inactif: false })), []);
    rendu.poser(lecture);
    const cases = casesDeLignes(hotes.textes);
    assert.equal(cases.length, 1);
    assert.deepEqual(rendu.idsCoches(), []);
    if (forme >= 3) assert.match(hotes.textes.textContent ?? '', /-2 %/);
    cases[0].checked = true;
    cases[0].dispatchEvent(new Event('change'));
    assert.deepEqual(rendu.idsCoches(), [m.constat.id]);
    const garder = comme(hotes.textes).querySelectorAll('button').find(b => b.textContent === 'Garder la valeur actuelle');
    assert.ok(garder);
    garder.dispatchEvent(new Event('click'));
    assert.deepEqual(gardes, [m.constat.id]);
  }
});

test('R10 refuse une valeur modifiée pendant la dernière attente de planification', async () => {
  const m = monde(3);
  const lire = m.options.api.variables.getLocalVariablesAsync;
  let appels = 0;
  m.options.api.variables.getLocalVariablesAsync = async () => {
    const resultat = await lire();
    if (++appels === 2) m.style.letterSpacing = { unit: 'PIXELS', value: 7 };
    return resultat;
  };
  const bilan = await ecrireLaStructure([m.constat.correction!], m.options);
  assert.deepEqual(bilan.sautees, [{ id: m.constat.id, motif: 'fait-faux' }]);
  assert.deepEqual(m.style.letterSpacing, { unit: 'PIXELS', value: 7 });
});

test('R10 annuler conserve une valeur modifiée après Appliquer', async () => {
  const m = monde(3);
  await ecrireLaStructure([m.constat.correction!], m.options);
  m.style.letterSpacing = { unit: 'PERCENT', value: 8 };
  const bilan = await annulerLeDernierLotDeStructure(m.options);
  assert.equal(bilan.sautees[0]?.motif, 'objet-change');
  assert.deepEqual(m.style.letterSpacing, { unit: 'PERCENT', value: 8 });
});

for (const [champ, avant, apres] of [
  ['fontFamily', 'Inter', 'Famille X'],
  ['fontStyle', 'Medium', 'Bold'],
  ['fontWeight', 'Medium', 'Bold'],
  ['fontSize', 16, 20],
  ['paragraphSpacing', 0, 8],
  ['paragraphIndent', 0, 4],
  ['lineHeight', { unit: 'PIXELS', value: 24 }, { unit: 'AUTO' }],
] as const) {
  test(`R10 écrit puis annule la valeur saisie du champ ${champ}`, async () => {
    const m = monde(3);
    const style: StyleEcrivable = m.style;
    if (champ !== 'fontFamily' && champ !== 'fontStyle' && champ !== 'fontWeight') Object.assign(style, { [champ]: avant });
    const correction = { ...m.constat.correction!, cible: { style: style.id, champ }, apres: { nom: '', valeurDeStyle: apres }, aRelire: { regle: 'C63', avant: null, valeurDeStyle: avant } };
    const lire = () => champ === 'fontFamily' ? style.fontName?.family : champ === 'fontStyle' || champ === 'fontWeight' ? style.fontName?.style : style[champ];
    const bilan = await ecrireLaStructure([correction], m.options);
    assert.deepEqual(bilan.sautees, []);
    assert.deepEqual(lire(), apres);
    m.polices.clear();
    assert.deepEqual((await annulerLeDernierLotDeStructure(m.options)).sautees, []);
    assert.deepEqual(lire(), avant);
  });
}

test('D2 le refus de chargement saute erreur sans écrire', async () => {
  const m = monde(3);
  m.options.api.loadFontAsync = async () => { throw new Error('Police indisponible'); };
  const bilan = await ecrireLaStructure([m.constat.correction!], m.options);
  assert.deepEqual(bilan.sautees, [{ id: m.constat.id, motif: 'erreur' }]);
  assert.deepEqual(bilan.ecrites, []);
  assert.deepEqual(m.style.letterSpacing, { unit: 'PIXELS', value: 0 });
});

test('D2 une police changée pendant le chargement saute fait-faux', async () => {
  const m = monde(3);
  const charger = m.options.api.loadFontAsync;
  m.options.api.loadFontAsync = async police => {
    await charger(police);
    const nouvelle = { family: 'Autre famille', style: 'Regular' };
    await charger(nouvelle);
    m.style.fontName = nouvelle;
  };
  const bilan = await ecrireLaStructure([m.constat.correction!], m.options);
  assert.deepEqual(bilan.sautees, [{ id: m.constat.id, motif: 'fait-faux' }]);
  assert.deepEqual(m.style.letterSpacing, { unit: 'PIXELS', value: 0 });
});

test('D2 le refus de chargement pendant Historique conserve la valeur et la ligne', async () => {
  const m = monde(3);
  await ecrireLaStructure([m.constat.correction!], m.options);
  m.options.api.loadFontAsync = async () => { throw new Error('Police indisponible'); };
  const bilan = await annulerLeDernierLotDeStructure(m.options);
  assert.equal(bilan.sautees[0]?.motif, 'erreur');
  assert.deepEqual(m.style.letterSpacing, { unit: 'PERCENT', value: -2 });
  assert.equal(lireLeJournalDeStructure(m.options.stockage)?.lignes.length, 1);
});

for (const forme of [1, 2, 3, 4] as const) {
  test(`R10 forme ${forme}, Appliquer puis annuler hors UCM remet l'état initial`, async () => {
    const m = monde(forme);
    assert.ok(m.constat.correction, 'la correction vient du contrôle du kit');
    const avant = structuredClone({ liens: m.style.boundVariables, espacement: m.style.letterSpacing });
    const bilan = await ecrireLaStructure([m.constat.correction], m.options);
    assert.deepEqual(bilan.ecrites, [m.constat.id]);
    assert.deepEqual(bilan.sautees, []);
    if (forme === 1) assert.equal(m.style.boundVariables.fontStyle.id, 'V:forte');
    else if (forme === 2) assert.equal(m.style.boundVariables.letterSpacing.id, 'V:serre');
    else {
      assert.equal(m.style.boundVariables.letterSpacing, undefined);
      assert.deepEqual(m.style.letterSpacing, { unit: 'PERCENT', value: -2 });
    }
    assert.ok(lireLeJournalDeStructure(m.options.stockage));
    m.polices.clear();
    const annulation = await annulerLeDernierLotDeStructure(m.options);
    assert.deepEqual(annulation.sautees, []);
    assert.deepEqual(m.style.boundVariables, avant.liens);
    if (forme !== 4) assert.deepEqual(m.style.letterSpacing, avant.espacement);
  });

  test(`R10 forme ${forme}, un style changé saute fait-faux sans écriture`, async () => {
    const m = monde(forme);
    assert.ok(m.constat.correction);
    if (forme === 1 || forme === 4) m.style.boundVariables = { [forme === 1 ? 'fontStyle' : 'letterSpacing']: alias('V:autre') };
    else m.style.letterSpacing = { unit: 'PIXELS', value: 3 };
    const avant = structuredClone(m.style.boundVariables);
    const bilan = await ecrireLaStructure([m.constat.correction], m.options);
    assert.deepEqual(bilan.ecrites, []);
    assert.deepEqual(bilan.sautees, [{ id: m.constat.id, motif: 'fait-faux' }]);
    assert.deepEqual(m.style.boundVariables, avant);
    assert.deepEqual(m.ecritures, []);
  });
}

test('« Garder cette espace » envoie une seule demande pour une carte de quatre modes', async () => {
  poserLeDom();
  const { lireLesCorrections } = await import('../src/ui/structure/lecture');
  const { monterLesCorrections } = await import('../src/ui/structure/corrections');
  const valeurs = Object.fromEntries(['a', 'b', 'c', 'd'].map(mode => [mode, { valeur: 'Bold ' }]));
  const constats = controlerLesEspaces({
    version: 1, library: null, architecture: 'libre',
    collections: [{ cle: 'c', nom: 'Nuancier', role: null, etat: 'lue', modes: Object.keys(valeurs).map(id => ({ id, nom: id })) }],
    variables: [{ cle: 'v', nom: 'graisse/forte', collection: 'c', type: 'STRING', etat: 'presente', valeurs }],
  }, { champs: [], espaces: true, exceptions: [] });
  const element = () => document.createElement('div');
  const hotes = { manquantes: element(), crans: element(), modes: element(), scopes: element(), textes: element(), ombres: element() };
  const gardes: string[] = [];
  const rendu = monterLesCorrections({ element: element(), hotes, auChangement() {}, garderUnEcartDeJeu: id => gardes.push(id) });
  rendu.poser(lireLesCorrections(constats.flatMap(c => c.corrections ?? []), { nom: () => null, cle: () => null }, constats));
  comme(hotes.textes).querySelectorAll('button').find(b => b.textContent === 'Garder cette espace')!.dispatchEvent(new Event('click'));
  assert.equal(gardes.length, 1);
});
