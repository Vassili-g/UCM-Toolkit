/** Le panneau par éléments : rangement par champ puis par famille, ordre des entrées, Bloquants, éléments tenus, nombres. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';

import { SIGNES } from '@ucm-kit/core/referentiel';

import type { CarteDeCorrections } from '../src/ui/corrections/modele';
import { ELEMENTS_DU_PANNEAU, SIGNE_DE_L_ELEMENT, elementDuConstat, elementsDuPanneau, estUneInformation, sansLesBloquants, type IdDElement } from '../src/ui/panneau/elements';
import { ligneDInformation } from '../src/ui/panneau/informations';
import { contenuDuRapport } from '../src/ui/analyse/rapport';
import type { AnalyseRecue } from '../src/ui/composant/analyse';

const { constatsAlert, alertCorrections } = require('../galerie/etats/corrections.cjs') as { constatsAlert: Constat[]; alertCorrections: { sujet: { nom: string; variants: Array<{ id: string; nom: string }> }; calques: Array<{ id: string; nom: string }> } };

const contexte = {
  composant: 'Alert',
  variants: alertCorrections.sujet.variants,
  layers: new Map(alertCorrections.calques.map((calque) => [calque.id, calque.nom])),
  constats: constatsAlert,
};
const constatBrut = (extra: Partial<Constat>): Constat => ({ id: 'X:1', code: 'C25', type: 'corriger', famille: 'liaisons', variants: [], layers: [], faits: {}, ...extra });

test('les éléments suivent l’ordre du panneau', () => {
  assert.deepEqual([...ELEMENTS_DU_PANNEAU], ['couleurs', 'tailles', 'texte', 'tokens', 'libraries', 'variants', 'regles', 'a11y']);
  const { elements, tenus } = elementsDuPanneau(constatsAlert, contexte);
  // La section des variables d'une ancienne library n'est jamais tenue : sans constat, elle ne paraît pas.
  assert.deepEqual([...elements.map((element) => element.id), ...tenus].sort(), ELEMENTS_DU_PANNEAU.filter((id) => id !== 'libraries').sort());
  assert.deepEqual(elements.map((element) => ELEMENTS_DU_PANNEAU.indexOf(element.id)), elements.map((element) => ELEMENTS_DU_PANNEAU.indexOf(element.id)).sort((a, b) => a - b));
});

test('le champ d’un constat le range par sa nature', () => {
  const parChamp = (champ: string, famille: Constat['famille'] = 'liaisons'): IdDElement => elementDuConstat(constatBrut({ famille, faits: { champ } }));
  assert.equal(parChamp('fills'), 'couleurs');
  assert.equal(parChamp('strokes'), 'couleurs');
  for (const champ of ['paddingLeft', 'itemSpacing', 'width', 'cornerRadius', 'strokeWeight', 'opacity']) assert.equal(parChamp(champ), 'tailles', champ);
  for (const champ of ['fontSize', 'lineHeight', 'letterSpacing']) assert.equal(parChamp(champ, 'tokens'), 'texte', champ);
  // Le champ prime sur la famille.
  assert.equal(parChamp('paddingTop', 'liaisons'), 'tailles');
  // Le champ d’une correction prime sur celui des faits.
  const correction = { id: 'c', sorte: 'liaison' as const, cible: { champ: 'itemSpacing' }, avant: null, apres: { nom: 'alert/sizes/gap' }, aRelire: { regle: 'r', avant: null } };
  assert.equal(elementDuConstat(constatBrut({ faits: { champ: 'fills' }, correction })), 'tailles');
});

test('sans champ, la famille range le constat', () => {
  const parFamille: Record<Constat['famille'], IdDElement> = {
    liaisons: 'couleurs', tailles: 'tailles', typographie: 'texte', tokens: 'tokens', export: 'tokens', variants: 'variants', visibilite: 'variants', regles: 'regles', contraste: 'a11y',
  };
  for (const [famille, element] of Object.entries(parFamille)) assert.equal(elementDuConstat(constatBrut({ famille: famille as Constat['famille'] })), element, famille);
  // Un champ hors de la table de natures retombe sur la famille.
  assert.equal(elementDuConstat(constatBrut({ famille: 'tokens', faits: { champ: 'inconnu' } })), 'tokens');
});

test('le contraste va dans l’accessibilité malgré le champ peint qu’il porte', () => {
  assert.equal(elementDuConstat(constatBrut({ code: 'C49', famille: 'contraste', faits: { champ: 'fills' } })), 'a11y');
  assert.equal(elementDuConstat(constatBrut({ code: 'C50', famille: 'contraste', faits: { champ: 'strokes' } })), 'a11y');
});

test('les constats d’Alert : éléments, nombres et entrées', () => {
  const { elements, tenus, bloquants } = elementsDuPanneau(constatsAlert, contexte);
  const par = (id: IdDElement) => elements.find((element) => element.id === id);
  assert.deepEqual(elements.map((element) => [element.id, element.points]), [['couleurs', 14], ['tailles', 1], ['tokens', 3], ['regles', 1]]);
  assert.equal(constatsAlert.length, 24);
  // Un point est une carte : les 24 constats d'Alert se montrent en 19 cartes (couleurs : 2 corrections de 2 et 4 constats, 3 questions, 9 à faire).
  assert.equal(elements.reduce((somme, element) => somme + element.points, 0), 19);
  assert.deepEqual(elements.map((element) => element.points), elements.map((element) => element.corrections.length + element.questions.length + element.aFaire.length));
  assert.ok(elements.some((element) => element.constats.length > element.points), 'une carte porte plusieurs constats');
  assert.deepEqual(tenus, ['texte', 'variants', 'a11y']);
  assert.deepEqual(bloquants, []);
  assert.equal(elements.some((element) => element.bloquant), false);

  const couleurs = par('couleurs')!;
  assert.equal(couleurs.corrections.length, 2);
  assert.deepEqual(couleurs.corrections.map((carte) => carte.constats.length), [2, 4]);
  assert.equal(couleurs.questions.length, 3);
  assert.equal(couleurs.aFaire.length, 18 - 6 - 3);
  const tailles = par('tailles')!;
  assert.deepEqual([tailles.corrections.length, tailles.corrections[0].constats.length, tailles.questions.length, tailles.aFaire.length], [1, 2, 0, 0]);
  const regles = par('regles')!;
  assert.deepEqual([regles.corrections.length, regles.questions.length, regles.aFaire.length], [1, 0, 0]);
  const tokens = par('tokens')!;
  assert.deepEqual([tokens.corrections.length, tokens.questions.length, tokens.aFaire.length], [0, 0, 3]);
  assert.deepEqual(tokens.aFaire.map((carte) => carte.constat.code), ['C32', 'C32', 'C32']);
});

test('chaque constat visible est rangé une fois, dans l’ordre des constats', () => {
  const { elements } = elementsDuPanneau(constatsAlert, contexte);
  const ids = elements.flatMap((element) => element.constats.map((constat) => constat.id));
  assert.equal(new Set(ids).size, constatsAlert.length);
  for (const element of elements) {
    const dansLOrdre = element.constats.map((constat) => constatsAlert.indexOf(constat));
    assert.deepEqual(dansLOrdre, [...dansLOrdre].sort((a, b) => a - b));
  }
});

test('les cartes de corrections viennent avant les questions, puis les constats à faire', () => {
  const { elements } = elementsDuPanneau(constatsAlert, contexte);
  const couleurs = elements.find((element) => element.id === 'couleurs')!;
  // Une correction, une question et un constat à faire d’un même élément : la lecture suit les trois listes dans cet ordre.
  const lecture = [...couleurs.corrections.map(() => 'correction'), ...couleurs.questions.map(() => 'question'), ...couleurs.aFaire.map(() => 'a-faire')];
  assert.deepEqual(lecture, [...Array(2).fill('correction'), ...Array(3).fill('question'), ...Array(9).fill('a-faire')]);
  // Les constats à faire gardent l’ordre des constats.
  const rangs = couleurs.aFaire.map((carte) => constatsAlert.indexOf(carte.constat));
  assert.deepEqual(rangs, [...rangs].sort((a, b) => a - b));
  // Aucun constat d’une correction ou d’une question n’est aussi à faire.
  assert.equal(couleurs.aFaire.some((carte) => carte.constat.correction !== undefined || carte.constat.question !== undefined), false);
});

test('une question sans candidat reste à faire dans Figma', () => {
  const sansCandidat = constatBrut({ id: 'Q:1', question: { id: 'q:1', candidats: [] } });
  const { elements } = elementsDuPanneau([sansCandidat], { ...contexte, constats: [sansCandidat] });
  assert.deepEqual(elements.map((element) => [element.id, element.questions.length, element.aFaire.length]), [['couleurs', 0, 1]]);
});

test('un Bloquant compte dans son élément, se lit en tête et se retire des sections de « Tout »', () => {
  const bloquant = constatBrut({ id: 'C63:b', code: 'C63', type: 'bloquant', famille: 'tokens', faits: { genre: 'alias-supprime', variable: 'alert/x' } });
  const jeu = [...constatsAlert, bloquant];
  const { elements, bloquants, enTete, tenus } = elementsDuPanneau(jeu, { ...contexte, constats: jeu });
  const tokens = elements.find((element) => element.id === 'tokens')!;
  assert.deepEqual([tokens.points, tokens.bloquant], [4, true]);
  assert.equal(elements.filter((element) => element.bloquant).length, 1);
  assert.deepEqual(bloquants.map((constat) => constat.id), ['C63:b']);
  assert.deepEqual(enTete.aFaire.map((carte) => carte.constat.id), ['C63:b']);
  assert.deepEqual([enTete.corrections.length, enTete.questions.length], [0, 0]);
  assert.equal(tokens.aFaire.length, 4);
  const dansTout = sansLesBloquants(tokens);
  assert.equal(dansTout.aFaire.length, 3);
  assert.equal(dansTout.points, 4);
  assert.deepEqual(tenus, ['texte', 'variants', 'a11y']);
});

test('un Bloquant seul fait de son élément le seul élément, les autres sont tenus', () => {
  const bloquant = constatBrut({ id: 'C49:b', code: 'C49', type: 'bloquant', famille: 'contraste', faits: { champ: 'fills' } });
  const { elements, tenus, bloquants } = elementsDuPanneau([bloquant], { ...contexte, constats: [bloquant] });
  assert.deepEqual(elements.map((element) => [element.id, element.points, element.bloquant]), [['a11y', 1, true]]);
  assert.deepEqual(tenus, ['couleurs', 'tailles', 'texte', 'tokens', 'variants', 'regles']);
  assert.equal(bloquants.length, 1);
});

test('sans constat, tous les éléments sont tenus', () => {
  const vide = elementsDuPanneau([], { ...contexte, constats: [] });
  assert.deepEqual(vide, { elements: [], bloquants: [], enTete: { corrections: [], questions: [], aFaire: [] }, tenus: ELEMENTS_DU_PANNEAU.filter((id) => id !== 'libraries'), informations: [] });
});

test('chaque élément a un signe du kit', () => {
  assert.deepEqual(Object.keys(SIGNE_DE_L_ELEMENT), [...ELEMENTS_DU_PANNEAU]);
  for (const signe of Object.values(SIGNE_DE_L_ELEMENT)) assert.ok(SIGNES.some((candidat) => candidat.id === signe), signe);
});

test('une question répondue garde sa carte, avec la correction tirée, sans carte de correction ni point de plus', () => {
  const question = constatsAlert.find((constat) => constat.question);
  assert.ok(question?.question);
  const reponse = { id: 'rep:1', sorte: 'liaison' as const, cible: { layer: question.layers[0], champ: 'fills' }, avant: null, apres: { nom: 'alert/colors/info/standard/title' }, aRelire: { regle: 'r', avant: null } };
  const sans = elementsDuPanneau(constatsAlert, contexte);
  const avec = elementsDuPanneau(constatsAlert, contexte, { reponses: { [question.question.id]: reponse } });
  const couleurs = (panneau: typeof sans) => panneau.elements.find((element) => element.id === 'couleurs')!;
  assert.equal(couleurs(avec).questions.length, couleurs(sans).questions.length);
  const groupe = couleurs(avec).questions.find(({ carte }) => carte.id === question.question!.id)!;
  assert.deepEqual(groupe.effet?.lignes.map(({ id }) => id), ['rep:1']);
  assert.equal(couleurs(avec).corrections.length, couleurs(sans).corrections.length);
  assert.equal(couleurs(avec).points, couleurs(sans).points);
  // Écrite, la carte reste tant que la ligne du lot tient, et ne compte plus.
  const ecrite = elementsDuPanneau(constatsAlert, contexte, { reponses: { [question.question.id]: reponse }, ecrites: new Set(['rep:1']), montrerLesEcrites: true });
  assert.equal(couleurs(ecrite).points, couleurs(sans).points - 1);
  assert.equal(couleurs(ecrite).questions.find(({ carte }) => carte.id === question.question!.id)?.effet?.appliquee, true);
  const relue = elementsDuPanneau(constatsAlert, contexte, { reponses: { [question.question.id]: reponse }, ecrites: new Set(['rep:1']) });
  assert.equal(couleurs(relue).questions.length, couleurs(sans).questions.length - 1);
});

test('la préparation et le composant sans token sont des points de « Tokens du composant »', () => {
  const preparee = { cle: 'preparation:p', origine: 'preparation', section: 'liaisons', jetons: null, phrase: [], meta: [], lignes: [], layers: [], constats: [], faits: [], attente: [] } as CarteDeCorrections;
  const seul = elementsDuPanneau([], { ...contexte, constats: [] }, { preparee });
  assert.deepEqual(seul.elements.map((element) => [element.id, element.points, element.preparee === preparee, element.sansTokens]), [['tokens', 1, true, false]]);
  assert.deepEqual(seul.tenus, ['couleurs', 'tailles', 'texte', 'variants', 'regles', 'a11y']);
  const sansTokens = elementsDuPanneau(constatsAlert, contexte, { preparee, sansTokens: true });
  const tokens = sansTokens.elements.find((element) => element.id === 'tokens')!;
  assert.deepEqual([tokens.points, tokens.constats.length, tokens.sansTokens, tokens.preparee === preparee], [5, 3, true, true]);
  // Les autres éléments n'en portent rien, et les ajouts survivent au retrait des Bloquants.
  assert.equal(sansTokens.elements.filter((element) => element.id !== 'tokens').some((element) => element.preparee !== null || element.sansTokens), false);
  assert.equal(sansLesBloquants(tokens).sansTokens, true);
  assert.equal(sansLesBloquants(tokens).points, 5);
});

/* ---------- La section Informations (U5) ---------- */

const information = (extra: Partial<Constat>): Constat => constatBrut({ type: 'info', famille: 'contraste', limite: true, ...extra });
const VARIANTS_DU_JEU = [
  { id: 'v:1', nom: 'State=Default, Size=Small' },
  { id: 'v:2', nom: 'State=Disabled, Size=Small' },
  { id: 'v:3', nom: 'State=Disabled, Size=Large' },
];
const contexteDeLigne = { composant: 'Button', variants: VARIANTS_DU_JEU, layers: new Map([['l:icon', 'icon']]) };

test('un constat info sort des éléments, des nombres et de « Tout » : il se lit dans les informations', () => {
  const exclus = constatBrut({ id: 'C53', code: 'C53', type: 'info', famille: 'contraste', faits: { variantsExclus: 2 } });
  const degrade = information({ id: 'C49:degrade', code: 'C49', faits: { cause: 'degrade', champ: 'fills', usage: 'texte', calque: 'icon' } });
  const jeu = [...constatsAlert, exclus, degrade];
  const panneau = elementsDuPanneau(jeu, { ...contexte, constats: jeu });
  assert.deepEqual(panneau.informations.map((constat) => constat.id), ['C53', 'C49:degrade']);
  assert.equal(panneau.elements.reduce((somme, element) => somme + element.points, 0), 19);
  assert.deepEqual(panneau.elements.map((element) => [element.id, element.points]), [['couleurs', 14], ['tailles', 1], ['tokens', 3], ['regles', 1]]);
  assert.deepEqual(panneau.tenus, ['texte', 'variants', 'a11y']);
  assert.equal(panneau.elements.flatMap((element) => element.constats).some(estUneInformation), false);
  assert.equal(panneau.elements.flatMap((element) => element.aFaire).some((carte) => carte.constat.type === 'info'), false);
  assert.deepEqual(panneau.bloquants, []);
});

test('des informations seules ne font aucun point : tous les éléments sont tenus', () => {
  const seule = information({ id: 'C49:borne', code: 'C49', variants: [], faits: { borne: 5000, combinaisonsMesurees: 5000, combinaisonsNonMesurees: 12 } });
  const panneau = elementsDuPanneau([seule], { ...contexte, constats: [seule] });
  assert.deepEqual(panneau.elements, []);
  assert.deepEqual(panneau.tenus, ELEMENTS_DU_PANNEAU.filter((id) => id !== 'libraries'));
  assert.deepEqual(panneau.informations, [seule]);
});

test('C53 : le contraste non mesuré sur l’état exclu, avec sa ligne de lieu', () => {
  const ligne = ligneDInformation(constatBrut({ id: 'C53', code: 'C53', type: 'info', famille: 'contraste', variants: ['v:2', 'v:3'], faits: { variantsExclus: 2 } }), contexteDeLigne);
  assert.equal(ligne.phrase, 'Button Disabled 2 variantes sont désactivées. Le contraste et la taille de leur cible ne sont pas contrôlés.');
  assert.deepEqual(ligne.lieu.map((morceau) => (typeof morceau === 'string' ? morceau : 'mention' in morceau ? morceau.mention.segments.map(({ texte }) => texte) : morceau)), [['Button', 'Disabled', '2 variantes']]);
});

test('C53 : 18 variants exclus se comptent dans la phrase ; un seul ou aucun nombre garde le singulier', () => {
  const ligne = (faits: Constat['faits']) => ligneDInformation(constatBrut({ id: 'C53', code: 'C53', type: 'info', famille: 'contraste', variants: ['v:2'], faits }), contexteDeLigne).phrase;
  assert.equal(ligne({ variantsExclus: 18, ecriture: 'Disabled' }), 'Les 18 variantes Disabled sont désactivées : le contraste et la taille de leur cible ne sont pas contrôlés.');
  assert.equal(ligne({ variantsExclus: 1, ecriture: 'Disabled' }), 'Button Disabled Small est désactivée. Le contraste et la taille de leur cible ne sont pas contrôlés.');
  assert.equal(ligne({ ecriture: 'Disabled' }), 'Button Disabled Small est désactivée. Le contraste et la taille de leur cible ne sont pas contrôlés.');
  assert.equal(ligne({ variantsExclus: '18', ecriture: 'Disabled' }), 'Button Disabled Small est désactivée. Le contraste et la taille de leur cible ne sont pas contrôlés.');
});

test('C53 : le variant désactivé s’écrit comme le kit le donne, axe booléen compris', () => {
  const ligne = ligneDInformation(constatBrut({ id: 'C53', code: 'C53', type: 'info', famille: 'contraste', variants: ['v:2'], faits: { variantsExclus: 1, ecriture: 'Disabled=True' } }), contexteDeLigne);
  assert.equal(ligne.phrase, 'Button True est désactivée. Le contraste et la taille de leur cible ne sont pas contrôlés.');
});

test('C49 : une valeur hors des limites d’une couleur se dit comme `ucm check` la dit', () => {
  const source = readFileSync(join(__dirname, '..', '..', 'kit', 'src', 'lecteurs', 'diagnostic-contrastes.mjs'), 'utf8');
  const phrase = /"hors-limites": "([^"]+)"/.exec(source)?.[1];
  assert.ok(phrase, 'la cause hors-limites a disparu du kit');
  const ligne = ligneDInformation(information({ id: 'C49:g', code: 'C49', variants: ['v:1'], layers: ['l:icon'], faits: { cause: 'couleur-hors-gamut', champ: 'fills', usage: 'texte', calque: 'icon' } }), contexteDeLigne);
  assert.ok(ligne.phrase.includes(phrase), `${ligne.phrase} ne dit pas « ${phrase} »`);
});

test('C49 et C50 avec limite : « Contraste non mesuré : » suivi de la cause', () => {
  const limite = (cause: string, champ: string, code: 'C49' | 'C50' = 'C49'): string => ligneDInformation(information({ id: `${code}:${cause}`, code, variants: ['v:1'], layers: ['l:icon'], faits: { cause, champ, usage: 'texte', calque: 'icon' } }), contexteDeLigne).phrase;
  assert.equal(limite('degrade', 'fills'), 'Contraste non mesuré : le fill du layer icon est un dégradé.');
  assert.equal(limite('image', 'strokes', 'C50'), 'Contraste non mesuré : le stroke du layer icon est une image.');
  assert.equal(limite('peinture-superposee', 'fills'), 'Contraste non mesuré : le fill du layer icon superpose plusieurs fills.');
  assert.equal(limite('mode-de-fusion', 'fills'), 'Contraste non mesuré : le fill du layer icon utilise un blend mode.');
  assert.equal(limite('flou-arriere-plan', 'fills'), 'Contraste non mesuré : le fill du layer icon est posé sur un flou d’arrière-plan.');
  assert.equal(limite('fond-indetermine', 'strokes', 'C50'), 'Contraste non mesuré : le stroke du layer icon est posé sur un fond que le plugin ne détermine pas.');
  assert.equal(limite('inconnue', 'fills'), 'Contraste non mesuré : le fill du layer icon n’a pas pu être lu.');
  assert.equal(limite('couleur-hors-gamut', 'fills'), "Contraste non mesuré : le fill du layer icon a une valeur hors des limites d'une couleur.");
  // Le layer est dans la phrase : la ligne de lieu ne le répète pas.
  const lieu = ligneDInformation(information({ id: 'x', code: 'C49', variants: ['v:1'], layers: ['l:icon'], faits: { cause: 'degrade', champ: 'fills', calque: 'icon' } }), contexteDeLigne).lieu;
  assert.equal(JSON.stringify(lieu).includes('layer'), false);
});

test('C49 borne : les paires non mesurées sur le total, même au-delà de 2^53', () => {
  const borne = (mesurees: number, nonMesurees: string | number): string => ligneDInformation(information({
    id: 'C49:borne', code: 'C49', variants: [], faits: { borne: 5000, combinaisonsMesurees: mesurees, combinaisonsNonMesurees: nonMesurees },
  }), contexteDeLigne).phrase;
  assert.equal(borne(400, 12), '12 paires de couleurs non mesurées sur 412.');
  assert.equal(borne(5000, '16677181699661569'), '16677181699661569 paires de couleurs non mesurées sur 16677181699666569.');
  assert.equal(borne(5000, 1), '1 paire de couleurs non mesurée sur 5001.');
  assert.deepEqual(ligneDInformation(information({ id: 'b', code: 'C49', variants: [], faits: { borne: 5000, combinaisonsMesurees: 1, combinaisonsNonMesurees: 2 } }), contexteDeLigne).lieu, []);
});

test('C67 : une icône que les règles ne contrôlent pas', () => {
  const nonPilotee = information({ id: 'C67:a', code: 'C67', famille: 'regles', variants: ['v:1'], layers: ['l:icon'], faits: { calque: 'icon', cause: 'icone-non-pilotee' } });
  assert.equal(ligneDInformation(nonPilotee, contexteDeLigne).phrase, 'L’icône du layer icon n’est pilotée par aucune propriété : ses icônes ne sont pas contrôlées.');
});

const nonLues = information({ id: 'C67:b', code: 'C67', famille: 'regles', variants: ['v:1'], layers: ['l:icon'], faits: { calque: 'icon', cause: 'icones-permises-non-lues', propriete: 'icon' } });

test('C67 icones-permises-non-lues ne donne aucune ligne d’information dans le panneau', () => {
  assert.deepEqual(elementsDuPanneau([nonLues], contexte).informations, []);
});

test('C67 icone-non-pilotee donne toujours une ligne d’information', () => {
  const nonPilotee = information({ id: 'C67:a', code: 'C67', famille: 'regles', variants: ['v:1'], layers: ['l:icon'], faits: { calque: 'icon', cause: 'icone-non-pilotee' } });
  assert.deepEqual(elementsDuPanneau([nonPilotee, nonLues], contexte).informations.map((constat) => constat.id), ['C67:a']);
});

test('le rapport exporté garde le C67 icones-permises-non-lues', () => {
  const analyse = { statut: 'complete', recueA: 1, ignores: [], constats: [], tous: [nonLues] } as unknown as AnalyseRecue;
  const rapport = JSON.parse(contenuDuRapport({ id: 'x', nom: 'X' }, analyse, '{}', new Date(0)));
  assert.deepEqual(rapport.analyse.constats.map((constat: Constat) => constat.id), ['C67:b']);
});

test('le fond lu sur la page Figma est une information qui nomme elevation/raised', () => {
  const repli = information({ id: 'fond-de-repli', code: 'C50', variants: ['v:1'], layers: ['l:icon'], faits: { cause: 'fond-de-repli', fond: '#eef2f6' } });
  assert.equal(ligneDInformation(repli, contexteDeLigne).phrase, 'Fond lu sur la page Figma : `elevation/raised` est introuvable.');
});

test('une carte de 180 constats compte pour un point, et le total du sommaire suit', () => {
  const variants = Array.from({ length: 90 }, (_, rang) => ({ id: `v:${rang}`, nom: `Color=C${rang}` }));
  const constats = variants.flatMap((variant) => ['arrow-left-long', 'arrow-right-long'].map((fleche) => constatBrut({
    id: `C24:${variant.id}:${fleche}`, code: 'C24', type: 'verifier', famille: 'liaisons', variants: [variant.id], layers: [`${variant.id}/${fleche}`],
    faits: { champ: 'fills', role: 'foreground', attendu: 'background', chemin: `${fleche} › Vector` },
  })));
  const layers = new Map(constats.map((constat) => [constat.layers[0], 'wrapper']));
  const panneau = elementsDuPanneau(constats, { composant: 'Button', variants, layers, constats });
  assert.equal(constats.length, 180);
  const couleurs = panneau.elements.find((element) => element.id === 'couleurs')!;
  assert.deepEqual([couleurs.constats.length, couleurs.aFaire.length, couleurs.points], [180, 2, 2], 'une carte par flèche, pas une par constat');
  assert.equal(panneau.elements.reduce((somme, element) => somme + element.points, 0), 2);
});
