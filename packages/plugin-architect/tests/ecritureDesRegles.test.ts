/** L'écriture des règles : relecture avant écriture, motifs sautés, ajout des règles manquantes, retrait refusé. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Correction } from '@ucm-kit/core/controles';
import { releveVide } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import type { ReleveDeSource } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import { cibleCompacte } from 'ucm-plugin-socle/src/composant/template/modele';
import type { ModeleDeRegles } from 'ucm-plugin-socle/src/composant/template/modele';
import type { CibleDeCreation } from 'ucm-plugin-socle/src/composant/template/ecriture';
import * as ecritureDuSocle from 'ucm-plugin-socle/src/composant/template/ecriture';
import type { PieceAPoser } from 'ucm-plugin-socle/src/composant/template/modele';
import type { SourcesDeCreation } from 'ucm-plugin-socle/src/composant/template/sources';

import { ecrireLesRegles } from '../src/ecriture/regles';
import type { PortDEcritureDesRegles } from '../src/ecriture/regles';

const regle = (tag: 'prop' | 'boolean', cible: string) => ({ genre: 'regle' as const, tag, cible });
const modele: ModeleDeRegles = { nom: 'Alert', sections: [] };
const sources = {} as SourcesDeCreation;
const correction = (operation: string, id = 'c1'): Correction => ({ id, sorte: 'regles', cible: { layer: '1:2' }, avant: null, apres: { nom: operation }, aRelire: { regle: 'regles', avant: null } });

const modeleDe = (tag: 'prop' | 'boolean', ...cibles: string[]): ModeleDeRegles => ({ nom: 'Alert', sections: [{ tag, elements: cibles.map((cible) => regle(tag, cible)) }] });

function banc(sur: { composant?: boolean; releve?: Partial<ReleveDeSource>; refus?: boolean; leve?: boolean; sansConteneur?: boolean; presentes?: string[]; leveAjout?: boolean; orphelin?: boolean; pieces?: PieceAPoser[]; levePieces?: boolean } = {}) {
  const appels: string[] = [];
  const geste: CibleDeCreation[][] = [];
  const ajoutees: ModeleDeRegles[] = [];
  const port: PortDEcritureDesRegles = {
    composant: async () => (sur.composant === false ? null : ({ id: '1:2', name: 'Alert' } as ComponentSetNode)),
    releve: async () => ({ ...releveVide(), ...sur.releve }),
    resoudre: async () => (sur.refus ? { sources: null, refus: 'non' } : { sources, refus: null }),
    presentes: async () => new Set((sur.presentes ?? []).map(cibleCompacte)),
    conteneur: async () => (sur.sansConteneur ? null : ({ id: '9:9' } as InstanceNode)),
    ajouter: async (_conteneur, manquantes) => {
      appels.push('ajouter');
      ajoutees.push(manquantes);
      if (sur.leveAjout) throw new Error('Figma refuse');
      return { conteneur: {} as InstanceNode, regles: 1 };
    },
    nommerLOrphelin: async () => {
      appels.push('nommer');
      return sur.orphelin !== false;
    },
    creer: async () => {
      appels.push('creer');
      if (sur.leve) throw new Error('Figma refuse');
      return { conteneur: {} as InstanceNode, regles: 3 };
    },
    ...(sur.pieces === undefined ? {} : {
      pieces: async () => {
        if (sur.levePieces) throw new Error('Figma refuse');
        return sur.pieces!;
      },
      creerEnUnGeste: async (cibles) => {
        appels.push('geste');
        geste.push([...cibles]);
        return { conteneurs: cibles.map(() => ({}) as InstanceNode), regles: 3 };
      },
    }),
  };
  return { port, appels, ajoutees, geste };
}

const modeles = new Map([['c1', modele]]);

/** Le bloc que l'écriture dit avoir écrit sur le composant du banc, ou sur une de ses pièces. */
const bloc = (sorte: 'cree' | 'rempli' | 'ajoute', regles: number, nom = 'Alert', composant = '1:2') => ({ composant, nom, sorte, regles });
const blocDePiece = (nom: string) => bloc('cree', 1, nom, `p:${nom}`);

test('une création relit, puis écrit', async () => {
  const b = banc();
  const rendu = await ecrireLesRegles([correction('creer')], () => {}, modeles, b.port);
  assert.deepEqual(rendu, { ecrites: ['c1'], sautees: [], blocs: [bloc('cree', 0)] });
  assert.deepEqual(b.appels, ['creer']);
});

test('remplir écrit le nom dans l’unique conteneur au nom vide, sans rien créer (Q-F89-6)', async () => {
  const b = banc();
  const rendu = await ecrireLesRegles([correction('remplir')], () => {}, modeles, b.port);
  assert.deepEqual(rendu, { ecrites: ['c1'], sautees: [], blocs: [bloc('rempli', 0)] });
  assert.deepEqual(b.appels, ['nommer']);
});

test('remplir sur un conteneur vierge pose le modèle dedans, comme creer', async () => {
  const b = banc({ releve: { conteneurVierge: {} as InstanceNode } });
  const rendu = await ecrireLesRegles([correction('remplir')], () => {}, modeles, b.port);
  assert.deepEqual(rendu, { ecrites: ['c1'], sautees: [], blocs: [bloc('rempli', 0)] });
  assert.deepEqual(b.appels, ['creer']);
});

test('remplir saute objet-change quand la page n’a plus un seul conteneur sans nom, ou que le composant a son conteneur', async () => {
  const plusDOrphelin = banc({ orphelin: false });
  assert.deepEqual((await ecrireLesRegles([correction('remplir')], () => {}, modeles, plusDOrphelin.port)).sautees, [{ id: 'c1', motif: 'objet-change' }]);
  const apparu = banc({ releve: { conteneurDuComposant: true } });
  assert.deepEqual((await ecrireLesRegles([correction('remplir')], () => {}, modeles, apparu.port)).sautees, [{ id: 'c1', motif: 'objet-change' }]);
  assert.deepEqual([...plusDOrphelin.appels, ...apparu.appels], ['nommer']);
});

test('un composant disparu : sautée objet-change, rien d’écrit', async () => {
  const b = banc({ composant: false });
  const rendu = await ecrireLesRegles([correction('creer')], () => {}, modeles, b.port);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'c1', motif: 'objet-change' }] });
  assert.deepEqual(b.appels, []);
});

test('une instance de règles apparue depuis l’analyse : sautée objet-change', async () => {
  const b = banc({ releve: { conteneurDuComposant: true } });
  const rendu = await ecrireLesRegles([correction('creer')], () => {}, modeles, b.port);
  assert.deepEqual(rendu.sautees, [{ id: 'c1', motif: 'objet-change' }]);
  assert.deepEqual(b.appels, []);
});

test('une erreur de Figma devient une sautée erreur, et la suivante s’écrit', async () => {
  const b = banc({ leve: true });
  const rendu = await ecrireLesRegles([correction('creer')], () => {}, modeles, b.port);
  assert.deepEqual(rendu.sautees, [{ id: 'c1', motif: 'conteneur-reste' }]);
  const refus = await ecrireLesRegles([correction('creer')], () => {}, modeles, banc({ refus: true }).port);
  assert.deepEqual(refus.sautees, [{ id: 'c1', motif: 'erreur' }]);
});

test('retrait sur une instance remplie : sauté instance-remplie ; ajout : une écriture', async () => {
  const b = banc({ releve: { conteneurDuComposant: true } });
  const ajoutable = new Map([['a', modeleDe('prop', 'size.sm')]]);
  const rendu = await ecrireLesRegles([correction('ajouter', 'a'), correction('retirer', 'r')], () => {}, ajoutable, b.port);
  assert.deepEqual(rendu, { ecrites: ['a'], sautees: [{ id: 'r', motif: 'instance-remplie' }], blocs: [bloc('ajoute', 1)] });
  assert.deepEqual(b.appels, ['ajouter']);
});

test('deux ajouts du même composant : un seul appel, modèle fusionné dans l’ordre prop puis boolean', async () => {
  const b = banc({ releve: { conteneurDuComposant: true } });
  const deux = new Map([['b', modeleDe('boolean', 'disabled')], ['a', modeleDe('prop', 'size.sm', 'size.lg')]]);
  const rendu = await ecrireLesRegles([correction('ajouter', 'b'), correction('ajouter', 'a')], () => {}, deux, b.port);
  assert.deepEqual(rendu, { ecrites: ['b', 'a'], sautees: [], blocs: [bloc('ajoute', 1)] });
  assert.deepEqual(b.appels, ['ajouter']);
  assert.deepEqual(b.ajoutees[0], { nom: 'Alert', sections: [{ tag: 'prop', elements: [regle('prop', 'size.sm'), regle('prop', 'size.lg')] }, { tag: 'boolean', elements: [regle('boolean', 'disabled')] }] });
});

test('second passage, cibles déjà présentes : rien d’écrit, sauté objet-change', async () => {
  const b = banc({ releve: { conteneurDuComposant: true }, presentes: ['size.sm', 'Size.lg'] });
  const rendu = await ecrireLesRegles([correction('ajouter', 'a')], () => {}, new Map([['a', modeleDe('prop', 'size.sm', 'size.lg')]]), b.port);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'a', motif: 'objet-change' }] });
  assert.deepEqual(b.appels, []);
});

test('une correction déjà satisfaite ne bloque pas l’autre du groupe', async () => {
  const b = banc({ releve: { conteneurDuComposant: true }, presentes: ['size.sm'] });
  const deux = new Map([['a', modeleDe('prop', 'size.sm')], ['b', modeleDe('boolean', 'disabled')]]);
  const rendu = await ecrireLesRegles([correction('ajouter', 'a'), correction('ajouter', 'b')], () => {}, deux, b.port);
  assert.deepEqual(rendu, { ecrites: ['b'], sautees: [{ id: 'a', motif: 'objet-change' }], blocs: [bloc('ajoute', 1)] });
  assert.deepEqual(b.ajoutees[0].sections, [{ tag: 'boolean', elements: [regle('boolean', 'disabled')] }]);
});

test('un modèle absent de l’analyse : sauté objet-change', async () => {
  const b = banc({ releve: { conteneurDuComposant: true } });
  const rendu = await ecrireLesRegles([correction('ajouter', 'inconnue')], () => {}, new Map(), b.port);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'inconnue', motif: 'objet-change' }] });
  assert.deepEqual(b.appels, []);
});

test('ajout sans conteneur : sauté objet-change', async () => {
  const b = banc({ sansConteneur: true });
  const rendu = await ecrireLesRegles([correction('ajouter', 'a')], () => {}, new Map([['a', modeleDe('prop', 'size.sm')]]), b.port);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'a', motif: 'objet-change' }] });
  assert.deepEqual(b.appels, []);
});

test('ajout sans sources : erreur pour tout le groupe', async () => {
  const b = banc({ refus: true });
  const deux = new Map([['a', modeleDe('prop', 'size.sm')], ['b', modeleDe('boolean', 'disabled')]]);
  const rendu = await ecrireLesRegles([correction('ajouter', 'a'), correction('ajouter', 'b')], () => {}, deux, b.port);
  assert.deepEqual(rendu.sautees, [{ id: 'a', motif: 'erreur' }, { id: 'b', motif: 'erreur' }]);
  assert.deepEqual(b.appels, []);
});

test('l’écriture de l’ajout lève : erreur pour tout le groupe', async () => {
  const b = banc({ leveAjout: true });
  const deux = new Map([['a', modeleDe('prop', 'size.sm')], ['b', modeleDe('boolean', 'disabled')]]);
  const rendu = await ecrireLesRegles([correction('ajouter', 'a'), correction('ajouter', 'b')], () => {}, deux, b.port);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'a', motif: 'erreur', cause: 'Figma refuse' }, { id: 'b', motif: 'erreur', cause: 'Figma refuse' }], peutAvoirEcrit: true });
});

test('les corrections d’une autre sorte sont ignorées', async () => {
  const b = banc();
  const autre: Correction = { ...correction('creer'), sorte: 'liaison' };
  assert.deepEqual(await ecrireLesRegles([autre], () => {}, modeles, b.port), { ecrites: [], sautees: [] });
});

const piece = (nom: string, releve: Partial<ReleveDeSource> = {}): PieceAPoser => ({
  composant: { id: `p:${nom}`, name: nom } as ComponentSetNode,
  modele: { nom, sections: [{ tag: 'prop', elements: [regle('prop', 'size.sm')] }] },
  releve: { ...releveVide(), ...releve },
});

test('une création pose le bloc de chaque composant interne dans le même geste, avec son modèle et sa page', async () => {
  const b = banc({ pieces: [piece('.Coque'), piece('.Bague', { conteneurVierge: { id: 'v' } as InstanceNode })] });
  const rendu = await ecrireLesRegles([correction('creer')], () => {}, modeles, b.port);
  assert.deepEqual(rendu, { ecrites: ['c1'], sautees: [], blocs: [bloc('cree', 0), blocDePiece('.Coque'), blocDePiece('.Bague')] });
  assert.deepEqual(b.appels, ['geste']);
  const [cibles] = b.geste;
  assert.deepEqual(cibles.map((cible) => cible.composant.id), ['1:2', 'p:.Coque', 'p:.Bague']);
  assert.deepEqual(cibles.slice(1).map((cible) => cible.modele.nom), ['.Coque', '.Bague']);
  assert.deepEqual(cibles.map((cible) => cible.sources.aRemplir), [undefined, null, { id: 'v' }]);
});

test('un composant interne dont le bloc est apparu depuis l’analyse n’est pas posé, l’hôte l’est', async () => {
  const b = banc({ pieces: [piece('.Coque', { conteneurDuComposant: true })] });
  const rendu = await ecrireLesRegles([correction('creer')], () => {}, modeles, b.port);
  assert.deepEqual(rendu, { ecrites: ['c1'], sautees: [], blocs: [bloc('cree', 0)] });
  assert.deepEqual(b.appels, ['creer']);
});

test('sans composant interne à poser, la création garde son écriture d’une cible', async () => {
  const b = banc({ pieces: [] });
  await ecrireLesRegles([correction('creer')], () => {}, modeles, b.port);
  assert.deepEqual(b.appels, ['creer']);
});

test('un composant interne que l’analyse ne rend plus saute la correction en erreur, sans rien écrire', async () => {
  const b = banc({ pieces: [piece('.Coque')], levePieces: true });
  const rendu = await ecrireLesRegles([correction('creer')], () => {}, modeles, b.port);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'c1', motif: 'erreur' }] });
  assert.deepEqual(b.appels, []);
});

test('10.4d : un geste qui lève au milieu de l’hôte et de ses composants internes saute la correction et dit que le document a pu changer', async () => {
  const b = banc({ pieces: [piece('.Coque'), piece('.Bague')] });
  b.port.creerEnUnGeste = async () => { throw new Error('Figma refuse. Le conteneur à moitié créé n’a pas pu être supprimé : supprimez-le, puis recommencez.'); };
  const rendu = await ecrireLesRegles([correction('creer')], () => {}, modeles, b.port);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'c1', motif: 'conteneur-reste' }], peutAvoirEcrit: true });
});

test('10.4d : une création d’une seule cible qui lève dit aussi que le document a pu changer', async () => {
  const rendu = await ecrireLesRegles([correction('creer')], () => {}, modeles, banc({ leve: true }).port);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'c1', motif: 'conteneur-reste' }], peutAvoirEcrit: true });
});

test('10.4d : un ajout qui lève dit que le document a pu changer', async () => {
  const rendu = await ecrireLesRegles([correction('ajouter', 'a')], () => {}, new Map([['a', modeleDe('prop', 'size.sm')]]), banc({ leveAjout: true }).port);
  assert.equal(rendu.peutAvoirEcrit, true);
});

test('10.4d : une erreur avant toute écriture (sources refusées, composants internes illisibles) ne dit pas que le document a pu changer', async () => {
  for (const sur of [{ refus: true }, { pieces: [piece('.Coque')], levePieces: true }]) {
    const rendu = await ecrireLesRegles([correction('creer')], () => {}, modeles, banc(sur).port);
    assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'c1', motif: 'erreur' }] });
  }
});

test('la création des composants internes ne touche pas l’instance de l’hôte', async () => {
  const b = banc({ releve: { conteneurDuComposant: true }, pieces: [piece('.Coque')] });
  const rendu = await ecrireLesRegles([correction('creer-internes')], () => {}, modeles, b.port);
  assert.deepEqual(rendu, { ecrites: ['c1'], sautees: [], blocs: [blocDePiece('.Coque')] });
  assert.deepEqual(b.appels, ['geste']);
  assert.deepEqual(b.geste[0].map(({ composant }) => composant.id), ['p:.Coque']);
});

test('la création des composants internes utilise leurs modèles sans modèle retenu pour l’hôte documenté', async () => {
  const b = banc({ releve: { conteneurDuComposant: true }, pieces: [piece('.Coque')] });
  const rendu = await ecrireLesRegles([correction('creer-internes')], () => {}, new Map(), b.port);
  assert.deepEqual(rendu, { ecrites: ['c1'], sautees: [], blocs: [blocDePiece('.Coque')] });
  assert.equal(b.geste[0][0].modele.nom, '.Coque');
});

for (const restes of [0, 1, 2]) {
  test(`une création interrompue laisse ${restes} instance et périme seulement si nécessaire`, async () => {
    const b = banc();
    b.port.creer = async () => { throw new (ecritureDuSocle as any).CreationInterrompue('Figma refuse', restes, 0); };
    assert.deepEqual(await ecrireLesRegles([correction('creer')], () => {}, modeles, b.port), {
      ecrites: [], sautees: [{ id: 'c1', motif: restes === 0 ? 'erreur' : 'conteneur-reste', ...(restes > 0 ? { instancesRestantes: restes } : {}) }],
      ...(restes > 0 ? { peutAvoirEcrit: true } : {}),
    });
  });
}

