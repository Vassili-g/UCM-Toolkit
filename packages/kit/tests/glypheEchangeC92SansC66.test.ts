/**
 * Un composant hôte « Bandeau » pose une instance d'Icon dans chaque variant et échange son glyphe selon un axe : le tracé garde
 * `Icon/Color/icon`. La liaison est relevée deux fois, dans `peinturesDInstance` et dans `layer.liaisons` (`homologue-introuvable`) ;
 * C92 doit la juger, et C66 se retire sous lui quand chaque layer porte une correction (lot F du vocabulaire uniforme).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  constatsDesCouleursDInstance, controlerLaTypographie, sansLesConstatsDesIconesCorrigees,
  type CatalogueDeReference, type Constat, type LayerLu, type LiaisonLue, type PeintureDInstance, type PeintureLue, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index.js';

const gris: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
const lien = (nom: string, porteur: string, plus: Partial<LiaisonLue> = {}): LiaisonLue =>
  ({ champ: 'fills', indice: 0, porteur, variable: { id: nom, cle: nom, nom, collection: 'components', distante: false }, ...plus });

const TYPES = ['Info', 'Succes'];
const VARIANTES = ['Plein', 'Contour'];
const foreground = (type: string, variante: string): string => `Bandeau/Color/${type}/${variante}/foreground`;
const bordure = (type: string, variante: string): string => `Bandeau/Color/${type}/${variante}/border`;

function texte(i: number, token: string): LayerLu {
  return {
    id: `texte-${i}`, nom: 'Label', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [],
    texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [gris], liaisons: [lien(token, `texte-${i}`)] }] },
  };
}

/** L'instance d'Icon du variant `i` : glyphe échangé, tracé lié au token d'Icon, liaison relevée aussi sur le layer. */
function icone(i: number, provenance: LiaisonLue['provenance']): LayerLu {
  const calque = { id: `I${i};trace`, nom: 'Trace', type: 'VECTOR' };
  const posee = lien('Icon/Color/icon', `icone-${i}`);
  const emplacement: PeintureDInstance = { calque, champ: 'fills', indice: 0, posee: { peinture: gris, liaison: posee }, attendue: null };
  return {
    id: `icone-${i}`, nom: 'Icon', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], valeursEnDur: [],
    liaisons: [{ ...posee, surcharge: { id: calque.id, nom: calque.nom }, provenance } as LiaisonLue],
    sorte: 'dependance', instanceDe: { cle: 'icon', nom: 'Icon', distante: false, pilotee: null }, peinturesDInstance: [emplacement],
  };
}

interface Options {
  readonly provenance?: LiaisonLue['provenance'];
  readonly posee?: string;
  /** Le token que le texte du variant emploie ; par défaut son foreground. */
  readonly texteDe?: (type: string, variante: string) => string;
}

function releve({ provenance = 'homologue-introuvable', posee, texteDe = foreground }: Options = {}): ReleveDeComposant {
  const variants: VariantLu[] = [];
  for (const type of TYPES) {
    for (const variante of VARIANTES) {
      const i = variants.length;
      const layer = icone(i, provenance);
      if (posee) {
        const lienPose = lien(posee, `icone-${i}`);
        layer.peinturesDInstance![0] = { ...layer.peinturesDInstance![0], posee: { peinture: gris, liaison: lienPose } };
        layer.liaisons = [{ ...lienPose, surcharge: { id: `I${i};trace`, nom: 'Trace' }, provenance } as LiaisonLue];
      }
      const valeurs = { Type: type, Variant: variante };
      variants.push({ id: `v${i}`, nom: `Type=${type}, Variant=${variante}`, valeurs, modesEffectifs: {}, layers: [layer, texte(i, texteDe(type, variante))] });
    }
  }
  return {
    version: 1, jeu: { cle: 'bandeau', id: 'bandeau', nom: 'Bandeau' },
    proprietes: [{ nom: 'Type', type: 'VARIANT', valeurs: TYPES, defaut: 'Info' }, { nom: 'Variant', type: 'VARIANT', valeurs: VARIANTES, defaut: 'Plein' }],
    variants,
    lecture: { layersLus: variants.length * 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

function catalogue(): CatalogueDeReference {
  const noms = ['Icon/Color/icon'];
  for (const type of TYPES) for (const variante of VARIANTES) noms.push(foreground(type, variante), bordure(type, variante));
  return {
    version: 1, library: null,
    collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' }],
    variables: noms.map((nom) => ({ cle: nom, nom, collection: 'components', type: 'COLOR' as const, etat: 'presente' as const })),
  };
}

/** Les constats que le pipeline d'Architect assemble pour ces deux contrôles. */
function assemble(r: ReleveDeComposant): Constat[] {
  const c = catalogue();
  return sansLesConstatsDesIconesCorrigees([...constatsDesCouleursDInstance(r, 'components', undefined, c), ...controlerLaTypographie(r, c)]);
}

test('F1 : un glyphe échangé reçoit un C92 par variant, corrigé vers le foreground de l’hôte de ce variant', () => {
  const c92 = constatsDesCouleursDInstance(releve(), 'components', undefined, catalogue()).filter((constat) => constat.code === 'C92');
  assert.equal(c92.length, 4);
  assert.deepEqual(c92.map((constat) => constat.correction?.apres.nom).sort(), TYPES.flatMap((t) => VARIANTES.map((v) => foreground(t, v))).sort());
});

test('F2 : sous ces C92 corrigés, C66 couleur-hors-premier-plan se retire du résultat assemblé', () => {
  const constats = assemble(releve());
  assert.deepEqual(constats.filter((constat) => constat.code === 'C66' && constat.faits.motif === 'couleur-hors-premier-plan'), []);
  assert.equal(constats.filter((constat) => constat.code === 'C92' && constat.correction).length, 4);
});

test('F3 : une surcharge prouvée par l’hôte vers un token d’un autre composant reste jugée par les contrôles de liaison, sans C92 ni C88', () => {
  const constats = assemble(releve({ provenance: 'instance', posee: 'Autre/Color/fond' }));
  assert.deepEqual(constats.filter((constat) => constat.code === 'C88' || constat.code === 'C92'), [], 'C80, C19 et C20 jugent cette liaison : aucun second constat');
});

test('F4 : un variant dont le texte emploie un autre token que le foreground reçoit une question C92, et C66 reste pour ce layer', () => {
  const constats = assemble(releve({ texteDe: (type, variante) => (type === 'Succes' && variante === 'Contour' ? bordure(type, variante) : foreground(type, variante)) }));
  const c92 = constats.filter((constat) => constat.code === 'C92');
  assert.equal(c92.filter((constat) => constat.question).length, 1);
  assert.equal(c92.filter((constat) => constat.correction).length, 3);
  const c66 = constats.filter((constat) => constat.code === 'C66' && constat.faits.motif === 'couleur-hors-premier-plan');
  assert.equal(c66.length, 1);
  assert.ok(c66[0].layers.includes('icone-3'));
});
