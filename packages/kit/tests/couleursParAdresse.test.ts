/**
 * Tour 2, lot K : le kit lit le verdict d'une peinture à son adresse (calque, champ, indice). C87 vise la liaison du rang jugé (E-1), C25
 * traite la plage d'un texte uniforme comme la peinture du calque (E-2), et C92 se tait sur le calque peint, non sur l'instance de l'icône (B2-1).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { constatsDesCouleursDesPieces } from '../src/controles/couleursDesPieces';
import { constatsDesCouleursDInstance } from '../src/controles/couleursDansLesInstances';
import { proposerLesCorrections } from '../src/controles/corrections';
import type { CouleurDePieceJugee, ReleveDeComposant } from '../src/controles';

const liaison = (indice: number) => ({ champ: 'fills', indice, porteur: 'fond', variable: { id: 'gris', cle: 'gris', nom: 'gris/300', collection: 'primitives', distante: false } });

test('E-1 : deux liaisons du même token se jugent à leur indice, C87 ne vise que celle que le verdict désigne', () => {
  const releve: ReleveDeComposant = {
    version: 1, jeu: { cle: 'h', id: 'h', nom: 'Hublot' }, proprietes: [], variants: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    wrappers: [{ id: 'piece', cle: 'piece', nom: '.Volet', proprietes: [], variants: [{
      id: 'v', nom: '.Volet', valeurs: {}, modesEffectifs: {}, liaisons: [], layers: [{
        id: 'fond', nom: 'Fond', type: 'FRAME', parent: null, visible: true, opacite: 1,
        dimensions: { x: 0, y: 0, largeur: 24, hauteur: 24 }, peintures: [], valeursEnDur: [], liaisons: [liaison(0), liaison(1)],
      }],
    }] }],
  };
  const couleur = (indice: number, verdict: CouleurDePieceJugee['verdict']): CouleurDePieceJugee => ({ variant: 'v', noeuds: ['fond'], champ: 'fills', token: 'primitives.gris.300', verdict, indice });
  const constats = constatsDesCouleursDesPieces(releve, [couleur(0, 'apercu'), couleur(1, 'anomalie')], 'components');
  assert.deepEqual(constats.map(({ id }) => id), ['C87:v:fond:fills:1']);
});

test('E-2 : C25 se tait sur les plages d’un texte uniforme dont la peinture est un aperçu, et garde celles d’un texte mixte', () => {
  const peinture = (r: number) => ({ champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r, g: r, b: r, a: 1 } });
  const releve = (calque: unknown[], plage: unknown[]): ReleveDeComposant => ({
    version: 1, jeu: { cle: 'piece', id: 'piece', nom: '.Corps' }, proprietes: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [{ id: 'var', nom: 'Default', valeurs: {}, modesEffectifs: {}, layers: [{
      id: 'texte', nom: 'Texte', type: 'TEXT', parent: null, visible: true, opacite: 1,
      dimensions: { x: 0, y: 0, largeur: 100, hauteur: 20 }, peintures: calque, liaisons: [], valeursEnDur: [],
      texte: { caracteres: 'Libellé', plages: [{ debut: 0, fin: 7, peintures: plage, liaisons: [] }] },
    }] }],
  } as unknown as ReleveDeComposant);
  const hote = {
    statut: 'unique' as const, hote: { id: 'hote', nom: 'Pastille' }, dossier: 'components', occurrences: [], correspondances: [],
    limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 1 },
  };
  const catalogue = { version: 1 as const, library: null, collections: [], variables: [] };
  const couleurs: CouleurDePieceJugee[] = [{ variant: 'var', noeuds: ['texte'], champ: 'fills', token: 'libre:0.4,0.4,0.4@1', enDur: true, indice: 0, verdict: 'apercu' }];
  const c25 = (r: ReleveDeComposant) => proposerLesCorrections(r, catalogue, [], { hote, couleurs }).filter(({ code }) => code === 'C25').map(({ id }) => id);
  assert.deepEqual(c25(releve([peinture(0.4)], [peinture(0.4)])), [], 'texte uniforme : la plage est la peinture du calque');
  assert.deepEqual(c25(releve([], [peinture(0.4)])), ['C25:var:texte:fills:p0-7'], 'texte mixte : aucun verdict ne couvre la plage');
});

test('B2-1 : le C92 d’un tracé se tait à l’adresse du calque peint, jamais pour un autre tracé de la même icône', () => {
  const trace = (id: string) => ({
    calque: { id, nom: 'Tracé', type: 'VECTOR' }, champ: 'fills' as const, indice: 0, inchangee: true as const,
    posee: { peinture: { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL' }, liaison: { variable: { id: 'icone', cle: 'icone', nom: 'icon/color/icon', collection: 'components', distante: false } } },
    attendue: null,
  });
  const releve = {
    version: 1, jeu: { cle: 'piece', id: 'piece', nom: '.Cellule' }, proprietes: [], espaceDeCouleur: 'srgb', variants: [],
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    wrappers: [{ id: 'cle', cle: 'cle', nom: '.Cellule', proprietes: [], variants: [{
      id: 'v', nom: 'Default', valeurs: {}, modesEffectifs: {}, liaisons: [], layers: [{
        id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [],
        instanceDe: { cle: 'lib', nom: 'Icon', distante: false, pilotee: null }, peinturesDInstance: [trace('Iicone;t1'), trace('Iicone;t2')],
      }],
    }] }],
  } as unknown as ReleveDeComposant;
  const hote = {
    statut: 'unique' as const, hote: { id: 'h', nom: 'Hote' }, dossier: 'components', occurrences: [], correspondances: [],
    limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 1 },
  };
  const verdicts: CouleurDePieceJugee[] = [{ variant: 'v', noeuds: ['Iicone;t1'], champ: 'fills', token: 'icone', verdict: 'apercu', indice: 0 }];
  const ids = (liste: readonly CouleurDePieceJugee[]) => constatsDesCouleursDInstance(releve, 'components', hote, undefined, liste).filter(({ code }) => code === 'C92').map(({ id }) => id);
  assert.equal(ids([]).length, 2, 'témoin : sans verdict, les deux tracés ont un C92');
  assert.deepEqual(ids(verdicts), ['C92:v:icone:Iicone;t2:fills:0']);
});
