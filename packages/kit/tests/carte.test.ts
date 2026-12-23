import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TYPES_D_ALERTE,
  erreursDeCarte,
  mentionDeChamp,
  mentionDeCollection,
  mentionDeLayer,
  mentionDeMode,
  mentionDePalette,
  mentionDeRole,
  mentionDeToken,
  mentionDeVariable,
  mentionDeVariantes,
  morceauDiscret,
  morceauEmphase,
  morceauMention,
  morceauTexte,
  objetsRepetes,
  type CarteDeConstat,
  type JeuDeMention,
  type Mention,
  type Morceau,
  mentionDUneVariante,
  mentionDesVariants,
} from '../src/referentiel/index.js';

const mots = (texte: string): Morceau => morceauTexte(texte);
const textesDe = (mentions: readonly Mention[]): string[] => mentions.map((m) => m.segments.map((s) => s.texte).join(' '));

test('un encart de saisie désigne une action de sa carte', () => {
  const carte: CarteDeConstat = { id: 'nom:Pastille', tete: { gabarit: 'question' }, ou: [], encart: { forme: 'saisie', titre: 'Nouveau nom', nomAccessible: 'Nom du layer de Pastille', valeur: '', action: 'renommer' }, actions: [{ id: 'renommer', libelle: 'Renommer', principale: true }] };
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.deepEqual(objetsRepetes(carte), []);
  assert.match(erreursDeCarte({ ...carte, actions: [] }).join(' '), /saisie.*renommer/);
});

test('un texte discret est un texte que le rendu met en gris, sans objet cité', () => {
  assert.deepEqual(morceauDiscret('aucun scope'), { texte: 'aucun scope', discret: true });
  assert.deepEqual(morceauTexte('aucun scope'), { texte: 'aucun scope' });
  const carte: CarteDeConstat = { id: 'discret', tete: { gabarit: 'correction' }, ou: [], quoi: [morceauDiscret('aucun scope')] };
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.deepEqual(objetsRepetes(carte), []);
});

/** Un jeu à une seule propriété : assez pour citer une variante ou plusieurs. */
const TAILLES = ['Small', 'Medium', 'Large', 'Extra Large'];
const PASTILLE = {
  jeu: { nom: 'Pastille' },
  proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: TAILLES, defaut: 'Medium' }],
  variants: TAILLES.map((taille) => ({ valeurs: { Size: taille } })),
} as unknown as JeuDeMention;

const TOKEN_MD = 'pastille/size/md/padding-x';
const TOKEN_MEDIUM = 'pastille/size/medium/padding-x';

/** Ce que A7 garde dans ses deux versions ; seule la ligne Où change. */
const CORPS_DE_A7: Pick<CarteDeConstat, 'quoi' | 'encart' | 'geste' | 'actions'> = {
  quoi: [mots('UCM écrit la taille '), morceauEmphase('medium'), mots(', pas '), morceauEmphase('md'), mots('.')],
  encart: {
    forme: 'valeurs',
    titreAvant: 'Aujourd’hui',
    titreApres: 'Attendu par UCM',
    lignes: [{ id: 'md', avant: [morceauMention(mentionDeToken(TOKEN_MD, { retire: 'md' }))], apres: [morceauMention(mentionDeToken(TOKEN_MEDIUM, { retenu: 'medium' }))] }],
  },
  geste: [mots('Renommez ce token dans Figma.')],
  actions: [{ id: 'ignorer', libelle: 'Ignorer' }],
};

// 1. Une carte par forme d'encart.

test('une carte à encart de valeurs porte ses titres, sa colonne « qui », ses cases et ses lignes cochées ou non', () => {
  const carte: CarteDeConstat = {
    id: 'C25|pastille|info',
    tete: { gabarit: 'correction' },
    ou: [mentionDeVariantes(PASTILLE, [PASTILLE.variants[0]!]), mentionDeCollection('Components')],
    encart: {
      forme: 'valeurs',
      titreAvant: 'Aujourd’hui',
      titreApres: 'Après l’application',
      titreQui: 'Layer',
      cases: true,
      lignes: [
        { id: 'a', qui: [morceauTexte('icon')], avant: [morceauMention(mentionDeToken('pastille/color/info/background'))], apres: [morceauMention(mentionDeToken('pastille/color/info/icon'))], cochee: true },
        { id: 'b', avant: [morceauTexte('en dur')], apres: [morceauTexte('lié')], cochee: false },
      ],
    },
    actions: [{ id: 'appliquer', libelle: 'Appliquer', principale: true }, { id: 'selectionner', libelle: 'Sélectionner' }],
  };
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.equal(carte.encart?.forme, 'valeurs');
  if (carte.encart?.forme !== 'valeurs') return;
  assert.equal(carte.encart.cases, true);
  assert.deepEqual(carte.encart.lignes.map((l) => [l.id, l.cochee]), [['a', true], ['b', false]]);
});

test('un encart de valeurs porte des cases inactives et une ligne sans case, sans erreur de carte', () => {
  const carte: CarteDeConstat = {
    id: 'C45|pastille|liaisons',
    tete: { gabarit: 'correction' },
    ou: [mentionDeCollection('Components')],
    encart: {
      forme: 'valeurs',
      titreAvant: 'Aujourd’hui',
      titreApres: 'Après l’application',
      cases: true,
      casesInactives: true,
      lignes: [
        { id: 'a', avant: [morceauTexte('8 px')], apres: [morceauMention(mentionDeToken('pastille/size/medium/padding-x'))] },
        { id: 'b', sansCase: true, avant: [morceauTexte('12 px')], apres: [morceauTexte('attend la publication')] },
      ],
    },
    actions: [{ id: 'appliquer', libelle: 'Appliquer', principale: true }],
  };
  assert.deepEqual(erreursDeCarte(carte), []);
  if (carte.encart?.forme !== 'valeurs') throw new Error('encart de valeurs attendu');
  assert.equal(carte.encart.casesInactives, true);
  assert.deepEqual(carte.encart.lignes.map((l) => [l.id, l.sansCase === true]), [['a', false], ['b', true]]);
});

test('une carte à encart de choix porte la valeur actuelle, les réponses, leur aperçu et la réponse proposée', () => {
  const carte: CarteDeConstat = {
    id: 'C82|brands|secondary',
    tete: { gabarit: 'question' },
    ou: [mentionDeVariable('Brands', 'secondary')],
    quoi: [mots('Quel texte sur les boutons primary ?')],
    encart: {
      forme: 'choix',
      titre: 'Réponses',
      actuel: { titre: 'Aujourd’hui', valeur: [morceauMention(mentionDeVariable('Theme', 'primary/solid/foreground', { sansCollection: true }))] },
      reponses: [
        { id: 'clair', texte: [mots('Texte clair')], apercu: { forme: 'exemple', fond: '#2563eb', encre: '#ffffff' } },
        { id: 'sombre', texte: [mots('Texte sombre')], meta: '12,6:1', apercu: { forme: 'exemple', fond: '#2563eb', encre: '#172554' } },
        { id: 'ambre', texte: [morceauMention(mentionDePalette('ambre'))], apercu: { forme: 'rampe', couleurs: ['#fffbeb', '#fef3c7', '#fde68a'] } },
      ],
      propose: 'clair',
    },
    actions: [{ id: 'choisir', libelle: 'Choisir', principale: true }, { id: 'plus-tard', libelle: 'Plus tard' }],
  };
  assert.deepEqual(erreursDeCarte(carte), []);
  if (carte.encart?.forme !== 'choix') return assert.fail('encart de choix attendu');
  assert.equal(carte.encart.propose, 'clair');
  assert.deepEqual(carte.encart.reponses.map((r) => r.apercu?.forme), ['exemple', 'exemple', 'rampe']);
});

test('une mesure à trois lignes dont une courante porte l’aperçu, le ratio et le verdict de chaque ligne', () => {
  const mode = (nom: string): Mention => mentionDeMode([{ collection: 'Theme', mode: nom, modesDeLaCollection: 2, changeLeResultat: true }])!;
  const carte: CarteDeConstat = {
    id: 'C49|pastille|label',
    tete: { gravite: 'verifier' },
    ou: [mentionDeVariantes(PASTILLE, [PASTILLE.variants[0]!]), mode('Dark')],
    quoi: [mots('Le texte n’atteint pas le seuil.')],
    encart: {
      forme: 'mesure',
      seuil: '4,5:1',
      titres: { gauche: 'Mode', apercu: 'Aperçu', contraste: 'Contraste', seuil: 'Seuil' },
      lignes: [
        { gauche: mode('Light'), fond: '#ffffff', encre: '#1a1a1a', ratio: '17,40:1', tenu: true },
        { gauche: mode('Dark'), fond: '#000000', encre: '#1a1a1a', ratio: '1,20:1', tenu: false, courante: true },
        { gauche: mode('Contrast'), fond: '#101010', encre: '#f0f0f0', ratio: '15,90:1', tenu: true },
      ],
    },
    actions: [{ id: 'selectionner', libelle: 'Sélectionner', principale: true }],
  };
  assert.deepEqual(erreursDeCarte(carte), []);
  if (carte.encart?.forme !== 'mesure') return assert.fail('encart de mesure attendu');
  assert.equal(carte.encart.lignes.length, 3);
  assert.deepEqual(carte.encart.lignes.map((l) => [l.tenu, l.courante === true]), [[true, false], [false, true], [true, false]]);
});

test('un encart de liste porte un titre facultatif et des lignes en morceaux', () => {
  const carte: CarteDeConstat = {
    id: 'exporter|variables-orphelines',
    tete: { gravite: 'verifier' },
    ou: [mentionDeCollection('Primitives')],
    quoi: [mots('Des variables n’ont aucune valeur.')],
    encart: {
      forme: 'liste',
      titre: 'Variables',
      lignes: [[morceauMention(mentionDeVariable('Primitives', 'slate/dark/50', { sansCollection: true }))], [mots('et 3 autres')]],
    },
  };
  assert.deepEqual(erreursDeCarte(carte), []);
  if (carte.encart?.forme !== 'liste') return assert.fail('encart de liste attendu');
  assert.equal(carte.encart.lignes.length, 2);
  const sansTitre: CarteDeConstat = { ...carte, encart: { forme: 'liste', lignes: [[mots('un')]] } };
  assert.deepEqual(erreursDeCarte(sansTitre), []);
});

test('un encart de rampe porte les couleurs, le rang manquant, le rang cible et sa légende', () => {
  const couleurs = ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6'];
  const carte: CarteDeConstat = {
    id: 'C82|theme|primary/surface/subtle',
    tete: { gabarit: 'correction' },
    ou: [mentionDeVariable('Theme', 'primary/surface/subtle')],
    quoi: [mots('Cette variable vise la nuance 50 de '), morceauMention(mentionDePalette('primary')), mots(', qui ne l’a pas.')],
    encart: { forme: 'rampe', couleurs, manque: 0, cible: 1, legende: [mots('la nuance 50 manque')] },
    geste: [mots('Ajoutez la nuance 50 à cette palette dans UCM Palettes.')],
  };
  assert.deepEqual(erreursDeCarte(carte), []);
  if (carte.encart?.forme !== 'rampe') return assert.fail('encart de rampe attendu');
  assert.deepEqual([carte.encart.manque, carte.encart.cible], [0, 1]);
  assert.deepEqual(erreursDeCarte({ ...carte, encart: { ...carte.encart, manque: 9 } }), ['encart rampe : le rang manquant 9 sort de la rampe']);
});

// 2. objetsRepetes sur A7.

test('A7 v1 : le token en ligne Où et dans l’encart est cité deux fois', () => {
  const carte: CarteDeConstat = {
    id: 'C10|pastille|md',
    tete: { gravite: 'corriger' },
    ou: [mentionDeToken(TOKEN_MD)],
    ...CORPS_DE_A7,
  };
  assert.deepEqual(textesDe(objetsRepetes(carte)), [TOKEN_MD]);
});

test('A7 v2 : la ligne Où nomme la collection, le token n’est cité que dans l’encart', () => {
  const carte: CarteDeConstat = {
    id: 'C10|pastille|md',
    tete: { gravite: 'corriger' },
    ou: [mentionDeCollection('Components')],
    ...CORPS_DE_A7,
  };
  assert.deepEqual(objetsRepetes(carte), []);
});

test('objetsRepetes lit chaque place : ligne Où, quoi, conséquence, encart et geste', () => {
  const sujet = (n: number): Mention => mentionDeToken(`pastille/t${n}`);
  const pris = (n: number): Morceau => morceauMention(sujet(n));
  const carte: CarteDeConstat = {
    id: 'toutes-les-places',
    tete: { gravite: 'info' },
    ou: [sujet(1), sujet(2)],
    quoi: [pris(1)],
    consequence: [pris(3)],
    encart: { forme: 'liste', lignes: [[pris(2)], [pris(3)], [pris(4)]] },
    geste: [pris(4), pris(5)],
  };
  assert.deepEqual(textesDe(objetsRepetes(carte)), ['pastille/t1', 'pastille/t2', 'pastille/t3', 'pastille/t4']);
});

test('objetsRepetes rend chaque objet répété une fois, même cité trois fois, et lit tous les encarts', () => {
  const m = mentionDeCollection('Theme');
  const carte: CarteDeConstat = {
    id: 'trois-fois',
    tete: { gravite: 'info' },
    ou: [m],
    quoi: [morceauMention(m)],
    encart: { forme: 'choix', titre: 'Réponses', actuel: { titre: 'Aujourd’hui', valeur: [morceauMention(m)] }, reponses: [{ id: 'a', texte: [morceauMention(mentionDePalette('ambre'))] }] },
  };
  assert.deepEqual(textesDe(objetsRepetes(carte)), ['Theme']);

  const palette = mentionDePalette('ambre');
  const enRampe: CarteDeConstat = {
    id: 'rampe',
    tete: { gravite: 'info' },
    ou: [palette],
    encart: { forme: 'rampe', couleurs: ['#fff'], legende: [morceauMention(mentionDePalette('ambre'))] },
  };
  assert.deepEqual(textesDe(objetsRepetes(enRampe)), ['ambre']);
});

test('un encart de valeurs peut citer le même token sur deux lignes d’une colonne : chaque ligne est une variante', () => {
  const token = mentionDeToken('pastille/color/info/background');
  const carte: CarteDeConstat = {
    id: 'A2',
    tete: { gravite: 'corriger' },
    ou: [mentionDeCollection('Components')],
    encart: {
      forme: 'valeurs', titreAvant: 'Lié aujourd’hui', titreApres: 'À créer',
      lignes: [
        { id: 'success', avant: [morceauMention(token)], apres: [morceauMention(mentionDeToken('pastille/color/success/background'))] },
        { id: 'warning', avant: [morceauMention(token)], apres: [morceauMention(mentionDeToken('pastille/color/warning/background'))] },
      ],
    },
  };
  assert.deepEqual(objetsRepetes(carte), []);
});

test('un token de l’encart de valeurs cité aussi dans le quoi reste une répétition entre places', () => {
  const token = mentionDeToken('pastille/color/info/background');
  const carte: CarteDeConstat = {
    id: 'entre-places',
    tete: { gravite: 'corriger' },
    ou: [mentionDeCollection('Components')],
    quoi: [morceauMention(token)],
    encart: { forme: 'valeurs', titreAvant: 'Avant', titreApres: 'Après', lignes: [{ id: 'a', avant: [morceauMention(token)], apres: [mots('x')] }] },
  };
  assert.deepEqual(textesDe(objetsRepetes(carte)), ['pastille/color/info/background']);
});

test('un token répété entre la colonne avant et la colonne après d’une même ligne reste une répétition', () => {
  const token = mentionDeToken('pastille/color/info/background');
  const carte: CarteDeConstat = {
    id: 'entre-colonnes',
    tete: { gravite: 'corriger' },
    ou: [mentionDeCollection('Components')],
    encart: { forme: 'valeurs', titreAvant: 'Avant', titreApres: 'Après', lignes: [{ id: 'a', avant: [morceauMention(token)], apres: [morceauMention(token)] }] },
  };
  assert.deepEqual(textesDe(objetsRepetes(carte)), ['pastille/color/info/background']);
});

test('deux objets de même texte mais de sortes différentes ne sont pas une répétition', () => {
  const carte: CarteDeConstat = {
    id: 'sortes',
    tete: { gravite: 'info' },
    ou: [mentionDeCollection('theme')],
    quoi: [morceauMention(mentionDePalette('theme'))],
  };
  assert.deepEqual(objetsRepetes(carte), []);
});

test('le champ de Figma et le rôle de token cités deux fois ne sont pas une répétition', () => {
  const carte: CarteDeConstat = {
    id: 'C17|pastille|stroke',
    tete: { gravite: 'corriger' },
    ou: [mentionDeVariantes(PASTILLE, [PASTILLE.variants[0]!])],
    quoi: [mots('Le '), morceauMention(mentionDeChamp('stroke')), mots(' n’est lié à aucune variable.')],
    geste: [mots('Liez le '), morceauMention(mentionDeChamp('stroke')), mots(' à un token '), morceauMention(mentionDeRole('pastille/color/border', { attendu: true })), mots(' du composant, pas '), morceauMention(mentionDeRole('pastille/color/border'))],
  };
  assert.deepEqual(objetsRepetes(carte), []);
});

test('un layer cité dans la ligne Où et dans le quoi est une répétition', () => {
  const layer = mentionDeLayer({ variants: [] } as never, {
    id: 'l1', nom: 'Libellé', type: 'TEXT', parent: null, visible: true, opacite: 1,
    dimensions: { x: 0, y: 0, largeur: 0, hauteur: 0 }, peintures: [], liaisons: [], valeursEnDur: [],
  } as never);
  const carte: CarteDeConstat = { id: 'layer', tete: { gravite: 'verifier' }, ou: [layer], quoi: [mots('Le calque '), morceauMention(layer)] };
  assert.deepEqual(textesDe(objetsRepetes(carte)), ['Libellé']);
});

test('les variantes que la liste d’une mention déplie ne comptent pas comme des citations', () => {
  const toutes = mentionDeVariantes(PASTILLE, PASTILLE.variants.slice(0, 3));
  assert.ok(toutes.liste, 'la mention a une liste');
  const carte: CarteDeConstat = { id: 'liste', tete: { gravite: 'verifier' }, ou: [toutes] };
  assert.deepEqual(objetsRepetes(carte), []);
});

test('la colonne de gauche d’une mesure est une clé de ligne : le mode de la ligne Où ne la répète pas', () => {
  const mode = mentionDeMode([{ collection: 'Theme', mode: 'Dark', modesDeLaCollection: 2, changeLeResultat: true }])!;
  const carte: CarteDeConstat = {
    id: 'A10',
    tete: { gravite: 'verifier' },
    ou: [mode],
    encart: { forme: 'mesure', seuil: '4,5:1', titres: { gauche: 'Mode', apercu: 'Aperçu', contraste: 'Contraste', seuil: 'Seuil' }, lignes: [{ gauche: mode, fond: '#000000', encre: '#1a1a1a', ratio: '1,20:1', tenu: false, courante: true }] },
  };
  assert.deepEqual(objetsRepetes(carte), []);
});

// 3. Places facultatives.

test('une correction sans geste ni conséquence reste une carte valide', () => {
  const carte: CarteDeConstat = {
    id: 'C25|pastille|info',
    tete: { gabarit: 'correction' },
    ou: [mentionDeToken('pastille/color/info/background')],
    encart: {
      forme: 'valeurs', titreAvant: 'Avant', titreApres: 'Après', cases: true,
      lignes: [{ id: 'a', avant: [morceauTexte('background')], apres: [morceauTexte('icon')], cochee: false }],
    },
    actions: [{ id: 'appliquer', libelle: 'Appliquer', principale: true }],
  };
  assert.equal(carte.geste, undefined);
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.deepEqual(objetsRepetes(carte), []);
});

test('une carte réduite à la tête est valide et ne cite rien', () => {
  const carte: CarteDeConstat = { id: 'seule', tete: { gravite: 'tenu' }, ou: [] };
  assert.deepEqual(erreursDeCarte(carte), []);
  assert.deepEqual(objetsRepetes(carte), []);
});

test('la tête dit une gravité du kit, dont « tenu », ou un gabarit, avec un état et une méta facultatifs', () => {
  assert.ok(TYPES_D_ALERTE.some((t) => t.id === 'tenu'));
  const perimee: CarteDeConstat = { id: 'perimee', tete: { gravite: 'corriger' }, etat: 'perimee', meta: 'à relire', ou: [] };
  const groupe: CarteDeConstat = { id: 'groupe', tete: { gabarit: 'modele' }, meta: '12 lignes', ou: [] };
  assert.deepEqual([erreursDeCarte(perimee), erreursDeCarte(groupe)], [[], []]);
  for (const etat of ['appliquee', 'annulee', 'plus-tard', 'perimee', 'ignoree'] as const) {
    assert.deepEqual(erreursDeCarte({ id: etat, tete: { gabarit: 'correction' }, etat, ou: [] }), []);
  }
});

test('une question avec réponse proposée et actions rares', () => {
  const carte: CarteDeConstat = {
    id: 'C8|pastille',
    tete: { gabarit: 'question' },
    ou: [mentionDeCollection('Components')],
    quoi: [mots('Le fill est lié à aucune variable. Deux tokens ont sa valeur.')],
    encart: {
      forme: 'choix',
      titre: 'Réponses',
      reponses: [{ id: 'a', texte: [mots('Premier')] }, { id: 'b', texte: [mots('Second')], meta: '2 px' }],
      propose: 'b',
    },
    actions: [
      { id: 'valider', libelle: 'Valider', principale: true },
      { id: 'plus-tard', libelle: 'Plus tard' },
      { id: 'ne-plus-proposer', libelle: 'Ne plus proposer', rare: true },
      { id: 'ignorer', libelle: 'Ignorer', rare: true },
    ],
  };
  assert.deepEqual(erreursDeCarte(carte), []);
  if (carte.encart?.forme !== 'choix') return assert.fail('encart de choix attendu');
  assert.equal(carte.encart.propose, 'b');
  assert.deepEqual(carte.actions?.filter((a) => a.rare).map((a) => a.id), ['ne-plus-proposer', 'ignorer']);
});

// 4. Les morceaux.

test('les trois constructeurs de morceaux posent un texte, une mention ou une emphase', () => {
  const mention = mentionDeChamp('fill');
  assert.deepEqual(morceauTexte('a'), { texte: 'a' });
  assert.deepEqual(morceauEmphase('md'), { emphase: 'md' });
  assert.deepEqual(morceauMention(mention), { mention });
});

// 5. Les règles de forme.

test('erreursDeCarte refuse deux actions principales, un identifiant en double, une réponse proposée inconnue et deux lignes courantes', () => {
  const base: CarteDeConstat = { id: 'x', tete: { gabarit: 'question' }, ou: [] };
  assert.deepEqual(
    erreursDeCarte({ ...base, actions: [{ id: 'a', libelle: 'A', principale: true }, { id: 'b', libelle: 'B', principale: true }] }),
    ['actions : au plus une action principale, 2 trouvées'],
  );
  assert.deepEqual(
    erreursDeCarte({ ...base, actions: [{ id: 'a', libelle: 'A' }, { id: 'a', libelle: 'B' }] }),
    ['actions : l’identifiant « a » est employé deux fois'],
  );
  assert.deepEqual(
    erreursDeCarte({ ...base, actions: [{ id: 'a', libelle: 'A', principale: true, rare: true }] }),
    ['actions : « a » est principale et rare'],
  );
  assert.deepEqual(
    erreursDeCarte({ ...base, encart: { forme: 'choix', titre: 'R', reponses: [{ id: 'a', texte: [mots('A')] }], propose: 'z' } }),
    ['encart choix : la réponse proposée « z » n’existe pas'],
  );
  assert.deepEqual(
    erreursDeCarte({ ...base, encart: { forme: 'choix', titre: 'R', reponses: [{ id: 'a', texte: [mots('A')] }, { id: 'a', texte: [mots('B')] }] } }),
    ['encart choix : l’identifiant « a » est employé deux fois'],
  );
  const gauche = mentionDeCollection('Theme');
  const ligne = { gauche, fond: '#000', encre: '#fff', ratio: '1:1', tenu: false, courante: true };
  assert.deepEqual(
    erreursDeCarte({ ...base, encart: { forme: 'mesure', seuil: '3:1', titres: { gauche: 'Mode', apercu: 'Aperçu', contraste: 'Contraste', seuil: 'Seuil' }, lignes: [ligne, ligne] } }),
    ['encart mesure : une seule ligne peut être la courante, 2 trouvées'],
  );
  assert.deepEqual(
    erreursDeCarte({ ...base, encart: { forme: 'valeurs', titreAvant: 'A', titreApres: 'B', lignes: [{ id: 'a', avant: [], apres: [] }, { id: 'a', avant: [], apres: [] }] } }),
    ['encart valeurs : l’identifiant « a » est employé deux fois'],
  );
});

test('erreursDeCarte refuse deux bascules, une bascule principale ou rare et un signe inconnu', () => {
  const base: CarteDeConstat = { id: 'x', tete: { gabarit: 'correction' }, ou: [] };
  const voir = { id: 'voir', libelle: 'V', signe: 'voir-dans-le-tableau', enfoncee: false };
  assert.deepEqual(erreursDeCarte({ ...base, actions: [voir] }), []);
  assert.deepEqual(erreursDeCarte({ ...base, actions: [voir, { ...voir, id: 'autre', enfoncee: true }] }), ['actions : au plus une bascule, 2 trouvées']);
  assert.deepEqual(erreursDeCarte({ ...base, actions: [{ ...voir, principale: true }] }), ['actions : « voir » est une bascule, ni principale ni rare']);
  assert.deepEqual(erreursDeCarte({ ...base, actions: [{ ...voir, rare: true }] }), ['actions : « voir » est une bascule, ni principale ni rare']);
  assert.deepEqual(erreursDeCarte({ ...base, actions: [{ ...voir, signe: 'nexiste-pas' }] }), ['actions : le signe « nexiste-pas » n’existe pas']);
});

// B1 de P43 : une variante écrite sans valeur (`Severity=`) n'a pas de segment vide.

test('une variante nommée sans valeur ne donne pas de mention : le texte reste tel que Figma l’écrit', () => {
  const variants = [{ id: 'a', nom: 'Severity=info' }, { id: 'b', nom: 'Severity=' }];
  assert.equal(mentionDUneVariante('Pastille', variants, 'Severity='), null);
  assert.equal(mentionDesVariants('Pastille', variants, ['Severity=']), null);
  const toutes = mentionDesVariants('Pastille', variants, []);
  assert.ok(toutes !== null);
  for (const segment of toutes.segments) assert.notEqual(segment.texte.trim(), '', 'aucun segment vide');
});

test('l’encart d’une réponse tirée entre dans la validation de la carte et dans ses mentions', () => {
  const ligne = { id: 'a', avant: [], apres: [morceauMention(mentionDeToken('color/fond'))] };
  const effet = { forme: 'valeurs' as const, titreAvant: 'A', titreApres: 'B', lignes: [ligne] };
  const choix: CarteDeConstat = { id: 'q', tete: { gabarit: 'question' }, ou: [], encart: { forme: 'choix', titre: 'R', reponses: [{ id: 'a', texte: [mots('A')] }], effet } };
  assert.deepEqual(erreursDeCarte(choix), []);
  assert.deepEqual(objetsRepetes({ ...choix, ou: [mentionDeToken('color/fond')] }).map((m) => m.sorte), ['token']);
  assert.deepEqual(erreursDeCarte({ ...choix, encart: { ...choix.encart as Extract<CarteDeConstat['encart'], { forme: 'choix' }>, effet: { ...effet, lignes: [ligne, ligne] } } }), ['encart valeurs : l’identifiant « a » est employé deux fois']);
  const saisie: CarteDeConstat = { id: 's', tete: { gabarit: 'question' }, ou: [], encart: { forme: 'saisie', titre: 'N', nomAccessible: 'N', valeur: 'contour', action: 'lier', effet } };
  assert.deepEqual(erreursDeCarte(saisie), [], 'répondue, une saisie n’a plus son action de réponse');
});
