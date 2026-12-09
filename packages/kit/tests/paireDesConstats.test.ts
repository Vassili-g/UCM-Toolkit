/**
 * P43, lot 4.1 : ce que la phrase d'un constat laisse à la carte. La paire de tokens (le token d'aujourd'hui, celui qu'UCM attend)
 * est une donnée du kit, déduite par la règle d'écriture, jamais choisie parmi plusieurs ; la phrase ne cite alors plus le token.
 * La mesure de contraste garde son rapport, son seuil, son état et ses modes. L'instantané `fixtures/phrases-des-constats.json` garde
 * les phrases ; ce fichier garde la forme des détails.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat } from '../src/controles/index.js';
import { phraseDeConstat, type DetailDePhrase, type PhraseDeConstat } from '../src/controles/phrasesDesConstats.js';
import { aplatirLesMorceaux, objetsRepetes } from '../src/referentiel/carte.js';
import type { Mention } from '../src/referentiel/mentions.js';

const CONTEXTE = { composant: 'Pastille', variants: [{ id: 'v1', nom: 'Severity=info, Variant=standard' }], layers: new Map([['l1', 'container']]) };
const constat = (code: Constat['code'], faits: Constat['faits']): Constat =>
  ({ id: `${code}:x`, code, type: 'corriger', famille: 'liaisons', variants: ['v1'], layers: ['l1'], faits });
const phrase = (c: Constat): PhraseDeConstat => {
  const rendu = phraseDeConstat(c, CONTEXTE, [c]);
  assert.ok(rendu !== null, c.code);
  return rendu;
};
const paireDe = (p: PhraseDeConstat): Extract<DetailDePhrase, { sorte: 'paire' }> | undefined => p.details.find((detail): detail is Extract<DetailDePhrase, { sorte: 'paire' }> => detail.sorte === 'paire');
const chemin = (mention: Mention): string => mention.segments.map(({ texte }) => texte).join('');
const marques = (mention: Mention): string[] => mention.segments.flatMap((segment) => (segment.parties ?? []).flatMap((partie) => (partie.marque === undefined ? [] : [`${partie.marque}:${partie.texte}`])));

test('C10, un token : la paire dit le token d’aujourd’hui et celui que l’écriture d’UCM donne, et la phrase ne cite plus le token', () => {
  const rendu = phrase(constat('C10', { token: 'Pastille/size/md/padding-x', segment: 'md', attendu: 'medium', tokens: 1 }));
  const paire = paireDe(rendu)!;
  assert.equal(chemin(paire.avant), 'Pastille/size/md/padding-x');
  assert.equal(chemin(paire.apres), 'Pastille/size/medium/padding-x');
  assert.deepEqual(marques(paire.avant), ['retire:md']);
  assert.deepEqual(marques(paire.apres), ['retenu:medium']);
  assert.equal(paire.titreApres, 'attendu');
  assert.equal(aplatirLesMorceaux(rendu.quoi), 'Ce token écrit `md`. UCM écrit `medium`.');
});

test('C10, plusieurs tokens, ou un segment qui n’est pas une seule fois dans le chemin : pas de paire, la phrase garde son exemple', () => {
  const plusieurs = phrase(constat('C10', { token: 'Pastille/size/md/padding-x', segment: 'md', attendu: 'medium', tokens: 3 }));
  assert.equal(paireDe(plusieurs), undefined);
  assert.match(aplatirLesMorceaux(plusieurs.quoi), /3 tokens écrivent `md`, comme `size\/md\/padding-x`/);
  const ambigu = phrase(constat('C10', { token: 'Pastille/md/md/gap', segment: 'md', attendu: 'medium', tokens: 1 }));
  assert.equal(paireDe(ambigu), undefined);
  assert.match(aplatirLesMorceaux(ambigu.quoi), /`md\/md\/gap` écrit `md`/);
});

test('C9, un token : la paire donne le token écrit comme la variante', () => {
  const rendu = phrase(constat('C9', { token: 'Pastille/size/sm/gap', segment: 'sm', valeur: 'Small', tokens: 1 }));
  const paire = paireDe(rendu)!;
  assert.equal(chemin(paire.apres), 'Pastille/size/Small/gap');
  assert.equal(aplatirLesMorceaux(rendu.quoi), 'Ce token écrit `sm`. La variante écrit `Small`.');
});

test('C8 et C9 gardent les deux écritures dans la phrase, avec ou sans paire de tokens', () => {
  for (const tokens of [1, 3]) {
    const c8 = phrase(constat('C8', { token: 'Pastille/Size/Md/gap', segment: 'Md', attendu: 'Medium', tokens }));
    const c9 = phrase(constat('C9', { token: 'Pastille/Size/sm/gap', segment: 'sm', valeur: 'Small', tokens }));
    assert.match(aplatirLesMorceaux(c8.quoi), /`Md`.*`Medium`/);
    assert.match(aplatirLesMorceaux(c9.quoi), /`sm`.*`Small`/);
  }
});

test('C17, un token : la paire est à créer, avec le rôle attendu à la place du dernier segment ; un chemin sans ce rôle au bout n’en a pas', () => {
  const faits = { token: 'Pastille/color/info/standard/background', role: 'background', attendu: 'border', champ: 'strokes' };
  const rendu = phrase(constat('C17', faits));
  const paire = paireDe(rendu)!;
  assert.equal(chemin(paire.apres), 'Pastille/color/info/standard/border');
  assert.deepEqual(marques(paire.avant), ['cause:background']);
  assert.deepEqual(marques(paire.apres), ['retenu:border']);
  assert.equal(paire.titreApres, 'a-creer');
  assert.equal(aplatirLesMorceaux(rendu.quoi), 'Le stroke est lié à un token background. Il faut un token border pour ce layer.');
  assert.equal(paireDe(phrase(constat('C17', { ...faits, token: 'Pastille/background/info' }))), undefined);
  assert.equal(paireDe(phrase(constat('C17', { ...faits, tokensDuGroupe: 3 }))), undefined, 'une carte de groupe ne nomme aucun token');
});

test('C66, un seul token prévu : la paire le dit ; deux tokens prévus, aucun n’est choisi', () => {
  const seul = phrase(constat('C66', { motif: 'couleur-hors-premier-plan', variable: 'neutral/surface/foreground', attendu: 'button/color/primary/foreground' }));
  assert.equal(chemin(paireDe(seul)!.apres), 'button/color/primary/foreground');
  assert.ok(!aplatirLesMorceaux(seul.quoi).includes('`'), 'la phrase ne cite aucun token');
  const deux = phrase(constat('C66', { motif: 'couleur-hors-premier-plan', variable: 'neutral/surface/foreground', attendu: 'a/icon,a/foreground' }));
  assert.equal(paireDe(deux), undefined);
});

test('la phrase d’une paire et sa paire ne citent aucun objet deux fois', () => {
  const rendu = phrase(constat('C10', { token: 'Pastille/size/md/padding-x', segment: 'md', attendu: 'medium', tokens: 1 }));
  const paire = paireDe(rendu)!;
  const carte = { id: 'c', tete: { gravite: 'corriger' as const }, ou: [], quoi: [...rendu.quoi], encart: { forme: 'valeurs' as const, titreAvant: 'a', titreApres: 'b', lignes: [{ id: 'p', avant: [{ mention: paire.avant }], apres: [{ mention: paire.apres }] }] } };
  assert.deepEqual(objetsRepetes(carte), []);
});

const contraste = (faits: Constat['faits'], code: Constat['code'] = 'C49'): PhraseDeConstat => phrase({ ...constat(code, faits), type: 'verifier', famille: 'contraste' });

test('une mesure de texte garde son rapport, son seuil, son état et chaque mode mesuré', () => {
  const rendu = contraste({ usage: 'texte', rapport: 3.904, seuil: 4.5, mode: 'Theme en Dark', premierPlan: '#777777', fond: '#111111', rapports: JSON.stringify([['Theme en Light', 7.1], ['Theme en Dark', 3.9]]) });
  const mesure = rendu.details.find((detail) => detail.sorte === 'mesure');
  assert.deepEqual(mesure, { sorte: 'mesure', rapport: '3,90:1', seuil: '4,5:1', modes: 'Theme en Dark', tenu: false, echantillon: { premierPlan: '#777777', fond: '#111111' } });
  const autres = rendu.details.find((detail) => detail.sorte === 'autres-modes');
  assert.deepEqual(autres && 'mesures' in autres ? autres.mesures : null, [
    { mode: 'Theme en Light', rapport: '7,10:1', tenu: true },
    { mode: 'Theme en Dark', rapport: '3,90:1', tenu: false },
  ]);
});

test('un stroke ou un anneau mesuré rend sa mesure, que la phrase soit sur la page ou non, et ne la met plus dans le lieu', () => {
  const stroke = contraste({ usage: 'stroke', rapport: 2.7, seuil: 3, mode: 'Theme en Dark', premierPlan: '#222222', fond: '#333333' }, 'C50');
  assert.deepEqual(stroke.details, [{ sorte: 'mesure', rapport: '2,70:1', seuil: '3:1', modes: 'Theme en Dark', tenu: false, echantillon: { premierPlan: '#222222', fond: '#333333' } }]);
  assert.equal(stroke.lieu.sorte, 'constat');
  assert.equal(stroke.lieu.sorte === 'constat' ? stroke.lieu.apres : undefined, undefined);
  const anneau = contraste({ usage: 'anneau', rapport: 1.5, seuil: 3, calque: 'Ring' }, 'C50');
  assert.deepEqual(anneau.details, [{ sorte: 'mesure', rapport: '1,50:1', seuil: '3:1', modes: '', tenu: false, echantillon: null }]);
  assert.deepEqual(contraste({ usage: 'stroke' }, 'C50').details, [], 'sans mesure, aucune ligne inventée');
});
