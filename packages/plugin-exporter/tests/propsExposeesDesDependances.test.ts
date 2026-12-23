/**
 * Les props qu'une dépendance tient de ses instances exposées, dans l'échantillon du composant qui la pose. Le dessin est inventé :
 * « Button » expose sa pièce « .sizeWrapperButton », qui expose deux « Icon ». Chaque cas exporte « Button » seul, puis
 * « Alerte » qui le pose : les clés d'`args` se jugent contre le vrai contrat de la dépendance.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { generer, tirerSpec } from '../../plugin-socle/tests/generateur/generateur';
import {
  ajouterUnJeu, calqueDe, echanger, idDeCopie, instancier, poserUnCalque, poserUnePropriete, surcharger, viderUnCalque,
} from '../../plugin-socle/tests/generateur/capacites';
import { actualiserInventaires, actualiserLesCouleurs, dresserCarte, ref, resoudreLesModes } from '../../plugin-socle/tests/generateur/modele';
import { ecrireReglesDuBanc } from '../../plugin-socle/tests/generateur/regles';
import { ajouterUneRegleFixe, ajouterUneRegleIcone, poserLaTailleDeLIcone } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';

const RACINE = { layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' };
const GLYPHE = 'Glyph#7:0';
const ICONE_GAUCHE = 'iconLeft#1:0';
const ICONE_DROITE = 'iconRight#1:1';
const LIBELLE = 'label#1:2';

/** Le calque de la pièce posée par « Alerte » dans son variant `v`, et ceux de ses deux icônes pour la variante de pièce donnée. */
const POSE = 'pose';
const PIECE = idDeCopie(POSE, 'piece-0');
const gauche = (rang = 0) => idDeCopie(PIECE, `gauche-${rang}`);
const droite = (rang = 0) => idDeCopie(PIECE, `droite-${rang}`);

type Options = {
  /** Une prop de « Button » qui prend le nom d'une prop exposée. */
  glypheDeButton?: boolean;
  /** Dessine ce que « Alerte » pose, après les maîtres et avant ses instances. */
  avant?: (doc: DocumentGenere) => void;
  sansExposition?: boolean;
  /** Range les icônes de la pièce dans un cadre, dont le slot entre alors dans le préfixe d'une clé. */
  encadrees?: boolean;
};

function dessin({ glypheDeButton = false, sansExposition = false, encadrees = false, avant }: Options = {}): DocumentGenere {
  const doc = generer(22104, { ...tirerSpec(22104, 1), nom: 'Alerte', anatomie: ['texte'], construction: ['direct'], variantes: 2, profondeur: 1, wrapperTaille: undefined, axes: [] });
  for (const id of ['v', 'v-bis']) {
    viderUnCalque(doc, id);
    Object.assign(calqueDe(doc, id).props, { ...RACINE, fills: [], strokes: [], boundVariables: {} });
  }
  let compteur = 10000;
  const creer = (id: string, type: string, name: string, parent: string, props: Record<string, any> = {}) => poserUnCalque(doc, parent, { id, type, name, props });
  const regles = (nom: string) => ecrireReglesDuBanc(creer, () => compteur++, nom, 'bibliotheque', [], [], []);
  const texte = (id: string, parent: string, nom: string) => creer(id, 'TEXT', nom, parent, { characters: nom, componentPropertyReferences: {} });
  const composant = (id: string, nom: string) => creer(id, 'COMPONENT', nom, 'bibliotheque', { ...RACINE, key: `cle-${id}`, remote: false, componentPropertyDefinitions: {} });
  const jeu = (id: string, nom: string, axe: string, valeurs: string[], definitions: Record<string, any> = {}) => {
    const ensemble = ajouterUnJeu(doc, { id, nom, variantes: valeurs.map((valeur, rang) => ({ id: `${id}-${rang}`, valeurs: { [axe]: valeur }, props: { ...RACINE } })) });
    Object.assign(ensemble.props.componentPropertyDefinitions, definitions);
    return ensemble;
  };
  const exposer = (id: string, variant: string) => {
    calqueDe(doc, id).props.isExposedInstance = true;
    (calqueDe(doc, variant).props.exposedInstances ??= []).push(ref(id));
  };

  composant('etoile', 'etoile');
  composant('coeur', 'coeur');
  jeu('icone', 'Icon', 'Size', ['Small', 'Big'], { [GLYPHE]: { type: 'INSTANCE_SWAP', defaultValue: 'etoile', preferredValues: [] } });
  for (const rang of [0, 1]) instancier(doc, { id: `trace-${rang}`, parent: `icone-${rang}`, maitre: 'etoile', name: 'trace', props: { componentPropertyReferences: { mainComponent: GLYPHE } } });
  regles('Icon');

  jeu('wrapper', '.sizeWrapperButton', 'Size', ['Small', 'Big']);
  for (const rang of [0, 1]) {
    const parent = encadrees ? creer(`bloc-${rang}`, 'FRAME', 'bloc', `wrapper-${rang}`, { ...RACINE }).id : `wrapper-${rang}`;
    instancier(doc, { id: `gauche-${rang}`, parent, maitre: 'icone-0', name: 'iconLeft' });
    texte(`suivant-${rang}`, `wrapper-${rang}`, 'Suivant');
    instancier(doc, { id: `droite-${rang}`, parent, maitre: 'icone-0', name: 'iconRight' });
    if (!sansExposition) for (const id of [`gauche-${rang}`, `droite-${rang}`]) exposer(id, `wrapper-${rang}`);
  }

  jeu('bouton', 'Button', 'Color', ['Info', 'Danger'], {
    [ICONE_GAUCHE]: { type: 'BOOLEAN', defaultValue: true },
    [ICONE_DROITE]: { type: 'BOOLEAN', defaultValue: true },
    [LIBELLE]: { type: 'BOOLEAN', defaultValue: true },
    ...(glypheDeButton ? { 'Glyph#9:0': { type: 'TEXT', defaultValue: 'x' } } : {}),
  });
  for (const rang of [0, 1]) {
    instancier(doc, { id: `piece-${rang}`, parent: `bouton-${rang}`, maitre: 'wrapper-0', name: '.sizeWrapperButton' });
    if (!sansExposition) exposer(`piece-${rang}`, `bouton-${rang}`);
  }
  regles('Button');
  regles('Alerte');

  avant?.(doc);
  instancier(doc, { id: POSE, parent: 'v', maitre: 'bouton-0', name: 'Button' });
  instancier(doc, { id: 'pose-bis', parent: 'v-bis', maitre: 'bouton-0', name: 'Button' });
  return doc;
}

function finir(doc: DocumentGenere): DocumentGenere {
  resoudreLesModes(doc);
  actualiserLesCouleurs(doc);
  actualiserInventaires(doc);
  doc.oracle = dresserCarte(doc, [], []);
  return doc;
}

/** L'export d'un composant se lit sur sa page : les règles de « Button » vivent avec lui, dans la bibliothèque. */
async function exporter(doc: DocumentGenere, selection: string) {
  doc.selection = [selection];
  doc.page = calqueDe(doc, selection).parent!;
  return (await analyserLeDessin(doc)).contrat;
}

/** Les usages de dépendance des échantillons, dans l'ordre des variants. */
const usages = (contrat: any): any[] => contrat.variants.map((variant: any) => contrat.samples[variant.sample].composes[0]);

/** Chaque clé d'`args` est publiée par la dépendance, et les clés publiées gardent l'ordre de ses `props`. */
function verifierLaParite(args: Record<string, unknown>, dependance: any, dessinLu: string): void {
  const publiees = Object.keys(dependance.props);
  for (const cle of Object.keys(args)) assert.ok(publiees.includes(cle), `${dessinLu} : « ${cle} » absente de ${publiees.join(', ')}`);
  const exposees = publiees.filter((cle) => dependance.props[cle].source);
  assert.deepEqual(Object.keys(args).filter((cle) => exposees.includes(cle)), exposees.filter((cle) => cle in args), `${dessinLu} : ordre des props exposées`);
}

test('les args d’une dépendance portent les props de ses instances exposées, aux clés de son propre export', async () => {
  const doc = dessin({ glypheDeButton: true });
  // Ce que l'instance posée porte réellement : la pièce en `Big`, puis une icône agrandie et un glyphe échangé.
  echanger(doc, PIECE, 'wrapper-1');
  echanger(doc, gauche(1), 'icone-1');
  poserUnePropriete(doc, droite(1), GLYPHE, 'coeur');
  finir(doc);
  const bouton = await exporter(doc, 'bouton');
  const alerte = await exporter(doc, 'jeu');
  const [modifie, defaut] = usages(alerte);

  verifierLaParite(modifie.args, bouton, 'Alerte, variant v');
  verifierLaParite(defaut.args, bouton, 'Alerte, variant v-bis');
  assert.deepEqual(modifie.args, {
    color: 'info', iconLeft: true, iconRight: true, label: true, glyph: 'x',
    size: 'big', iconleftSize: 'big', sizewrapperbuttonGlyph: 'etoile', iconrightSize: 'small', iconrightGlyph: 'coeur',
  });
  assert.deepEqual(defaut.args, {
    color: 'info', iconLeft: true, iconRight: true, label: true, glyph: 'x',
    size: 'small', iconleftSize: 'small', sizewrapperbuttonGlyph: 'etoile', iconrightSize: 'small', iconrightGlyph: 'etoile',
  });
  assert.equal(modifie.swaps, undefined, 'le glyphe qu’`args` nomme ne se répète pas');
});

test('une instance exposée rangée dans un cadre prend le préfixe que l’export de la dépendance lui donne', async () => {
  const doc = finir(dessin({ encadrees: true }));
  const bouton = await exporter(doc, 'bouton');
  const [usage] = usages(await exporter(doc, 'jeu'));
  verifierLaParite(usage.args, bouton, 'icônes encadrées');
  assert.deepEqual(Object.keys(usage.args).sort(), Object.keys(bouton.props).sort());
});

test('un texte saisi dans une pièce exposée par la dépendance est publié, situé par ses calques', async () => {
  const doc = dessin();
  surcharger(doc, POSE, idDeCopie(PIECE, 'suivant-0'), 'characters', 'Action');
  finir(doc);
  const [usage, autre] = usages(await exporter(doc, 'jeu'));
  assert.deepEqual(usage.overrides, [{ figmaPath: ['.sizeWrapperButton', 'Suivant'], text: 'Action' }]);
  assert.equal(usage.composes, undefined, 'la pièce de la dépendance n’ouvre aucune entrée');
  assert.equal(autre.overrides, undefined);
});

test('un texte saisi dans une pièce du composant exporté reste dans l’échantillon de la pièce, sans doublon', async () => {
  const doc = dessin({
    avant: (dessinLu) => {
      poserUnCalque(dessinLu, 'bibliotheque', { id: 'bandeau', type: 'COMPONENT', name: '.Bandeau', props: { ...RACINE, key: 'cle-bandeau', remote: false, componentPropertyDefinitions: {} } });
      poserUnCalque(dessinLu, 'bandeau', { id: 'titre', type: 'TEXT', name: 'Titre', props: { characters: 'Titre', componentPropertyReferences: {} } });
      instancier(dessinLu, { id: 'entete', parent: 'v', maitre: 'bandeau', name: '.Bandeau' });
      instancier(dessinLu, { id: 'entete-bis', parent: 'v-bis', maitre: 'bandeau', name: '.Bandeau' });
      surcharger(dessinLu, 'entete', idDeCopie('entete', 'titre'), 'characters', 'Attention');
    },
  });
  finir(doc);
  const alerte = await exporter(doc, 'jeu');
  const textes = JSON.stringify(alerte.samples).split('Attention').length - 1;
  assert.equal(textes, 1);
  const echantillon = alerte.samples[alerte.variants[0].sample];
  assert.equal(echantillon.pieces[0].text[0].value, 'Attention');
  assert.deepEqual(echantillon.composes.map((usage: any) => usage.component), ['Button']);
});

test('une prop qu’une règle @fixed retire du contrat de la dépendance n’entre pas dans args', async () => {
  const doc = dessin();
  // Le texte de la cible suit la forme des props exportées : `iconleft-size` donne `iconleftSize`.
  ajouterUneRegleFixe(doc, 'Button', 'iconleft-size');
  finir(doc);
  const bouton = await exporter(doc, 'bouton');
  assert.equal('iconleftSize' in bouton.props, false);
  const [usage] = usages(await exporter(doc, 'jeu'));
  verifierLaParite(usage.args, bouton, '@fixed');
  assert.equal('iconleftSize' in usage.args, false);
  assert.equal(usage.args.iconrightSize, 'small');
});

test('les props que la règle @icons de la dépendance fixe n’entrent pas dans args, et ses choix modifiables y restent', async () => {
  for (const [glypheStrict, tailleStricte] of [[true, false], [false, true], [true, true], [false, false]]) {
    const nom = `glyphe ${glypheStrict ? 'strict' : 'modifiable'}, taille ${tailleStricte ? 'stricte' : 'modifiable'}`;
    const doc = dessin();
    ajouterUneRegleIcone(doc, 'Button', 'iconLeft', glypheStrict);
    poserLaTailleDeLIcone(doc, 'Button', 'iconLeft', !tailleStricte, tailleStricte);
    finir(doc);
    const bouton = await exporter(doc, 'bouton');
    // Le premier échange exposé prend le nom court `glyph`.
    const attendues = [...(glypheStrict ? [] : ['glyph']), ...(tailleStricte ? [] : ['iconleftSize'])];
    const deLaGauche = (cles: object): string[] => ['glyph', 'iconleftSize'].filter((cle) => cle in cles);
    assert.deepEqual(deLaGauche(bouton.props), attendues, nom);
    const [usage] = usages(await exporter(doc, 'jeu'));
    verifierLaParite(usage.args, bouton, nom);
    assert.deepEqual(deLaGauche(usage.args), attendues, nom);
  }
});

test('une dépendance qui n’expose rien garde les args de ses seules props', async () => {
  const doc = finir(dessin({ sansExposition: true }));
  const bouton = await exporter(doc, 'bouton');
  const [usage] = usages(await exporter(doc, 'jeu'));
  verifierLaParite(usage.args, bouton, 'sans exposition');
  assert.deepEqual(usage.args, { color: 'info', iconLeft: true, iconRight: true, label: true });
});

test('une taille stricte sans réponse sur le glyphe disparaît aussi des args de la dépendance', async () => {
  const doc = dessin(); ajouterUneRegleIcone(doc, 'Button', 'iconLeft', false);
  calqueDe(doc, 'regle-icone-Button-iconLeft-strict').props.visible = true;
  poserLaTailleDeLIcone(doc, 'Button', 'iconLeft', false, true); finir(doc);
  const bouton = await exporter(doc, 'bouton');
  assert.equal('iconleftSize' in bouton.props, false);
  const [usage] = usages(await exporter(doc, 'jeu'));
  verifierLaParite(usage.args, bouton, 'taille sans réponse du glyphe');
  assert.equal('iconleftSize' in usage.args, false);
});

test('une valeur sans calque sûr s’omet, sans message ni effet sur la couverture', async () => {
  const sain = await exporter(finir(dessin()), 'jeu');

  const illisible = dessin();
  calqueDe(illisible, gauche()).main = 'absent';
  const [usageIllisible] = usages(await exporter(finir(illisible), 'jeu'));
  assert.equal('iconleftSize' in usageIllisible.args, false);
  assert.equal('glyph' in usageIllisible.args, false);
  assert.equal(usageIllisible.args.iconrightSize, 'small');

  // Le designer a remplacé l'icône exposée par un autre composant : ses propriétés homonymes ne sont pas celles du contrat.
  const remplacee = dessin({
    avant: (dessinLu) => {
      ajouterUnJeu(dessinLu, { id: 'autre', nom: 'Autre', variantes: [{ id: 'autre-0', valeurs: { Size: 'Huge' }, props: { ...RACINE } }] });
    },
  });
  echanger(remplacee, gauche(), 'autre-0');
  const alerte = await exporter(finir(remplacee), 'jeu');
  const [usageRemplace] = usages(alerte);
  assert.equal('iconleftSize' in usageRemplace.args, false);
  assert.equal(usageRemplace.args.iconrightSize, 'small');
  assert.equal(alerte.meta.coverage.portable, sain.meta.coverage.portable);
});

test('le réglage d’un échange par défaut porte les mêmes props que l’usage', async () => {
  const doc = dessin();
  calqueDe(doc, 'jeu').props.componentPropertyDefinitions['Action#8:0'] = { type: 'INSTANCE_SWAP', defaultValue: 'bouton-0', preferredValues: [] };
  for (const id of [POSE, 'pose-bis']) calqueDe(doc, id).props.componentPropertyReferences = { mainComponent: 'Action#8:0' };
  finir(doc);
  const bouton = await exporter(doc, 'bouton');
  const alerte = await exporter(doc, 'jeu');
  verifierLaParite(alerte.props.action.defaultArgs, bouton, 'defaultArgs');
  assert.equal(alerte.props.action.defaultArgs.size, 'small');
  assert.equal(alerte.props.action.defaultArgs.iconrightGlyph, 'etoile');
});

test('une pièce du composant exporté qui pose la dépendance n’a d’écart que lorsqu’un réglage change', async () => {
  const bandeau = (modifier?: (doc: DocumentGenere) => void) => {
    const doc = dessin({
      avant: (dessinLu) => {
        poserUnCalque(dessinLu, 'bibliotheque', { id: 'actions', type: 'COMPONENT', name: '.Actions', props: { ...RACINE, key: 'cle-actions', remote: false, componentPropertyDefinitions: {} } });
        instancier(dessinLu, { id: 'action', parent: 'actions', maitre: 'bouton-0', name: 'Button' });
        instancier(dessinLu, { id: 'barre', parent: 'v', maitre: 'actions', name: '.Actions' });
        instancier(dessinLu, { id: 'barre-bis', parent: 'v-bis', maitre: 'actions', name: '.Actions' });
      },
    });
    modifier?.(doc);
    return finir(doc);
  };
  const intact = await exporter(bandeau(), 'jeu');
  assert.equal(intact.samples[intact.variants[0].sample].pieces, undefined);

  const agrandi = await exporter(bandeau((doc) => echanger(doc, idDeCopie('barre', idDeCopie('action', 'piece-0')), 'wrapper-1')), 'jeu');
  const [ecart] = agrandi.samples[agrandi.variants[0].sample].pieces;
  assert.equal(ecart.composes[0].args.size, 'big');
  assert.equal(ecart.composes[0].args.iconrightSize, 'small');
});
