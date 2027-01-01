/** Les échantillons de pièce ne portent que les écarts de contenu. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLesEchantillonsDesPieces } from '../src/composant/contract/echantillonsDesPieces';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie, poserUnCalque, poserUnePropriete, surcharger, instancier, echanger } from './generateur/capacites';
import { renduLu } from './generateur/lecture';
import { champsInvalidesDuContrat } from '@ucm-kit/core/lecteurs/navigateur';

test('deux poses conservent leurs textes différents et le texte vide', async () => {
  const doc = dessinerLaboratoire('textes-meme-valeur');
  surcharger(doc, 'pose', idDeCopie('pose', 'titre'), 'characters', 'Premier');
  surcharger(doc, 'pose-bis', idDeCopie('pose-bis', 'titre'), 'characters', '');
  await analyserLeDessin(doc, async ({ interne }) => {
    const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
    for (const r of renvois) delete r.echantillon;
    await poserLesEchantillonsDesPieces([interne, ...interne.pourLaPublication.pieces.values()]);
    assert.deepEqual(renvois.map((r) => r.echantillon?.text), [
      [{ slotPath: ['label-2'], figmaLayer: 'Titre', value: 'Premier' }],
      [{ slotPath: ['label-2'], figmaLayer: 'Titre', value: '' }],
    ]);
  });
});

test('une variante dont l’analyse manque ne produit aucun échantillon', async () => {
  const doc = dessinerLaboratoire('textes-meme-valeur');
  surcharger(doc, 'pose', idDeCopie('pose', 'titre'), 'characters', 'Autre');
  await analyserLeDessin(doc, async ({ interne }) => {
    const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
    for (const r of renvois) delete r.echantillon;
    await poserLesEchantillonsDesPieces([interne]);
    assert.ok(renvois.every((r) => r.echantillon === undefined));
  });
});

for (const dessin of ['textes-meme-valeur', 'slot-piece'] as const) {
  test(`aucun écart pour ${dessin}`, async () => {
    await analyserLeDessin(dessinerLaboratoire(dessin), async ({ interne }) => {
      const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
      assert.ok(renvois.length > 0);
      for (const r of renvois) delete r.echantillon;
      await poserLesEchantillonsDesPieces([interne, ...interne.pourLaPublication.pieces.values()]);
      assert.ok(renvois.every((r) => r.echantillon === undefined));
    });
  });
}

test('un texte exposé sur trois niveaux se lit sur son instance terminale', async () => {
  const doc = dessinerLaboratoire('trois-niveaux');
  const label = 'Label#900:1';
  const modele = structuredClone(doc.noeuds.find((n) => n.type === 'TEXT')!.props);
  calqueDe(doc, 'perle-0').props.componentPropertyDefinitions[label] = { type: 'TEXT', defaultValue: 'Défaut' };
  const parents = [calqueDe(doc, 'perle-0'), ...doc.noeuds.filter((n) => n.main === 'perle-0')];
  for (const parent of parents) {
    if (parent.type === 'INSTANCE') parent.props.componentProperties[label] = { type: 'TEXT', value: 'Défaut' };
    poserUnCalque(doc, parent.id, { id: parent.type === 'INSTANCE' ? idDeCopie(parent.id, 'texte-perle') : 'texte-perle',
      type: 'TEXT', name: 'Texte', props: { ...structuredClone(modele), characters: 'Défaut', componentPropertyReferences: { characters: label } } });
  }
  for (const id of ['pose', 'pose-bis']) calqueDe(doc, id).props.isExposedInstance = false;
  poserUnePropriete(doc, idDeCopie('pose', idDeCopie('milieu', 'bas')), label, 'Autre');
  await analyserLeDessin(doc, async ({ interne }) => {
    const renvoi = [...interne.pourLaPublication.renvoisDesPieces.values()].flat()[0];
    assert.equal(interne.props.label, undefined);
    const piece = [...interne.pourLaPublication.pieces.values()].find((p) => p.pourLaPublication.componentSet.name === '.Cellule')!;
    assert.ok(piece.pourLaPublication.proprietesExposees.some((p) => p.cle === 'label' && p.instanceDeValeurId));
    delete renvoi.echantillon;
    await poserLesEchantillonsDesPieces([interne, ...interne.pourLaPublication.pieces.values()]);
    const relu = [...interne.pourLaPublication.renvoisDesPieces.values()].flat()[0];
    assert.deepEqual(relu.echantillon?.args, { label: 'Autre' });
  });
});

test('un texte lié à une propriété que le contrat ne publie pas reste dans `text` (détail décrit à plat)', async () => {
  const exporter = async (avecPropriete: boolean) => {
    const doc = dessinerLaboratoire('detail');
    const propriete = 'Label#900:1';
    const modele = structuredClone(doc.noeuds.find((n) => n.type === 'TEXT')!.props);
    if (avecPropriete) calqueDe(doc, 'cellule').props.componentPropertyDefinitions[propriete] = { type: 'TEXT', defaultValue: 'Défaut' };
    const parents = [calqueDe(doc, 'cellule-0'), calqueDe(doc, 'cellule-1'), ...doc.noeuds.filter((n) => n.main === 'cellule-0' || n.main === 'cellule-1')];
    for (const parent of parents) {
      if (parent.type === 'INSTANCE' && avecPropriete) parent.props.componentProperties[propriete] = { type: 'TEXT', value: 'Défaut' };
      const origine = parent.type === 'INSTANCE'
        ? (parent.main === 'cellule-1' ? 'texte-detail-1' : 'texte-detail-0')
        : (parent.id === 'cellule-1' ? 'texte-detail-1' : 'texte-detail-0');
      poserUnCalque(doc, parent.id, {
        id: parent.type === 'INSTANCE' ? idDeCopie(parent.id, origine) : origine,
        type: 'TEXT', name: 'Texte', props: { ...structuredClone(modele), characters: 'Défaut', componentPropertyReferences: avecPropriete ? { characters: propriete } : {} },
      });
    }
    if (avecPropriete) poserUnePropriete(doc, 'pose', propriete, 'Bonjour');
    else calqueDe(doc, idDeCopie('pose', 'texte-detail-0')).props.characters = 'Bonjour';
    const { contrat } = await analyserLeDessin(doc);
    return Object.values((contrat as any).samples ?? {}).flatMap((s: any) => (s.text ?? []).map((texte: any) => texte.value)).sort();
  };
  assert.deepEqual(await exporter(false), ['Bonjour', 'Défaut']);
  assert.deepEqual(await exporter(true), ['Bonjour', 'Défaut']);
});

/** Un texte lié à une propriété TEXT que la pièce ne publie pas reste dans `text` quand l'occurrence le change. */
async function exporterLeDetailAPlat(mutation: boolean) {
  const doc = dessinerLaboratoire('textes-meme-valeur');
  const propriete = 'Label#900:1';
  poserUnCalque(doc, 'bibliotheque', {
    id: 'detail', type: 'COMPONENT', name: 'Detail',
    props: { ...structuredClone(calqueDe(doc, 'cellule-0').props), variantProperties: undefined,
      componentPropertyDefinitions: { [propriete]: { type: 'TEXT', defaultValue: 'Défaut' } } },
  });
  const props = structuredClone(calqueDe(doc, 'titre').props);
  props.characters = 'Défaut';
  props.componentPropertyReferences = { characters: propriete };
  for (const segment of props.segments ?? []) segment.end = 6;
  poserUnCalque(doc, 'detail', { id: 'detail-texte', type: 'TEXT', name: 'Texte détail', props });
  for (const rang of [0, 1]) instancier(doc, { id: `detail-pose-${rang}`, parent: `cellule-${rang}`, maitre: 'detail' });
  for (const instance of ['pose', 'pose-bis']) echanger(doc, instance, 'cellule-0');
  const instanceDuDetail = idDeCopie('pose', 'detail-pose-0');
  if (mutation) poserUnePropriete(doc, instanceDuDetail, propriete, 'Confirmer');
  const texteDuDessin = calqueDe(doc, idDeCopie(instanceDuDetail, 'detail-texte')).props.characters;
  const { contrat } = await analyserLeDessin(doc);
  assert.deepEqual(champsInvalidesDuContrat(contrat), []);
  const texteDuContrat = renduLu(contrat, 'v').calques['.Cellule#0 › Detail#0 › Texte détail#0'].texte;
  const textesDesPieces = Object.values((contrat as any).samples ?? {})
    .flatMap((s: any) => s.pieces ?? [])
    .flatMap((p: any) => (p.text ?? []).map((t: any) => t.value));
  return { texteDuDessin, texteDuContrat, textesDesPieces };
}

test('texte d’un détail à plat : témoin sans mutation : le texte du détail vaut Défaut des deux côtés', async () => {
  const { texteDuDessin, texteDuContrat } = await exporterLeDetailAPlat(false);
  assert.equal(texteDuDessin, 'Défaut');
  assert.equal(texteDuContrat, 'Défaut');
});

test('le texte changé par l’occurrence dans un détail à plat est publié dans samples[].pieces[].text', async () => {
  const { texteDuDessin, texteDuContrat, textesDesPieces } = await exporterLeDetailAPlat(true);
  assert.equal(texteDuDessin, 'Confirmer');
  assert.ok(textesDesPieces.includes('Confirmer'), `textes des pièces publiés : ${JSON.stringify(textesDesPieces)}`);
  assert.equal(texteDuContrat, 'Confirmer');
});

/** Le laboratoire `deux-expositions` où la pièce expose une propriété TEXT, liée au texte de la pièce, dans `v` seulement. */
function dessinerUneExpositionDansV() {
  const label = 'Label#9:9';
  const doc = dessinerLaboratoire('deux-expositions');
  calqueDe(doc, 'cellule').props.componentPropertyDefinitions[label] = { type: 'TEXT', defaultValue: 'Texte' };
  calqueDe(doc, 'texte-0').props.componentPropertyReferences.characters = label;
  for (const instance of ['pose', 'pose-bis', 'pose-seconde']) {
    calqueDe(doc, instance).props.isExposedInstance = instance !== 'pose-bis';
    calqueDe(doc, instance).props.componentProperties[label] = { type: 'TEXT', value: 'Texte' };
    calqueDe(doc, idDeCopie(instance, 'texte-0')).props.componentPropertyReferences = { characters: label };
  }
  poserUnePropriete(doc, 'pose', label, 'Posé par v');
  poserUnePropriete(doc, 'pose-bis', label, 'Posé par v-bis');
  return doc;
}

test('le texte saisi dans l’occurrence d’un variant qui n’expose pas la pièce reste publié', async () => {
  const { interne, contrat } = await analyserLeDessin(dessinerUneExpositionDansV());
  assert.deepEqual(interne.props.label.source, { slotPath: ['cellule'], prop: 'label' });
  const echantillonDe = (variantId: string) => {
    const variant = interne.pourLaPublication.matrix.variants.find(({ component }) => component.id === variantId)!.component;
    return interne.pourLaPublication.renvoisDesPieces.get(variant)![0].echantillon;
  };
  assert.equal(echantillonDe('v'), undefined);
  assert.deepEqual(echantillonDe('v-bis'), { slotPath: ['cellule'], args: { label: 'Posé par v-bis' } });
  assert.ok(JSON.stringify(contrat).includes('Posé par v-bis'));
});
