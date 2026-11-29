/** Témoins manuscrits des mutations. Les dessins ne reçoivent jamais de contrat. */
// @ts-expect-error Les fabriques du kit sont un module JavaScript sans déclaration.
import { contrat15, contratDeBase15, boite, entree, variante, renvoi, slotPiece, perte, perteRegroupee } from '../../../kit/tests/banc/contrats-15.mjs';
import { generer, tirerSpec } from '../../../plugin-socle/tests/generateur/generateur';
import { instancier, poserUnCalque, poserUnePropriete } from '../../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { ref } from '../../../plugin-socle/tests/generateur/modele';

export function dessinDeBase(collision = false) {
  const doc = generer(1105, { ...tirerSpec(1105, 1), nom: 'Hublot', axes: [], anatomie: ['piece-interne'], construction: ['direct'], variantes: 1 });
  const poser = (id: string, type: string, name: string, parent: string, props = {}) => poserUnCalque(doc, parent, { id, type, name, props });
  poser('1:0', 'COMPONENT_SET', 'Hublot', 'bibliotheque', { componentPropertyDefinitions: collision ? { 'Visible#1:0': { type: 'BOOLEAN', defaultValue: true } } : {} });
  poser('1:1', 'COMPONENT', 'Unique', '1:0', { exposedInstances: [ref('1:2')] });
  poser('2:0', 'COMPONENT_SET', '.Volet', 'bibliotheque', { componentPropertyDefinitions: { 'Visible#2:0': { type: 'BOOLEAN', defaultValue: false } } });
  poser('2:1', 'COMPONENT', 'Unique', '2:0');
  poser('2:2', 'TEXT', 'texte', '2:1', { componentPropertyReferences: { visible: 'Visible#2:0' }, characters: 'Texte' });
  instancier(doc, { id: '1:2', parent: '1:1', maitre: '2:1', name: 'volet', props: { isExposedInstance: true } });
  poserUnePropriete(doc, '1:2', 'Visible#2:0', true);
  poser('9:99', 'INSTANCE', 'volet étranger', 'bibliotheque');
  doc.selection = ['1:0'];
  return doc;
}

export function contratDuLaboratoire(dessin: DessinLaboratoire): any {
  const deux = dessin === 'deux-expositions';
  const expose = deux || dessin === 'echange-expose';
  const contour = dessin === 'perte-regroupee';
  const echange = dessin === 'echange-expose';
  const nombre = contour ? 4 : dessin === 'slot-piece' ? 1 : 2;
  const refs = (bis: boolean) => [
    renvoi(['piece'], bis ? 'pose-bis' : 'pose', 'cellule-0', 'p', {
      ...(deux ? { values: { voir: bis ? false : true } } : {}),
      ...(echange ? { values: { voir: true, motif: bis ? 'SigneA' : '.Puce' }, ...(!bis ? { pieces: [renvoi(['glyphe'], 'Ipose;glyphe-0', 'puce', 'q')] } : { view: 'ps' }) } : {}),
    }),
    ...(!bis && deux ? [renvoi(['piece-2'], 'pose-seconde', 'cellule-0', 'p', { values: { voir: false } })] : []),
  ];
  const props = deux ? { voir: { type: 'boolean', default: true }, state: { type: 'enum', values: ['default', 'hover'] } } : echange ? { voir: { type: 'boolean', default: true }, motif: { type: 'instance-swap' }, state: { type: 'enum', values: ['default', 'hover'] } } : {};
  const contrat = contrat15({
    name: 'Lanternon', meta: { figma: { fileName: 'Fichier inventé', nodeId: 'jeu' } },
    props: expose ? {
      ...Object.fromEntries(Object.entries(props).filter(([cle]) => cle !== 'state').map(([cle, p]) => [cle, { ...p as object, source: { slotPath: ['piece'], prop: cle } }])),
      ...(deux ? { piece2Voir: { type: 'boolean', default: true, source: { slotPath: ['piece-2'], prop: 'voir' } } } : {}),
    } : {},
    viewStructures: {
      h: boite([slotPiece('piece', '.Cellule', 'Cellule')]),
      ...(deux ? { h2: boite([slotPiece('piece', '.Cellule', 'Cellule'), slotPiece('piece-2', '.Cellule', 'Cellule')]) } : {}),
      p: boite(contour ? [{ slot: 'cadre', figmaLayer: 'Cadre' }] : echange ? [slotPiece('glyphe', 'Glyphe', 'Puce')] : []),
      ...(contour ? { vide: boite() } : {}), ...(echange ? { q: boite(), ps: boite([{ slot: 'glyphe', figmaLayer: 'Glyphe', composes: 'SigneA' }]) } : {}),
    },
    variantViews: { h: { structure: 'h' }, p: { structure: 'p' }, ...(deux ? { h2: { structure: 'h2' } } : {}), ...(contour ? { vide: { structure: 'vide' } } : {}), ...(echange ? { q: { structure: 'q' }, ps: { structure: 'ps' } } : {}) },
    variants: [variante('v', undefined, deux ? 'h2' : 'h', { pieces: refs(false) }), variante('v-bis', undefined, 'h', { pieces: refs(true) })],
    pieces: {
      Cellule: entree('.Cellule', dessin === 'slot-piece' ? 'cellule-0' : 'cellule', { view: echange ? 'ps' : 'p' }, Array.from({ length: nombre }, (_, i) => variante(`cellule-${i}`, undefined, contour && i === 3 ? 'vide' : echange ? 'ps' : 'p')), {
        props,
        ...(!contour && nombre === 2 ? { stateModel: { axis: 'state', states: { default: {}, hover: { selector: ':hover' } }, precedence: ['hover', 'default'] }, figmaVariantLabels: { axes: { state: 'État' }, values: { state: { default: 'Default', hover: 'Hover' } } } } : {}),
      }),
      ...(echange ? { Puce: entree('.Puce', 'puce', { view: 'q' }, [variante('puce', undefined, 'q')]) } : {}),
    },
    ...(contour ? { pertes: [perteRegroupee('pieces.Cellule.variants', ['cadre'], 'strokeWeight', 'La largeur manque.', 3)] } : {}),
    ...(dessin === 'mode-efficace' ? { pertes: [perte('variants[1].pieces[0]', 'explicitVariableModes force un mode sur l’occurrence.')] } : {}),
    ...(dessin === 'slot-piece' ? { pertes: [perte('variants[0].pieces[0]', 'SLOT Ajout rempli par l’hôte.')] } : {}),
    ...(echange ? { pertes: [perte('props.motif', 'INSTANCE_SWAP, échange préféré vers .Puce.')] } : {}),
  });
  return contrat;
}

export const dessinsDesMutations: Record<string, DessinLaboratoire> = {
  'mode-force-perte-retiree': 'mode-efficace', 'mode-inerte-perte-ajoutee': 'mode-inerte',
  'slot-rempli-perte-retiree': 'slot-piece', 'cles-prefixees-retirees': 'deux-expositions',
  'echange-perte-retiree': 'echange-expose', 'perte-regroupee-retiree': 'perte-regroupee',
  'temoin-e03-collision-par-perte': 'deux-expositions',
};

export function temoinDeMutation(id: string) {
  const dessin = dessinsDesMutations[id];
  return dessin ? { doc: dessinerLaboratoire(dessin), contrat: contratDuLaboratoire(dessin) } : { doc: dessinDeBase(), contrat: contratDeBase15() };
}

export function temoinDeSourceSuccessive() {
  const doc = dessinerLaboratoire('source-deux-niveaux');
  const source = { type: 'enum', values: ['court', 'long'] };
  const contenu = (nodeId: string) => ({ pieces: [renvoi(['perle'], nodeId, 'perle-0', 'q')] });
  const contrat = contrat15({
    props: { format: { ...source, source: { slotPath: ['pastille'], prop: 'format' } } },
    viewStructures: { h: boite([slotPiece('pastille', '.Cellule', 'Pastille')]), p: boite([slotPiece('perle', '.Perle', 'Perle')]), q: boite() },
    variantViews: { h: { structure: 'h' }, p: { structure: 'p' }, q: { structure: 'q' } },
    variants: [variante('v', undefined, 'h', { pieces: [renvoi(['pastille'], 'pose', 'pastille-0', 'p', contenu('Ipose;bas'))] }), variante('v-bis', undefined, 'h', { pieces: [renvoi(['pastille'], 'pose-bis', 'pastille-0', 'p', contenu('Ipose-bis;bas'))] })],
    pieces: {
      Pastille: entree('.Pastille', 'pastille-0', { view: 'p' }, [variante('pastille-0', undefined, 'p', contenu('bas'))], { props: { format: { ...source, source: { slotPath: ['perle'], prop: 'format' } } } }),
      Perle: entree('.Perle', 'perle', { view: 'q' }, [variante('perle-0', { format: 'court' }, 'q'), variante('perle-1', { format: 'long' }, 'q')], { props: { format: source } }),
    },
  });
  return { doc, contrat };
}
