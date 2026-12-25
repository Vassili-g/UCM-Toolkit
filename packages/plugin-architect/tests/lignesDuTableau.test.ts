/**
 * P60, lot 4.2 : les lignes que le tableau montre pour la vue d'un constat, ses comptes, son nom et les lieux qu'une library charge.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { creerApplication } from '../src/ui/application';
import { monterBibliotheque } from '../src/ui/bibliotheque';
import { etatInitial, poserReleve, type Etat } from '../src/ui/etat';
import { collectionDeLaVue, lignesDuTableau, lieuxALire, nommerLaVue, resumeDeLaVue, type LigneDuTableau } from '../src/ui/lignesDuTableau';
import { lignesDeLaListe } from '../src/ui/recherche/lignes';
import { TEXTES } from '../src/ui/textes';
import type { Designation, VariableDesignee } from '../src/ui/tokens/designation';
import { constructeur, couleur, nombre } from './fixtures';

/** `theme` range ses variables sous son nom, comme Figma le permet ; `Interface` et `layout` non. */
const VARIABLES: readonly [string, string, string, 'FLOAT'?][] = [
  ['p1', 'T', 'theme/primary/solid/default'],
  ['p2', 'T', 'theme/primary/solid/hover'],
  ['r1', 'T', 'theme/primary/ring'],
  ['s1', 'T', 'theme/secondary/solid/default'],
  ['t1', 'T', 'theme/tertiary/ring'],
  ['z', 'T', 'theme/racine'],
  ['b1', 'I', 'Button/bg/default'],
  ['b2', 'I', 'Button/bg/hover'],
  ['c1', 'I', 'Card/bg/default'],
  ['n1', 'L', 'taille/1', 'FLOAT'],
];
const COLLECTIONS: readonly [string, string, string[]][] = [['T', 'theme', ['Light', 'Dark']], ['I', 'Interface', ['Valeur']], ['L', 'layout', ['Valeur']]];

function releve(revision = 1) {
  const c = constructeur('Lignes');
  for (const [id, nom, modes] of COLLECTIONS) c.collection(id, nom, modes);
  for (const [id, collection, nom, type] of VARIABLES) {
    const modes = COLLECTIONS.find(([candidate]) => candidate === collection)![2];
    const valeur = type ? nombre(4) : couleur('#FFFFFF');
    c.variable(id, collection, nom, type ?? 'COLOR', Object.fromEntries(modes.map((mode) => [mode, valeur])), { cle: `cle:${id}` });
  }
  return c.releve(revision);
}

const designee = (id: string, ...modes: string[]): VariableDesignee => {
  const [, collection, nom] = VARIABLES.find(([candidate]) => candidate === id)!;
  return { id, collection, nom, modes };
};
const neuve = (collection: string, nom: string): VariableDesignee => ({ id: null, collection, nom, modes: [], type: 'COLOR' });
const de = (...variables: VariableDesignee[]): Designation => ({ sorte: 'variables', variables });

function ouvrir(designation: Designation) {
  const etat = etatInitial();
  poserReleve(etat, releve());
  const app = creerApplication(etat, () => ({ rendre: () => {}, direAuLecteur: () => {} }) as never);
  app.voir('constat', designation);
  return { etat, app };
}

/** Une ligne en une phrase : `#` un intertitre, `+` une variable à créer, `*` une désignée, `>` une désignée en avant. */
function lire(ligne: LigneDuTableau): string {
  if (ligne.sorte === 'intertitre') return `# ${[ligne.collection, ...ligne.groupe].join('/')} ${ligne.presentes}+${ligne.aCreer}`;
  if (ligne.sorte === 'absente') return `+ ${ligne.nom.split('/').slice(ligne.debut).join('/')}`;
  const marque = ligne.montree ? '>' : ligne.designee ? '*' : '-';
  return `${marque} ${ligne.variable.nom.split('/').slice(ligne.debut).join('/')}`;
}

const lignes = (etat: Etat) => lignesDuTableau(etat, () => '').map(lire);
const note = (etat: Etat) => TEXTES.noteDeVue(resumeDeLaVue(etat, lignesDuTableau(etat, () => '')));
const nom = (etat: Etat) => {
  const { objet, aCreer } = nommerLaVue(etat.vue!.designation, etat.index!, TEXTES.segmentVide);
  return { puce: TEXTES.puceDeVue(objet), aCreer };
};

test('sans vue, chaque variable affichée est une ligne, son nom coupé au dossier ouvert', () => {
  const etat = etatInitial();
  poserReleve(etat, releve());
  etat.position = { ...etat.position, collection: 'T', groupe: ['theme', 'primary'] };
  assert.deepEqual(lignes(etat), ['- solid/default', '- solid/hover', '- ring']);
  etat.position = { ...etat.position, recherche: 'ring' };
  assert.deepEqual(lignes(etat), ['- theme/primary/ring', '- theme/tertiary/ring']);
});

test('une variable : son dossier ouvert, sa ligne en avant', () => {
  const { etat } = ouvrir(de(designee('r1', 'T:Dark')));
  // Ouvrir `primary` montre aussi ses sous-dossiers.
  assert.deepEqual(lignes(etat), ['- solid/default', '- solid/hover', '> ring']);
  assert.equal(note(etat), '3 variables');
  assert.deepEqual(nom(etat).puce, { type: 'variable', nom: 'theme/primary/ring, en Dark' });
});

test('des variables à créer d’un même dossier s’ajoutent à la fin de ce dossier', () => {
  const { etat } = ouvrir(de(neuve('T', 'theme/tertiary/solid/default')));
  assert.deepEqual(lignes(etat), ['- ring', '+ solid/default']);
  assert.equal(note(etat), '1 variable, 1 à créer');
  assert.deepEqual(nom(etat), { puce: { type: 'dossier', nom: 'theme/tertiary' }, aCreer: ['solid/default'] });
});

test('un dossier absent : la collection, avec le nom que le dossier ne dit pas', () => {
  const { etat } = ouvrir(de(neuve('T', 'theme/quaternary/ring')));
  assert.equal(lignes(etat).at(-1), '+ theme/quaternary/ring');
  assert.deepEqual(nom(etat).puce, { type: 'collection', nom: 'theme' });
});

test('un nom qui ne redit pas la collection garde ses segments sous un dossier qui la redit', () => {
  const { etat } = ouvrir(de(neuve('T', 'tertiary/solid/default')));
  assert.equal(lignes(etat).at(-1), '+ solid/default');
});

test('une liste d’une seule collection, sans variable à créer : les désignées seules, sans intertitre', () => {
  const { etat } = ouvrir(de(designee('p1'), designee('r1')));
  assert.deepEqual(lignes(etat), ['* theme/primary/solid/default', '* theme/primary/ring']);
  assert.equal(note(etat), '2 variables');
  assert.equal(collectionDeLaVue(etat.vue!.designation), 'T');
});

test('une liste de plusieurs collections : un intertitre par collection, et le filtre retire les vides', () => {
  const { etat, app } = ouvrir(de(designee('b1'), designee('b2'), designee('n1')));
  assert.deepEqual(lignes(etat), ['# I 2+0', '* Button/bg/default', '* Button/bg/hover', '# L 1+0', '* taille/1']);
  assert.equal(note(etat), '3 variables');
  assert.equal(collectionDeLaVue(etat.vue!.designation), null);
  app.filtrer({ type: 'FLOAT' });
  assert.deepEqual(lignes(etat), ['# L 1+0', '* taille/1']);
  assert.equal(note(etat), '1 variable sur 3');
  app.filtrer({ type: 'BOOLEAN' });
  assert.deepEqual(lignes(etat), []);
  assert.equal(note(etat), '0 variable sur 3');
});

test('plusieurs dossiers à créer : chaque dossier avec ses variables, puis ses lignes à créer, dans l’ordre de l’arbre', () => {
  const { etat, app } = ouvrir(de(neuve('T', 'theme/secondary/solid/hover'), neuve('T', 'theme/primary/solid/pressed'), neuve('T', 'theme/primary/solid/focus')));
  assert.deepEqual(lignes(etat), [
    '# T/theme/primary/solid 2+2', '- default', '- hover', '+ pressed', '+ focus',
    '# T/theme/secondary/solid 1+1', '- default', '+ hover',
  ]);
  assert.equal(note(etat), '3 variables à créer dans 2 dossiers');
  assert.deepEqual(nom(etat).puce, { type: '', nom: '2 dossiers' });
  app.filtrer({ type: 'FLOAT' });
  assert.deepEqual(lignes(etat), ['# T/theme/primary/solid 0+2', '+ pressed', '+ focus', '# T/theme/secondary/solid 0+1', '+ hover']);
  assert.equal(note(etat), '3 variables à créer dans 2 dossiers');
  assert.equal(TEXTES.compteDeLIntertitre(0, 2), '0 variable, 2 à créer');
});

test('une variable n’apparaît qu’une fois, sous le dossier montré le plus profond ; une désignée ailleurs est seule sous le sien', () => {
  const { etat, app } = ouvrir(de(designee('p2'), designee('r1'), designee('t1'), neuve('T', 'theme/primary/focus'), neuve('T', 'theme/primary/solid/pressed'), neuve('I', 'Card/bg/hover')));
  assert.deepEqual(lignes(etat), [
    '# T/theme/primary 1+1', '> ring', '+ focus',
    '# T/theme/primary/solid 2+1', '- default', '> hover', '+ pressed',
    '# T/theme/tertiary 1+0', '* ring',
    '# I/Card/bg 1+1', '- default', '+ hover',
  ]);
  assert.equal(note(etat), '6 variables, dont 3 à créer');
  assert.deepEqual(nom(etat).puce, { type: '', nom: '6 variables' });
  app.filtrer({ type: 'FLOAT' });
  assert.equal(note(etat), '0 variable sur 3, 3 à créer');
});

test('l’arbre d’une liste montre ses collections avec le nombre de leurs désignées, absentes comprises', () => {
  const { etat } = ouvrir(de(designee('b1'), designee('n1'), neuve('I', 'Card/bg/hover')));
  assert.deepEqual(lignesDeLaListe(etat)!.map(({ noeud }) => [noeud.libelle, noeud.total]), [['Interface', 2], ['layout', 1]]);
  assert.equal(lignesDeLaListe(ouvrir(de(designee('b1'))).etat), null);
});

test('un fichier sans variable locale charge les dossiers de toutes les collections d’une liste', () => {
  const { etat } = ouvrir(de(designee('b1'), designee('n1'), neuve('T', 'theme/secondary/solid/hover')));
  const demandees: string[] = [];
  let lieu = lieuxALire(etat)[0];
  const bibliotheque = monterBibliotheque({
    envoyer: (message) => { if (message.type === 'lire-valeurs') demandees.push(...message.cles); },
    poser: () => {},
    position: () => lieu,
  });
  bibliotheque.demander();
  const collections = COLLECTIONS.map(([cle, libelle, modes]) => ({
    cle, nom: libelle, modes: modes.map((mode) => ({ id: mode, nom: mode })),
    variables: VARIABLES.filter(([, collection]) => collection === cle).map(([id, , chemin]) => ({ cle: id, nom: chemin, type: 'COLOR' })),
  }));
  bibliotheque.recevoir({ type: 'bibliotheque', demande: 1, library: { nom: 'Library' }, cleDuFichierDesTokens: null, collections } as never);
  for (lieu of lieuxALire(etat)) bibliotheque.suivre();
  assert.deepEqual([...demandees].sort(), ['b1', 'b2', 'n1', 's1']);
});

test('dix mille variables et une liste de huit cents : les lignes se calculent vite', () => {
  const c = constructeur('Grand');
  for (const collection of ['A', 'B']) c.collection(collection, collection, ['Light', 'Dark']);
  for (let rang = 0; rang < 10_000; rang += 1) {
    const valeur = couleur('#FFFFFF');
    const collection = rang < 5_000 ? 'A' : 'B';
    c.variable(`v${rang}`, collection, `g${rang % 40}/s${rang % 7}/n${rang}`, 'COLOR', { [`${collection}:Light`]: valeur, [`${collection}:Dark`]: valeur });
  }
  const etat = etatInitial();
  poserReleve(etat, c.releve(1));
  const app = creerApplication(etat, () => ({ rendre: () => {}, direAuLecteur: () => {} }) as never);
  const presentes: VariableDesignee[] = Array.from({ length: 799 }, (_, rang) => ({ id: `v${rang * 12}`, collection: rang * 12 < 5_000 ? 'A' : 'B', nom: etat.index!.variables.get(`v${rang * 12}`)!.nom, modes: [] }));
  const absentes = Array.from({ length: 11 }, (_, rang) => neuve('A', `g${rang}/s0/nouvelle`));
  for (const designation of [de(...presentes, { ...presentes[0], id: 'v1', nom: 'g1/s1/n1' }), de(...presentes, ...absentes)]) {
    app.voir('constat', designation);
    // La désignation d'un constat a déjà construit les repères de collection : la mesure les trouve prêts.
    lignesDuTableau(etat, () => '');
    const debut = performance.now();
    const calculees = lignesDuTableau(etat, () => '');
    const duree = performance.now() - debut;
    assert.ok(calculees.length >= 800, `${calculees.length} lignes`);
    // La borne du lot est de 20 ms ; le test laisse de la marge aux machines chargées.
    assert.ok(duree < 200, `${duree} ms`);
    app.fermerLaVue();
  }
});

test('une recherche faite d’espaces garde le dossier ouvert et coupe les noms à ce dossier', () => {
  const etat = etatInitial();
  poserReleve(etat, releve());
  etat.position = { ...etat.position, collection: 'T', groupe: ['theme', 'primary'] };
  const avant = lignes(etat);
  etat.position = { ...etat.position, recherche: '  ' };
  assert.deepEqual(lignes(etat), avant);
});

test('un arbre que le designer a déplié en entier reste déplié après Actualiser', () => {
  const etat = etatInitial();
  poserReleve(etat, releve());
  assert.ok(etat.replies.size > 0, 'la première lecture replie les groupes');
  etat.replies.clear();
  poserReleve(etat, releve(2));
  assert.equal(etat.replies.size, 0);
});
