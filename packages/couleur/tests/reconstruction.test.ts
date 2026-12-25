/**
 * La reconstruction des réglages d'une palette figée : les palettes les plus
 * rapides de la mesure 3a se retrouvent à l'hexa près, une couleur retouchée à
 * la main donne un écart, et la recherche s'arrête sur demande.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  clarteSelonLaTeinte,
  ecrireHexa,
  lireHexa,
  rampesDe,
  reconstruireLesReglages,
  validerRecette,
  type Palette,
  type PaletteFigee,
  type Recette,
} from '../src/index';
import { RECETTE, figerLaPalette, graineDeRecherche, tirerLesPalettes } from './tirageReconstruction';

const brute: unknown = JSON.parse(readFileSync(new URL('./fixtures/palettes-et-reglages.json', import.meta.url), 'utf8'));
const validee = validerRecette(brute);
if (!('recette' in validee)) throw new Error(`Recette du mainteneur refusée : ${JSON.stringify(validee.refus)}`);
/** La configuration du mainteneur : Light normal, Dark inversé, où la correction des textes éclaircit un 800 qui porte la référence. */
const INVERSE = validee.recette;

const TIRAGES = tirerLesPalettes(30);
const tirage = (numero: number) => TIRAGES[numero - 1];

/** La palette figée posée sur les réglages trouvés : `figees` part, le reste de l'identité demeure, et la liste de nuances de la recette ne s'écrit pas. */
function poser(figee: PaletteFigee, reglages: Partial<Palette>, intensites?: 1): Palette {
  const commune = figee.crans.length === RECETTE.crans.length && figee.crans.every((numero, rang) => numero === RECETTE.crans[rang]);
  return { id: 'p-0000000a', nom: 'Poppy', ...(commune ? {} : { crans: figee.crans }), ...reglages, ...(intensites ? { intensites } : {}) } as Palette;
}

function assertValide(palette: Palette, recette: Recette = RECETTE): void {
  const verdict = validerRecette({ ...recette, palettes: [palette] });
  assert.ok('recette' in verdict, `la palette réglée est refusée : ${JSON.stringify('refus' in verdict ? verdict.refus : null)}`);
}

function assertMemesRampes(figee: PaletteFigee, palette: Palette): void {
  const rampes = rampesDe(RECETTE, palette);
  const figees = figee.figees as { soft: { light: string[]; dark: string[] }; vivid: { light: string[]; dark: string[] } };
  for (const profil of ['soft', 'vivid'] as const) {
    for (const mode of ['light', 'dark'] as const) {
      assert.deepEqual(rampes[profil]![mode].map((cran) => cran.hexa), figees[profil][mode], `${profil} ${mode}`);
    }
  }
}

const RAPIDES_SANS_REFERENCE = [6, 7, 11, 17, 20, 21];
const RAPIDES_AVEC_REFERENCE = [12, 28];
// La palette 28 demande de 93 à 118 s selon la charge de la machine : son budget laisse cette marge.
const BUDGETS: Readonly<Record<number, number>> = { 28: 180_000 };

for (const numero of [...RAPIDES_SANS_REFERENCE, ...RAPIDES_AVEC_REFERENCE]) {
  const avecReference = RAPIDES_AVEC_REFERENCE.includes(numero);
  test(`reconstruction : la palette ${numero} de la mesure se retrouve à l'hexa près${avecReference ? ', référence connue' : ''}`, async () => {
    const complete = figerLaPalette(RECETTE, tirage(numero).palette);
    const figee: PaletteFigee = avecReference ? complete : { crans: complete.crans, figees: complete.figees };
    const resultat = await reconstruireLesReglages(RECETTE, figee, { graine: graineDeRecherche(numero), ...(BUDGETS[numero] ? { budgetMs: BUDGETS[numero] } : {}) });
    assert.ok(resultat, 'aucune piste');
    assert.equal(resultat.ecart, 0);
    assert.equal(resultat.differentes, 0);
    assert.ok(!('figees' in resultat.reglages));
    assert.ok(!('id' in resultat.reglages) && !('crans' in resultat.reglages));
    const palette = poser(figee, resultat.reglages);
    assertValide(palette);
    assertMemesRampes(complete, palette);
  });
}

/** Une couleur d'une rampe figée, changée de 40 sur le canal rouge. */
function retoucher(figee: PaletteFigee): PaletteFigee {
  const soft = figee.figees as { soft: { light: string[]; dark: string[] }; vivid: { light: string[]; dark: string[] } };
  const dark = soft.soft.dark.slice();
  const [rouge, vert, bleu] = lireHexa(dark[3])!;
  dark[3] = ecrireHexa([(rouge + 40) % 256, vert, bleu]);
  return { ...figee, figees: { ...soft, soft: { ...soft.soft, dark } } };
}

test('reconstruction : une couleur retouchée à la main donne un écart non nul, sans exception', async () => {
  const figee = retoucher(figerLaPalette(RECETTE, tirage(3).palette));
  const resultat = await reconstruireLesReglages(RECETTE, figee, { budgetMs: 2000, graine: graineDeRecherche(3) });
  assert.ok(resultat);
  assert.ok(resultat.ecart > 0);
  assert.ok(resultat.differentes >= 1);
  assertValide(poser(figee, resultat.reglages));
});

test('reconstruction : un AbortSignal interrompt la recherche', async () => {
  const figee = retoucher(figerLaPalette(RECETTE, tirage(3).palette));
  const arret = new AbortController();
  setTimeout(() => arret.abort(), 150);
  const debut = Date.now();
  await assert.rejects(
    reconstruireLesReglages(RECETTE, figee, { signal: arret.signal, graine: graineDeRecherche(3) }),
    (erreur: Error) => erreur.name === 'AbortError',
  );
  assert.ok(Date.now() - debut < 5000, 'la recherche a continué après le signal');
});

test('reconstruction : la progression est appelée, ne recule pas et finit à 1', async () => {
  const figee = figerLaPalette(RECETTE, tirage(1).palette);
  const appels: number[] = [];
  await reconstruireLesReglages(RECETTE, figee, { progression: (fraction) => appels.push(fraction), graine: graineDeRecherche(1) });
  assert.ok(appels.length >= 2);
  assert.equal(appels[appels.length - 1], 1);
  assert.ok(appels.every((valeur, rang) => valeur >= 0 && valeur <= 1 && (rang === 0 || valeur >= appels[rang - 1])));
});

test('reconstruction : le budget épuisé rend la meilleure palette trouvée', async () => {
  const figee = retoucher(figerLaPalette(RECETTE, tirage(3).palette));
  const debut = Date.now();
  const resultat = await reconstruireLesReglages(RECETTE, figee, { budgetMs: 300, graine: graineDeRecherche(3) });
  assert.ok(Date.now() - debut < 3000);
  assert.ok(resultat === null || resultat.ecart > 0);
});

test('reconstruction : une palette à une intensité se retrouve à l\'hexa près', async () => {
  for (const numero of [3, 21]) {
    const { palette: tiree } = tirage(numero);
    const palette: Palette = {
      id: tiree.id,
      reference: tiree.reference,
      derive: { lien: true, soft: tiree.derive.vivid, vivid: tiree.derive.vivid },
      intensites: 1,
    };
    assertValide(palette);
    const rampe = rampesDe(RECETTE, palette).unique!;
    const figee: PaletteFigee = {
      crans: RECETTE.crans,
      reference: palette.reference,
      figees: { light: rampe.light.map((cran) => cran.hexa), dark: rampe.dark.map((cran) => cran.hexa) },
    };
    const resultat = await reconstruireLesReglages(RECETTE, figee, { graine: graineDeRecherche(numero) });
    assert.ok(resultat, `palette ${numero}`);
    assert.equal(resultat.ecart, 0);
    assert.equal(resultat.differentes, 0);
    assert.ok(!('intensites' in resultat.reglages));
    const reglee = poser(figee, resultat.reglages, 1);
    assertValide(reglee);
    const rendu = rampesDe(RECETTE, reglee).unique!;
    assert.deepEqual(rendu.light.map((cran) => cran.hexa), rampe.light.map((cran) => cran.hexa));
    assert.deepEqual(rendu.dark.map((cran) => cran.hexa), rampe.dark.map((cran) => cran.hexa));
  }
});

test('reconstruction : sans Dark, le thème Light se retrouve et le Dark recopié diffère', async () => {
  const palette: Palette = {
    id: 'p-0000000a',
    reference: tirage(3).palette.reference,
    derive: { lien: true, soft: tirage(3).palette.derive.vivid, vivid: tirage(3).palette.derive.vivid },
    intensites: 1,
  };
  const rampe = rampesDe(RECETTE, palette).unique!;
  const figee: PaletteFigee = {
    crans: RECETTE.crans,
    reference: palette.reference,
    figees: { light: rampe.light.map((cran) => cran.hexa) },
  };
  const resultat = await reconstruireLesReglages(RECETTE, figee, { budgetMs: 5000, graine: graineDeRecherche(3) });
  assert.ok(resultat);
  const rendu = rampesDe(RECETTE, poser(figee, resultat.reglages, 1)).unique!;
  assert.deepEqual(rendu.light.map((cran) => cran.hexa), (figee.figees as { light: string[] }).light);
  assert.ok(resultat.differentes >= 1, 'le Dark recopié du Light ne peut pas être celui d\'une palette calculée');
});

test('reconstruction : une liste de nuances qui ne correspond pas aux couleurs rend null', async () => {
  const figee = figerLaPalette(RECETTE, tirage(1).palette);
  assert.equal(await reconstruireLesReglages(RECETTE, { ...figee, crans: figee.crans.slice(1) }), null);
});

for (const [nom, crans, rangs] of [
  ['trop courte', [100, 500, 900], [1, 5, 9]],
  ['hors du pas', [10, 20, 30, 40, 50], [1, 3, 5, 7, 9]],
] as const) {
  test(`reconstruction : une liste ${nom}, que les palettes libres refusent, rend null sans chercher`, async () => {
    const entiere = figerLaPalette(RECETTE, tirage(1).palette);
    const { soft, vivid } = entiere.figees as { soft: { light: string[] }; vivid: { light: string[] } };
    const garder = ({ light }: { light: string[] }) => ({ light: rangs.map((rang) => light[rang]) });
    let progressions = 0;
    const figee: PaletteFigee = { ...entiere, crans, figees: { soft: garder(soft), vivid: garder(vivid) } };
    assert.equal(await reconstruireLesReglages(RECETTE, figee, { budgetMs: 15000, progression: () => { progressions += 1; } }), null);
    assert.equal(progressions, 0);
  });
}

/** Une palette de la mesure à une intensité, et ses couleurs figées. */
function figeeUnique(numero: number): { palette: Palette; figee: PaletteFigee } {
  const { palette: tiree } = tirage(numero);
  const palette: Palette = {
    id: tiree.id,
    reference: tiree.reference,
    derive: { lien: true, soft: tiree.derive.vivid, vivid: tiree.derive.vivid },
    intensites: 1,
  };
  const rampe = rampesDe(RECETTE, palette).unique!;
  const figee: PaletteFigee = {
    crans: RECETTE.crans,
    reference: palette.reference,
    figees: { light: rampe.light.map((cran) => cran.hexa), dark: rampe.dark.map((cran) => cran.hexa) },
  };
  return { palette, figee };
}

for (const [numero, origine] of [[11, 'tailwind'], [3, 'constante']] as const) {
  test(`reconstruction : la palette ${numero} reprise garde l'origine ${origine} et ne range pas la clarté selon la teinte`, async () => {
    const { palette, figee } = figeeUnique(numero);
    assert.notEqual(clarteSelonLaTeinte(RECETTE, palette).clair, 0, 'le tirage ne montre pas la clarté selon la teinte');
    const resultat = await reconstruireLesReglages(RECETTE, figee, { graine: graineDeRecherche(numero) });
    assert.ok(resultat);
    assert.equal(resultat.ecart, 0);
    const derive = resultat.reglages.derive!.vivid;
    assert.equal(derive.origine, origine);
    assert.equal(derive.clarte, undefined, 'le moteur ajoute la clarté selon la teinte à la lecture');
  });
}

test('reconstruction : une palette à deux intensités sans réglage se reprend sans porteur rangé, Vivid portant', async () => {
  const complete = figerLaPalette(RECETTE, tirage(19).palette);
  const figee: PaletteFigee = { crans: complete.crans, figees: complete.figees };
  const resultat = await reconstruireLesReglages(RECETTE, figee, { graine: graineDeRecherche(19) });
  assert.ok(resultat);
  assert.equal(resultat.ecart, 0);
  assert.ok(!('reglages' in resultat.reglages), 'le porteur Vivid est celui du classement automatique');
  assertMemesRampes(complete, poser(figee, resultat.reglages));
});

/**
 * Le Vivid de Poppy ou d'Irene de la configuration du mainteneur, à une intensité, et ses couleurs figées depuis un
 * Dark inversé : le 800 du Dark y est la référence éclaircie par la correction des textes, plus la référence.
 */
function vividDuMainteneur(nom: string): { palette: Palette; figee: PaletteFigee } {
  const source = INVERSE.palettes.find((autre) => autre.nom === nom)!;
  const palette: Palette = {
    id: source.id,
    nom,
    reference: source.reference,
    originale: source.originale,
    derive: { lien: true, soft: source.derive.vivid, vivid: source.derive.vivid },
    intensites: 1,
    reglages: { teinte: { vivid: source.reglages!.teinte!.vivid } },
  };
  assertValide(palette, INVERSE);
  const rampe = rampesDe(INVERSE, palette).unique!;
  const figee: PaletteFigee = {
    crans: INVERSE.crans,
    reference: palette.reference,
    figees: { light: rampe.light.map((cran) => cran.hexa), dark: rampe.dark.map((cran) => cran.hexa) },
  };
  return { palette, figee };
}

const sombre = (figee: PaletteFigee): string[] => (figee.figees as unknown as { dark: string[] }).dark;
const RANG_800 = INVERSE.crans.indexOf(800);

for (const [nom, graine, ajustee] of [['Poppy', 1, '#F17562'], ['Irene', 3, '#E96AD1']] as const) {
  test(`reconstruction : ${nom} Vivid, figé depuis un Dark inversé où sa référence est éclaircie, retrouve sa référence`, async () => {
    const { palette, figee } = vividDuMainteneur(nom);
    assert.equal(sombre(figee)[RANG_800], ajustee);
    assert.ok(!sombre(figee).includes(palette.reference), 'la référence ne figure plus en Dark');
    const resultat = await reconstruireLesReglages(INVERSE, figee, { graine });
    assert.ok(resultat, 'aucune piste');
    assert.equal(resultat.ecart, 0);
    assert.equal(resultat.differentes, 0);
    assert.equal(resultat.reglages.reference, palette.reference);
    const reglee = poser(figee, resultat.reglages, 1);
    assertValide(reglee, INVERSE);
    const rendu = rampesDe(INVERSE, reglee).unique!;
    assert.deepEqual(rendu.dark.map((cran) => cran.hexa), sombre(figee));
    assert.deepEqual(rendu.light.map((cran) => cran.hexa), (figee.figees as { light: string[] }).light);
  });
}

test("reconstruction : sans référence connue, une palette figée depuis un Dark inversé n'a toujours aucun ancrage", async () => {
  const { figee } = vividDuMainteneur('Poppy');
  assert.equal(await reconstruireLesReglages(INVERSE, { crans: figee.crans, figees: figee.figees }, { budgetMs: 3000, graine: 1 }), null);
});

test("reconstruction : un cran de texte du Dark qui change de teinte ou s'assombrit n'est pas la référence éclaircie", async () => {
  const { figee } = vividDuMainteneur('Poppy');
  for (const autre of ['#F175E6', '#E03A2A']) {
    const dark = sombre(figee).slice();
    dark[RANG_800] = autre;
    const resultat = await reconstruireLesReglages(INVERSE, { ...figee, figees: { light: (figee.figees as unknown as { light: string[] }).light, dark } }, { budgetMs: 3000, graine: 1 });
    assert.equal(resultat, null, autre);
  }
});
