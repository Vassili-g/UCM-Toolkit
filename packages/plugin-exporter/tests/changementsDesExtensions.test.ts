/** Les changements d'une collection étendue : ses surcharges, valeur héritée comprise, et sa parente. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { changementsDuContenu } from '../src/tokens/baseDesChangements';
import { aplatirLesTokens, comparerLesTokens, type TokensAplatis } from '../src/tokens/changements';
import { createBandeDesChangements } from '../src/ui/components/BandeDesChangements';
import { monter } from './aides/interfaceMontee';
import { alias, collection, exporterLeFichier, extension, rgba, variable } from './fichierDeVariables';

const ROSE = rgba(1, 0.5, 0.5, 1);
const VERT = rgba(0, 1, 0, 1);

/** `corail` et `ocre` : leurs surcharges de `fond`, par rang de mode ; `null` retire la collection étendue. */
async function aplati({ corail = {}, ocre = null, ocreSousMarque = false }: {
  corail?: Record<number, ReturnType<typeof rgba>>; ocre?: Record<number, ReturnType<typeof rgba>> | null; ocreSousMarque?: boolean;
}): Promise<TokensAplatis> {
  const marque = collection('marque', 'Marque', ['Clair', 'Sombre']);
  const etendue = extension('corail', 'Corail', marque, marque, { fond: corail });
  const collections = [marque, etendue, ...(ocre === null ? [] : [extension('ocre', 'Ocre', ocreSousMarque ? marque : etendue, marque, { fond: ocre })])];
  const variables = [variable(marque, 'fond', 'fond', 'COLOR', [rgba(1, 0, 0, 1), rgba(0, 0, 1, 1)])];
  return aplatirLesTokens(JSON.parse((await exporterLeFichier({ fichier: { collections, variables, textStyles: [] } })).content));
}

/** Le texte de chaque ligne de la feuille que la bande ouvre. */
function lignesAffichees(avant: TokensAplatis, apres: TokensAplatis): string[] {
  monter();
  const ui = createBandeDesChangements({ onActualiser() {} });
  document.body.append(ui.element);
  ui.mettre(changementsDuContenu(apres, { etat: 'non-lu', raison: 'Dépôt non choisi' }, null, { aplati: avant } as Parameters<typeof changementsDuContenu>[3]), []);
  comme(ui.element.querySelector('.bande-element')).clic();
  return Array.from(document.body.querySelectorAll('.ligne-changement')).map((ligne) => comme(ligne).textContent);
}

test('une surcharge changée montre sa collection étendue, son mode, la couleur publiée et celle à publier', async () => {
  const lignes = lignesAffichees(await aplati({ corail: { 0: ROSE } }), await aplati({ corail: { 0: VERT } }));
  assert.equal(lignes.length, 1);
  assert.match(lignes[0], /corail · clair.*#FF8080.*#00FF00/s);
});

test('une surcharge ajoutée ou retirée montre la valeur héritée de l’autre côté, celle de la parente la plus proche', async () => {
  const sans = await aplati({ corail: { 0: ROSE }, ocre: {} });
  const avec = await aplati({ corail: { 0: ROSE }, ocre: { 0: VERT, 1: VERT } });
  assert.deepEqual(comparerLesTokens(sans, avec).map(({ extension: nom, mode, lectures }) => [nom, mode, lectures?.avant.h, lectures?.apres.h]), [
    ['ocre', 'clair', '#FF8080FF', '#00FF00FF'], ['ocre', 'sombre', '#0000FFFF', '#00FF00FF'],
  ]);
  assert.deepEqual(comparerLesTokens(avec, sans).map(({ mode, lectures }) => [mode, lectures?.avant.h, lectures?.apres.h]), [
    ['clair', '#00FF00FF', '#FF8080FF'], ['sombre', '#00FF00FF', '#0000FFFF'],
  ]);
});

test('une collection étendue rattachée à une autre parente donne une ligne, ajoutée ou retirée aussi', async () => {
  const sousCorail = await aplati({ corail: { 1: ROSE }, ocre: { 0: VERT } });
  const sousMarque = await aplati({ corail: { 1: ROSE }, ocre: { 0: VERT }, ocreSousMarque: true });
  const lignes = lignesAffichees(sousCorail, sousMarque);
  assert.equal(lignes.length, 1);
  assert.match(lignes[0], /Collection parente de ocre.*corail.*marque/s);
  assert.deepEqual(comparerLesTokens(await aplati({}), await aplati({ ocre: {} })), [
    { nature: 'collection-parente', prefixe: 'marque', extension: 'ocre', defauts: { apres: 'corail' } },
  ]);
  assert.deepEqual(comparerLesTokens(sousCorail, sousCorail), []);
});

test('un envoi rangé avant ces champs garde une seule ligne pour la variable, et aucune parente inventée', async () => {
  const ancien = await aplati({ corail: { 0: ROSE }, ocre: {} });
  delete ancien.n;
  for (const feuille of ancien.f) delete feuille.x;
  const entrees = comparerLesTokens(ancien, await aplati({ corail: { 0: VERT }, ocre: {}, ocreSousMarque: true }));
  assert.deepEqual(entrees.map(({ nature, extension: nom }) => [nature, nom]), [['modifiee', undefined]]);
});

// exporter-tokens-changements-024 et 025
async function documentAvecAlias(surcharges: Record<string, unknown>) {
  const marque = collection('marque', 'Marque', ['Clair', 'Sombre']);
  const palette = collection('palette', 'Palette', ['Clair', 'Sombre']);
  const variables = [
    variable(palette, 'rouge-bleu', 'rouge-bleu', 'COLOR', [rgba(1, 0, 0, 1), rgba(0, 0, 1, 1)]),
    variable(marque, 'source', 'source', 'COLOR', [rgba(0, 0, 1, 1), rgba(0, 0, 1, 1)]),
    variable(marque, 'fond', 'fond', 'COLOR', [alias('source'), alias('source')]),
  ];
  const corail = extension('corail', 'Corail', marque, marque, surcharges as never);
  const sortie = await exporterLeFichier({ fichier: { collections: [marque, palette, corail], variables, textStyles: [] } });
  return JSON.parse(sortie.content);
}
const ligneDeFond = (avant: unknown, apres: unknown) => comparerLesTokens(aplatirLesTokens(avant as never), aplatirLesTokens(apres as never))
  .find((changement) => changement.apres?.p === 'marque.fond' && changement.extension === 'corail');

test('exporter-tokens-changements-024 : l’ancienne couleur d’une surcharge est celle que l’extension rendait, alias résolu dans l’extension', async () => {
  const source = { source: { 0: rgba(1, 0, 0, 1) } };
  const ligne = ligneDeFond(await documentAvecAlias(source), await documentAvecAlias({ ...source, fond: { 0: rgba(0, 1, 0, 1) } }));
  assert.ok(ligne);
  assert.equal(ligne.lectures?.avant.h, '#FF0000FF');
  assert.equal(ligne.lectures?.apres.h, '#00FF00FF');
});

test('exporter-tokens-changements-025 : l’alias d’une surcharge vers une autre collection se lit dans le même mode', async () => {
  const ligne = ligneDeFond(await documentAvecAlias({ fond: { 1: rgba(0, 0, 0, 1) } }), await documentAvecAlias({ fond: { 1: alias('rouge-bleu') } }));
  assert.ok(ligne);
  assert.equal(ligne.mode, 'sombre');
  assert.equal(ligne.lectures?.apres.h, '#0000FFFF');
});

// exporter-tokens-changements-026
async function ligneHeritee(modes: string[], nomExtension: string) {
  const marque = collection('marque', 'Marque', modes);
  const variables = [
    variable(marque, 'source', 'source', 'COLOR', [rgba(0, 0, 1, 1), rgba(0, 0, 1, 1)]),
    variable(marque, 'fond', 'fond', 'COLOR', [alias('source'), alias('source')]),
  ];
  const exporter = async (surcharges: Record<string, unknown>) => {
    const etendue = extension(nomExtension.toLowerCase(), nomExtension, marque, marque, surcharges as never);
    return JSON.parse((await exporterLeFichier({ fichier: { collections: [marque, etendue], variables, textStyles: [] } })).content);
  };
  const source = { source: { 1: rgba(1, 0, 0, 1) } };
  const lignes = comparerLesTokens(aplatirLesTokens(await exporter(source)), aplatirLesTokens(await exporter({ ...source, fond: { 1: VERT } })))
    .filter((changement) => changement.apres?.p === 'marque.fond' && changement.extension !== undefined);
  assert.equal(lignes.length, 1);
  return lignes[0];
}

test('exporter-tokens-changements-026 : un mode « __proto__ » garde la valeur héritée de l’extension', async () => {
  const ligne = await ligneHeritee(['Clair', '__proto__'], 'Corail');
  assert.equal(ligne.mode, '__proto__');
  assert.equal(ligne.lectures?.avant.h, '#FF0000FF');
  assert.equal(ligne.lectures?.apres.h, '#00FF00FF');
});

test('exporter-tokens-changements-026 : une extension « constructor » garde la valeur héritée', async () => {
  const ligne = await ligneHeritee(['Clair', 'Sombre'], 'Constructor');
  assert.equal(ligne.extension, 'constructor');
  assert.equal(ligne.lectures?.avant.h, '#FF0000FF');
  assert.equal(ligne.lectures?.apres.h, '#00FF00FF');
});

test('une variable renommée dont la surcharge change garde la ligne de la surcharge (audit exporter-tokens-changements-030)', async () => {
  const fichier = async (nom: string, surcharge: ReturnType<typeof rgba>) => {
    const marque = collection('marque', 'Marque', ['Clair', 'Sombre']);
    const variables = [{ ...variable(marque, 'cle-fond-stable', nom, 'COLOR', [rgba(1, 0, 0, 1), rgba(0, 0, 1, 1)]), key: 'cle-fond-stable' } as ReturnType<typeof variable>];
    const corail = extension('corail', 'Corail', marque, marque, { 'cle-fond-stable': { 0: surcharge } });
    return aplatirLesTokens(JSON.parse((await exporterLeFichier({ fichier: { collections: [marque, corail], variables, textStyles: [] } })).content));
  };
  const avant = await fichier('fond', ROSE);
  const apres = await fichier('surface', VERT);
  assert.ok(comparerLesTokens(avant, apres).some((c) => c.extension === 'corail' && c.mode === 'clair'));
  assert.ok(lignesAffichees(avant, apres).some((ligne) => /corail · clair.*#FF8080.*#00FF00/s.test(ligne)));
});

test('un alias hérité d’une extension parente se résout dans l’extension lue quand elle surcharge sa cible (audit exporter-tokens-changements-032)', async () => {
  const fichier = async (avecFondRouge: boolean) => {
    const marque = collection('marque', 'Marque', ['Clair', 'Sombre']);
    const corail = extension('corail', 'Corail', marque, marque, { fond: { 0: alias('source') } } as never);
    const ocre = extension('ocre', 'Ocre', corail, marque, { source: { 0: VERT }, ...(avecFondRouge ? { fond: { 0: rgba(1, 0, 0, 1) } } : {}) } as never);
    const variables = [
      variable(marque, 'source', 'source', 'COLOR', [rgba(0, 0, 1, 1), rgba(0, 0, 1, 1)]),
      variable(marque, 'fond', 'fond', 'COLOR', [rgba(0, 0, 0, 1), rgba(0, 0, 0, 1)]),
    ];
    return aplatirLesTokens(JSON.parse((await exporterLeFichier({ fichier: { collections: [marque, corail, ocre], variables, textStyles: [] } })).content));
  };
  const lignes = comparerLesTokens(await fichier(false), await fichier(true)).filter((c) => c.apres?.p === 'marque.fond' && c.extension === 'ocre');
  assert.equal(lignes.length, 1);
  assert.equal(lignes[0].lectures?.avant.h, '#00FF00FF', 'la valeur héritée est celle d’Ocre, pas celle de Corail');
  assert.equal(lignes[0].lectures?.apres.h, '#FF0000FF');
  const retrait = comparerLesTokens(await fichier(true), await fichier(false)).filter((c) => c.apres?.p === 'marque.fond' && c.extension === 'ocre');
  assert.equal(retrait[0].lectures?.apres.h, '#00FF00FF');
});

// exporter-tokens-changements-035 : un seul mode, la première extension n'est un axe qu'une fois ajoutée.
async function aplatiAUnMode(avecCorail: boolean): Promise<{ aplati: TokensAplatis; contenu: string }> {
  const theme = collection('theme', 'Theme', ['Base']);
  const corail = extension('corail', 'Corail', theme, theme, {});
  const variables = [variable(theme, 'fond', 'fond', 'COLOR', [rgba(1, 0, 0, 1)])];
  const sortie = await exporterLeFichier({ fichier: { collections: avecCorail ? [theme, corail] : [theme], variables, textStyles: [] } });
  return { aplati: aplatirLesTokens(JSON.parse(sortie.content)), contenu: sortie.content };
}

test('exporter-tokens-changements-035 : la première extension d’une collection à un seul mode donne une ligne, ajoutée ou retirée', async () => {
  const sans = await aplatiAUnMode(false);
  const avec = await aplatiAUnMode(true);
  assert.notEqual(sans.contenu, avec.contenu);
  assert.deepEqual(comparerLesTokens(sans.aplati, avec.aplati), [
    { nature: 'collection-parente', prefixe: 'theme', extension: 'corail', defauts: { apres: 'base' } },
  ]);
  assert.deepEqual(comparerLesTokens(avec.aplati, sans.aplati), [
    { nature: 'collection-parente', prefixe: 'theme', extension: 'corail', defauts: { avant: 'base' } },
  ]);
  const bande = changementsDuContenu(avec.aplati, { etat: 'non-lu', raison: 'Dépôt non choisi' }, null, { aplati: sans.aplati } as Parameters<typeof changementsDuContenu>[3]);
  assert.equal(bande.identique, false);
});
