/** Les 45 cas, 30 assemblages et 22 attentes. Les preuves lisent les dessins et le modèle de vérité, jamais les contrats du kit. */
import assert from 'node:assert/strict';
import { calqueDe, idDeCopie } from './capacites';
import { dessinerLaboratoire, jetonLaboratoire, type DessinLaboratoire } from './dessinsLaboratoires';
import { doubleDuDocument } from './double';
import { renduAttendu, type Occurrence } from './verite';
import { RACINE } from './rendu';
import type { DocumentGenere } from './types';

type Groupe = 'cas' | 'assemblage' | 'attente';
type Double = ReturnType<typeof doubleDuDocument>;
type Dessin = DessinLaboratoire | 'boucle-impossible';
export interface AttenteDeLaboratoire {
  type: 'attendu15' | 'refus';
  pertes: { objet: string; lieu: string }[];
  point?: number;
  limite?: '1.6';
}
export interface CasDeLaboratoire {
  groupe: Groupe;
  id: string;
  dessin: Dessin;
  preuve: string;
  attendu: 'accepte' | 'refus';
  point?: number;
  attente: AttenteDeLaboratoire;
  verifier: (doc: DocumentGenere, double: Double) => Promise<void>;
}

const PERTES: Partial<Record<DessinLaboratoire, AttenteDeLaboratoire['pertes']>> = {
  detail: [{ objet: 'detail-aplati', lieu: 'slot Cellule' }],
  'exposition-partielle': [{ objet: 'L6', lieu: 'props.format' }],
  'exposition-interieure': [{ objet: 'L6', lieu: 'pieces.Cellule.props.voir' }],
  'piece-absente': [{ objet: 'L6', lieu: 'pieces.Cellule.props.voir' }],
  'slot-piece': [{ objet: 'SLOT Ajout', lieu: 'variants[0].pieces[0]' }],
  'echange-expose': [{ objet: 'INSTANCE_SWAP .Puce', lieu: 'props.motif' }],
  'echange-illisible': [{ objet: 'INSTANCE_SWAP illisible', lieu: 'variants[0].pieces[0]' }],
  'selection-absente': [{ objet: 'selection-non-unique', lieu: 'variants[].pieces[0]' }],
  'matrice-clairsemee': [{ objet: 'selection-non-unique', lieu: 'variants[].pieces[0]' }],
  'selection-double': [{ objet: 'selection-non-unique', lieu: 'variants[].pieces[0]' }],
  'selection-double-identique': [{ objet: 'selection-non-unique', lieu: 'variants[].pieces[0]' }],
  appariement: [{ objet: 'appariement-ambigu', lieu: 'variants[0].pieces[0]' }],
  'mode-efficace': [{ objet: 'explicitVariableModes', lieu: 'variants[1].pieces[0]' }],
  'perte-regroupee': [{ objet: 'strokeWeight', lieu: 'pieces.Cellule.variants, slotPath=[cadre], N=3' }],
};

/** Chaque branche porte une preuve du dessin, plus la conséquence de la convention quand le modèle peut la rendre. */
async function verifierDessin(dessin: DessinLaboratoire, doc: DocumentGenere, double: Double): Promise<void> {
  const n = (id: string) => calqueDe(doc, id);
  const rendu = (demande: Partial<Occurrence> = {}, variant = 'v') => renduAttendu(doc, { variant, occurrence: { adresse: ['.Cellule#0'], ...demande } });
  const hover = () => rendu({ etat: 'Hover' });
  const couleur = (nom: string) => [jetonLaboratoire(nom)];
  const source = (id: string): any[] => {
    const noeud = double.calque(id);
    if (noeud.type === 'INSTANCE') return noeud.exposedInstances ?? [];
    return noeud.findAll((enfant: any) => enfant.type === 'INSTANCE' && enfant.isExposedInstance === true);
  };
  switch (dessin) {
    case 'deux-tailles':
      assert.deepEqual(n('v').children.map((id) => n(id).name), ['.Cellule', '.Voile']);
      for (const id of ['cellule', 'voile']) assert.deepEqual(n(id).children.map((c) => n(c).props.variantProperties.Size), ['Small', 'Large']);
      assert.equal(doc.spec.wrapperTaille, undefined);
      assert.equal(n('pose').props.isExposedInstance, false);
      break;
    case 'non-expose':
      assert.equal(n('pose').main, 'cellule-0');
      assert.equal(n('pose').props.isExposedInstance, false);
      assert.deepEqual(n('cellule').children, ['cellule-0', 'cellule-1']);
      assert.deepEqual(rendu().calques['Motif#0'].couleurs, couleur('depart'));
      assert.deepEqual(rendu({ coordonnees: { Size: 'Large' } }).calques['Motif#0'].couleurs, couleur('arrivee'));
      break;
    case 'axes-propres':
      assert.deepEqual(n('jeu').props.componentPropertyDefinitions.Size.variantOptions, ['Small', 'Large']);
      assert.deepEqual(n('cellule').props.componentPropertyDefinitions.Size.variantOptions, ['Small', 'Large']);
      assert.equal(n('v-bis').props.variantProperties.Size, 'Large');
      assert.equal(n('pose-bis').main, 'cellule-1');
      assert.equal(n('pose-bis').props.isExposedInstance, false);
      break;
    case 'prefixe':
      assert.equal((await double.calque('pose').getMainComponentAsync()).parent.name, '_Cellule');
      assert.deepEqual(n('cellule').props.componentPropertyDefinitions.Format.variantOptions, ['Zibule', 'Frimousse']);
      assert.deepEqual(rendu({ adresse: ['_Cellule#0'], coordonnees: { Format: 'Frimousse' } }).calques['Motif#0'].couleurs, couleur('arrivee'));
      break;
    case 'detail': {
      assert.equal(n('pose').name, 'Cellule');
      assert.equal(n('cellule').name, 'Cellule');
      assert.equal(n('cellule').children.length, 2);
      assert.equal(doc.noeuds.some((x) => x.name === 'component-name' && x.props.characters === 'Cellule'), false);
      break;
    }
    case 'exposition-partielle':
      assert.deepEqual(source('v').map((x: any) => x.id), ['pose']);
      assert.deepEqual(source('v-bis'), []);
      assert.equal(n('pose').main, n('pose-bis').main);
      assert.deepEqual(n('cellule').props.componentPropertyDefinitions.Format.variantOptions, ['Court', 'Long']);
      break;
    case 'partage':
      assert.equal(n('pose').main, n('autre-pose').main);
      assert.equal(n('autre-pose').parent, 'autre-hote');
      assert.deepEqual(rendu().calques[RACINE].couleurs, couleur('etranger'));
      assert.deepEqual(doc.selection, ['jeu']);
      break;
    case 'effacement':
      assert.equal(n('cellule-0').props.fills.length, 1);
      assert.equal(n('cellule-0').props.strokes.length, 1);
      assert.deepEqual(n('pose').props.fills, []);
      assert.deepEqual(n('pose').props.strokes, []);
      for (const vue of [rendu(), hover()]) {
        assert.equal(vue.calques[RACINE].couleurs, undefined);
        assert.equal(vue.calques[RACINE].contours, undefined);
      }
      break;
    case 'trois-niveaux': {
      const milieu = source('pose')[0];
      const bas = milieu.exposedInstances[0];
      assert.equal(milieu.isExposedInstance, true);
      assert.equal(bas.isExposedInstance, true);
      assert.equal(bas.componentProperties['Voir#1:0'].value, false);
      assert.deepEqual(rendu().calques['.Pastille#0 › .Perle#0 › Pastille#0'], { visible: false });
      break;
    }
    case 'source-deux-niveaux': case 'axe-trois-niveaux': {
      const milieu = source('pose')[0];
      const bas = dessin === 'axe-trois-niveaux' ? milieu.exposedInstances[0] : milieu;
      assert.equal(bas.isExposedInstance, true);
      assert.deepEqual(bas.componentProperties.Format, { type: 'VARIANT', value: 'Court' });
      const adresse = dessin === 'axe-trois-niveaux' ? ['.Cellule#0', '.Pastille#0', '.Perle#0'] : ['.Cellule#0', '.Perle#0'];
      assert.deepEqual(rendu({ adresse, coordonnees: { Format: 'Long' } }).calques[RACINE].couleurs, couleur('arrivee'));
      break;
    }
    case 'intermediaire':
      assert.equal(n('pose').props.isExposedInstance, false);
      assert.equal(source('pose')[0].isExposedInstance, true);
      assert.equal(source('pose')[0].componentProperties['Voir#1:0'].value, false);
      assert.deepEqual(rendu().calques['.Perle#0 › Pastille#0'], { visible: false });
      break;
    case 'imbrique':
      assert.equal(n('interieur-0').main, 'perle-0');
      assert.equal(n(idDeCopie('pose', 'interieur-0')).main, 'perle-1');
      assert.deepEqual(rendu().calques['.Perle#0'].couleurs, couleur('arrivee'));
      break;
    case 'pose-arrivee': case 'axe-impose': case 'axe-egal':
      assert.equal(n('interieur-0').main, 'perle-0');
      assert.equal(n('interieur-1').main, 'perle-1');
      assert.equal(n(idDeCopie('pose', 'interieur-0')).main, dessin === 'axe-impose' ? 'perle-2' : 'perle-0');
      assert.deepEqual(hover().calques['.Perle#0'].couleurs, couleur(dessin === 'axe-impose' ? 'troisieme' : 'arrivee'));
      if (dessin === 'axe-impose') assert.equal(n(idDeCopie('pose', 'interieur-0')).props.variantProperties.Format, 'T2');
      if (dessin === 'axe-egal') assert.equal(n(idDeCopie('pose', 'interieur-0')).props.componentProperties.Format.value, 'T0');
      break;
    case 'piece-absente': case 'exposition-interieure':
      assert.equal(source('cellule-0')[0].name, '.Perle');
      assert.equal(n('cellule-1').children.some((id) => n(id).name === '.Perle'), false);
      assert.equal(n(idDeCopie('pose', 'interieur-0')).props.componentProperties['Voir#1:0'].value, dessin === 'piece-absente' ? false : true);
      assert.equal(hover().calques['.Perle#0'], undefined);
      assert.ok(hover().calques['Cadre#0']);
      break;
    case 'liaison':
      assert.equal(n('pose').props.isExposedInstance, false);
      assert.equal(n('jeu').props.componentPropertyDefinitions['Voir#1:0'].type, 'BOOLEAN');
      assert.equal(n(idDeCopie('pose', 'texte-0')).props.componentPropertyReferences.visible, 'Voir#1:0');
      assert.equal(n('texte-0').props.componentPropertyReferences.visible, undefined);
      break;
    case 'boite':
      assert.deepEqual(rendu().calques[RACINE].boite, { largeur: jetonLaboratoire('largeur'), opacite: jetonLaboratoire('opacite'), bornes: { maxWidth: jetonLaboratoire('borne') }, rotation: 12 });
      assert.equal(n('cellule-0').props.rotation, -4);
      assert.equal(n('cellule-0').props.boundVariables.width.id, 'labo-maitre');
      break;
    case 'valeurs': case 'echange-piece': case 'echange-expose': case 'echange-illisible': {
      const piece = dessin === 'echange-piece' || dessin === 'echange-expose';
      assert.equal(n('pose').props.componentProperties['Voir#1:0'].value, false);
      assert.equal(n('pose').props.componentProperties['Motif#1:1'].value, piece ? 'puce' : 'signe-b');
      assert.equal(n('pose').props.isExposedInstance, dessin === 'echange-expose');
      const glyphe = double.calque(idDeCopie('pose', 'glyphe-0'));
      if (dessin === 'echange-illisible') assert.equal(await glyphe.getMainComponentAsync(), null);
      else {
        assert.deepEqual(rendu().calques['Texte#0'], { visible: false });
        if (piece) {
          assert.equal((await glyphe.getMainComponentAsync()).name, '.Puce');
          assert.deepEqual(rendu().calques['Glyphe#0 › Fond#0'].couleurs, couleur('troisieme'));
          assert.equal(n('cellule').props.componentPropertyDefinitions['Motif#1:1'].preferredValues?.[0]?.key, dessin === 'echange-expose' ? 'cle-puce' : undefined);
        } else assert.equal(rendu().calques['Glyphe#0'].compose, 'Gemme');
      }
      break;
    }
    case 'slot-hote':
      assert.equal(n('contenu').type, 'SLOT');
      assert.equal(n('contenu').props.visible, false);
      assert.equal(n('contenu').props.componentPropertyReferences.visible, 'Voir#1:0');
      assert.equal(n('pose').parent, 'contenu');
      assert.deepEqual(renduAttendu(doc, { variant: 'v' }).calques['Contenu#0'], { visible: false });
      break;
    case 'slot-piece':
      assert.equal(n('ajout').children.length, 0);
      assert.equal(n('remplissage').parent, idDeCopie('pose', 'ajout'));
      assert.equal(n('cellule-0').props.componentPropertyDefinitions['Ajout#2:0'].type, 'SLOT');
      assert.deepEqual(rendu().calques['Ajout#0 › Contenu fourni#0'].couleurs, couleur('impose'));
      break;
    case 'icones': case 'dependance-exposee':
      assert.equal(n('pose-seconde').main, 'cellule-0');
      for (const adresse of ['.Cellule#0', '.Cellule#1']) {
        const vue = rendu({ adresse: [adresse] });
        assert.equal(vue.calques['Glyphe#0'].icone, 'Glyphe');
        assert.deepEqual(vue.calques['Glyphe#0'].couleurs, couleur('impose'));
      }
      assert.ok(doc.noeuds.some((x) => x.name === 'icon' && x.props.characters === 'Glyphe'));
      if (dessin === 'dependance-exposee') {
        assert.equal(source('pose')[0].isExposedInstance, true);
        assert.equal(source('pose')[0].componentProperties.Motif.value, 'Etoile');
        assert.equal(n('dependance-hote').parent, 'v');
        assert.equal(n('glyphe').parent, 'cellule-0');
      }
      break;
    case 'sans-choix':
      assert.deepEqual(n('cellule').props.componentPropertyDefinitions['Property 1'].variantOptions, ['Default']);
      assert.equal(doc.noeuds.some((x) => x.name === 'component-name' && x.props.characters === '.Cellule'), false);
      assert.equal(n('pose').main, 'cellule-0');
      break;
    case 'contours':
      assert.deepEqual(rendu().calques[RACINE].contours, [{ couleur: jetonLaboratoire('contour'), largeur: { top: jetonLaboratoire('fin'), left: jetonLaboratoire('fin') }, alignement: 'inside' }]);
      assert.deepEqual(rendu({ adresse: ['.Cellule#1'] }).calques[RACINE].contours, [{ couleur: jetonLaboratoire('contour'), largeur: { top: jetonLaboratoire('fin'), right: jetonLaboratoire('fin') }, alignement: 'inside' }]);
      break;
    case 'matrice-clairsemee':
      assert.equal(n('cellule').children.length, 3);
      assert.equal(n('pose').main, 'cellule-1');
      assert.equal(rendu({ coordonnees: { Size: 'Large' } }).nonResolu, 'selection-non-unique');
      assert.deepEqual(rendu({ coordonnees: { Size: 'Large' } }).calques, {});
      break;
    case 'selection-absente': case 'selection-double': case 'selection-double-identique': {
      const coordonnees = { Size: dessin === 'selection-absente' ? 'Medium' : 'Large' };
      assert.equal(n('pose').props.isExposedInstance, true);
      assert.equal(rendu({ coordonnees }).nonResolu, 'selection-non-unique');
      assert.deepEqual(rendu({ coordonnees }).calques, {});
      if (dessin === 'selection-absente') assert.ok(n('cellule').props.componentPropertyDefinitions.Size.variantOptions.includes('Medium'));
      else {
        assert.deepEqual(n('cellule-double').props.variantProperties, n('cellule-1').props.variantProperties);
        if (dessin === 'selection-double-identique') assert.deepEqual(n('cellule-double').props.fills, n('cellule-1').props.fills);
        else assert.notDeepEqual(n('cellule-double').props.fills, n('cellule-1').props.fills);
      }
      break;
    }
    case 'collision-piece':
      assert.deepEqual(n('v').children.map((id) => n(id).main), ['item-gauche', 'item-droite']);
      assert.equal(n('item-gauche').name, '.Item'); assert.equal(n('item-droite').name, '.Item');
      assert.notEqual(n('item-gauche').parent, n('item-droite').parent);
      break;
    case 'collision-axe':
      assert.equal(n('jeu').props.componentPropertyDefinitions.Size.type, 'VARIANT');
      assert.equal(source('v')[0].componentProperties.Size.type, 'VARIANT');
      assert.equal(n('v-bis').props.variantProperties.Size, 'Large');
      assert.equal(n('pose-bis').props.variantProperties.Size, 'Small');
      break;
    case 'deux-expositions':
      assert.deepEqual(source('v').map((x: any) => x.id), ['pose', 'pose-seconde']);
      assert.equal(n('pose').main, n('pose-seconde').main);
      assert.equal(n('pose').props.componentProperties['Voir#1:0'].value, true);
      assert.equal(n('pose-seconde').props.componentProperties['Voir#1:0'].value, false);
      break;
    case 'valeur-par-variant':
      assert.equal(n('pose').props.componentProperties['Voir#1:0'].value, true);
      assert.equal(n('pose-bis').props.componentProperties['Voir#1:0'].value, false);
      assert.equal(n('pose').main, n('pose-bis').main);
      assert.equal(rendu().calques['Texte#0'].visible, true);
      assert.deepEqual(rendu({}, 'v-bis').calques['Texte#0'], { visible: false });
      break;
    case 'structure-differente':
      assert.equal(n('pose').props.isExposedInstance, true);
      assert.deepEqual(rendu().calques['Bord#0'].couleurs, couleur('impose'));
      assert.equal(hover().calques['Bord#0'], undefined);
      assert.deepEqual(hover().calques['Halo#0'].couleurs, couleur('arrivee'));
      break;
    case 'structure-imposee':
      assert.equal(n('pose').props.isExposedInstance, true);
      assert.equal(n('ajout-0').props.visible, true);
      assert.equal(n('ajout-1').props.visible, true);
      assert.equal(n(idDeCopie('pose', 'ajout-0')).props.visible, false);
      assert.equal(rendu().calques['Ajout#0'], undefined);
      assert.equal(hover().calques['Ajout#0'], undefined);
      break;
    case 'textes-differents': case 'textes-meme-valeur':
      assert.deepEqual(rendu().calques['Titre#0'].couleurs, couleur('impose'));
      assert.equal(hover().calques['Titre#0'], undefined);
      assert.deepEqual(hover().calques['Sous-titre#0'].couleurs, couleur(dessin === 'textes-meme-valeur' ? 'depart' : 'arrivee'));
      break;
    case 'appariement':
      assert.equal(n('cellule-0').children.filter((id) => n(id).name === 'Titre').length, 2);
      assert.equal(n('cellule-1').children.filter((id) => n(id).name === 'Titre').length, 2);
      assert.equal(hover().nonResolu, 'appariement-ambigu');
      assert.deepEqual(hover().calques, {});
      break;
    case 'etat-impose': case 'etat-commun':
      assert.equal(n('pose').props.isExposedInstance, false);
      assert.deepEqual(hover().calques['Cadre#0'].couleurs, couleur('impose'));
      assert.deepEqual(hover().calques['Halo#0'].couleurs, couleur('arrivee'));
      assert.deepEqual(n('cadre-1').props.fills[0].boundVariables.color.id, dessin === 'etat-commun' ? 'labo-depart' : 'labo-arrivee');
      break;
    case 'bascule': case 'bascule-imposee': case 'bascule-commune':
      assert.equal(n('pose').props.isExposedInstance, true);
      assert.deepEqual(rendu({ coordonnees: { 'État': 'Hover' } }).calques[RACINE].couleurs, couleur(dessin === 'bascule' ? 'arrivee' : 'impose'));
      assert.equal(n('cellule-1').props.fills[0].boundVariables.color.id, dessin === 'bascule-commune' ? 'labo-depart' : 'labo-arrivee');
      break;
    case 'mode-inerte': case 'mode-efficace': {
      assert.equal(n('pose-bis').props.explicitVariableModes.t, 't:Dark');
      assert.equal(n('pose').props.explicitVariableModes.t, undefined);
      assert.equal(n('pose-bis').props.fills[0].boundVariables.color.id, dessin === 'mode-efficace' ? 'theme-fond' : 'labo-depart');
      assert.equal(doc.variables.find((v) => v.id === n('pose-bis').props.fills[0].boundVariables.color.id)!.variableCollectionId, dessin === 'mode-efficace' ? 't' : 'c');
      const liees = new Set<string>();
      const relever = (valeur: any): void => {
        if (!valeur || typeof valeur !== 'object') return;
        if (valeur.type === 'VARIABLE_ALIAS') liees.add(valeur.id);
        for (const enfant of Object.values(valeur)) relever(enfant);
      };
      const visiter = (id: string): void => {
        const calque = n(id);
        relever(calque.props);
        for (const style of doc.styles.filter((s) => s.id === calque.props.textStyleId || s.id === calque.props.effectStyleId)) relever(style.props);
        calque.children.forEach(visiter);
      };
      visiter('pose-bis');
      assert.equal([...liees].some((id) => doc.variables.find((v) => v.id === id)?.variableCollectionId === 't'), dessin === 'mode-efficace');
      break;
    }
    case 'apercu':
      assert.equal(n('pose').main, 'cellule-1'); assert.equal(n('pose-bis').main, 'cellule-0');
      assert.deepEqual(rendu().calques['Halo#0'].couleurs, couleur('impose'));
      assert.deepEqual(rendu({ etat: 'Hover' }, 'v-bis').calques['Halo#0'].couleurs, ['{primitives.grey.300}']);
      break;
    case 'glyphe':
      assert.equal(n('glyphe-0').main, 'signe-0'); assert.equal(n('glyphe-1').main, 'signe-1');
      assert.equal((await double.calque('glyphe-0').getMainComponentAsync()).parent, (await double.calque('glyphe-1').getMainComponentAsync()).parent);
      assert.equal(n('trace-0').type, 'RECTANGLE'); assert.equal(n('trace-1').type, 'ELLIPSE');
      assert.deepEqual(n('glyphe-1').props.variantProperties, { Motif: 'Lune' });
      assert.equal(hover().calques['Glyphe#0'].icone, 'Glyphe');
      assert.deepEqual(hover().calques['Glyphe#0'].couleurs, couleur('impose'));
      assert.equal(n(idDeCopie('pose', 'glyphe-0')).props.fills[0].boundVariables.color.id, 'labo-impose');
      break;
    case 'perte-regroupee':
      assert.equal(n('cellule').children.length, 4);
      for (const rang of [0, 1, 2]) { assert.equal(n(`contour-${rang}`).props.strokeWeight, 3); assert.equal(n(`contour-${rang}`).props.boundVariables.strokeWeight, undefined); }
      assert.equal(n('cellule-3').children.length, 0);
      break;
    case 'apercus-remplaces': case 'apercu-sans-instance': case 'apercu-poses-separees': case 'apercu-axe-expose': {
      const rangs = dessin === 'apercus-remplaces' ? [0, 1, 2] : [0, 1];
      for (const rang of rangs) assert.equal(n(`halo-${rang}`).props.fills[0].boundVariables.color.id, 'gris');
      assert.equal(n('pose').main, 'cellule-0');
      assert.equal(n('pose-bis').main, dessin === 'apercu-sans-instance' ? 'cellule-0' : 'cellule-1');
      assert.equal(n(idDeCopie('pose', 'halo-0')).props.fills[0].boundVariables.color.id, 'labo-impose');
      const repeint = dessin === 'apercus-remplaces' || dessin === 'apercu-sans-instance';
      const second = n(idDeCopie('pose-bis', dessin === 'apercus-remplaces' ? 'halo-1' : dessin === 'apercu-sans-instance' ? 'halo-0' : 'halo-1')).props.fills[0].boundVariables.color.id;
      assert.equal(second, repeint ? 'labo-arrivee' : 'gris');
      break;
    }
    case 'icones-bouton': case 'icones-bloc-propre': case 'icone-hote':
      // L'icône est une dépendance à règles, qui contient un glyphe ; la couleur du glyphe échangé est celle de son nouveau maître.
      assert.equal(n('glyphe-0').main, 'etoile-maitre');
      if (dessin === 'icone-hote') {
        assert.equal(n('icone-v').main, 'signe-0');
        assert.equal(n('icone-v-bis').parent, 'v-bis');
        break;
      }
      assert.equal(n('Iicone-gauche;glyphe-0').main, 'lune-maitre', 'le glyphe de la première icône est échangé dans le maître de la pièce');
      assert.equal(n('Iicone-droite;glyphe-0').main, 'etoile-maitre');
      assert.equal(n('Iicone-droite;glyphe-0;etoile-trace').props.fills[0].boundVariables.color.id, 'labo-troisieme', 'la seconde icône est repeinte dans le maître de la pièce');
      assert.equal(n('Iicone-droite').props.overrides.length, 0, 'sans ligne d’overrides : la surcharge est héritée');
      assert.equal(n('pose').props.isExposedInstance, dessin === 'icones-bouton');
      assert.equal(n('Ipose;icone-gauche;glyphe-0;lune-trace').props.fills[0].boundVariables.color.id, 'labo-impose', 'l’hôte repeint le glyphe échangé de la première occurrence');
      assert.equal(n('Ipose-bis;icone-gauche;glyphe-0;lune-trace').props.fills[0].boundVariables.color.id, 'labo-arrivee', 'la seconde occurrence le laisse');
      break;
    case 'glyphe-sans-regles':
      // L'icône sans règles est posée dans chaque variante de la pièce, et l'occurrence copie son tracé sans le changer.
      assert.equal(n('glyphe-0').main, 'signe-0');
      assert.equal(n('glyphe-1').main, 'signe-0');
      assert.deepEqual(n(idDeCopie('pose', idDeCopie('glyphe-0', 'trace-0'))).props.constraints, { horizontal: 'SCALE', vertical: 'SCALE' });
      break;
    default: {
      const manque: never = dessin;
      throw new Error(`Preuve absente ${manque}`);
    }
  }
}

type Ligne = readonly [id: string, dessin: Dessin, preuve: string];
const CAS: Ligne[] = [
  ['A04b-echange-expose-vers-piece', 'echange-expose', 'la valeur préférée vise .Puce et la pièce posée remplace la dépendance'],
  ['A05-boucle-indirecte', 'boucle-impossible', 'le cycle est refusé au point 9 et ne peut pas être dessiné dans Figma'],
  ['A13b-noms-differents-meme-adresse', 'textes-meme-valeur', 'la couleur égale ne transfère pas Titre vers Sous-titre'],
  ['A13c-appariement-ambigu', 'appariement', 'les frères homonymes empêchent tout appariement'],
  ['BX-exposition-partielle', 'exposition-interieure', 'la pièce intérieure disparaît et sa prop exige L6'],
  ['D10-perte-regroupee', 'perte-regroupee', 'trois variantes portent le contour sans largeur liée et la quatrième ne porte pas son adresse'],
  ['E05-apercu-atteint-par-un-etat', 'apercu', 'le second renvoi atteint le gris non remplacé au survol'],
  ['E07-valeur-par-variant', 'valeur-par-variant', 'les booléens vrai et faux restent dans les deux poses'],
  ['E09-deux-item-suffixe', 'collision-piece', 'deux .Item distincts imposent le refus du point 8'],
  ['M-A01-exposition-trois-niveaux', 'trois-niveaux', 'la chaîne exposée transmet le booléen à la pièce basse'],
  ['M-A03-slot-rempli', 'slot-piece', 'le contenu ajouté au SLOT de pièce est propre à cette occurrence'],
  ['M-A06-structure-differente', 'structure-imposee', 'le calque Ajout masqué par l’hôte reste absent dans la variante atteinte'],
  ['M-A18-matrice-clairsemee', 'matrice-clairsemee', 'la combinaison absente ne choisit aucun premier variant'],
  ['M-A19-coordonnees-repetees', 'selection-double', 'deux identités aux mêmes coordonnées restent non résolues'],
  ['M-E01-bascule-sans-surcharge', 'bascule', 'la bascule prend la couleur de la variante atteinte'],
  ['M-E01-bascule-surcharge-valeurs-differentes', 'bascule-imposee', 'le fond imposé reste malgré les valeurs initiales différentes'],
  ['M-E02-etat-non-expose-valeur-commune', 'etat-commun', 'Cadre conserve la surcharge avec une valeur initiale commune'],
  ['M-E02-etat-non-expose-valeurs-differentes', 'etat-impose', 'Cadre conserve la surcharge malgré les valeurs initiales différentes'],
  ['M-E03-deux-instances-exposees', 'deux-expositions', 'deux instances exposées gardent deux booléens distincts'],
  ['M-E04-mode-force', 'mode-efficace', 'la variable liée appartient à la collection forcée'],
  ['M-E04b-mode-inerte', 'mode-inerte', 'aucune variable liée directe ne vient de la collection forcée'],
  ['M-E06-source-dans-entree', 'intermediaire', 'la pièce basse exposée reste réglable dans un intermédiaire non exposé'],
];
const ATTENTES: Ligne[] = [
  ['L1', 'deux-tailles', 'les deux pièces à tailles restent distinctes sans wrapper élu'],
  ['L2-L4', 'non-expose', 'la pièce non exposée conserve ses variantes non posées'],
  ['L3-F23', 'axes-propres', 'les axes Size de l’hôte et de la pièce gardent leur propriétaire'],
  ['L5-prefixe', 'prefixe', 'le préfixe _ suffit avec les mots Zibule et Frimousse'],
  ['L5-detail', 'detail', 'le détail non préfixé à choix est aplati avec une perte ciblée'],
  ['L6', 'exposition-partielle', 'l’exposition du premier variant seulement exige L6 sur la prop'],
  ['F5-partage', 'partage', 'deux hôtes réutilisent le même maître et son token étranger'],
  ['F6-effacement', 'effacement', 'le dernier fill et le dernier contour sont effacés sans reprise du maître'],
  ['F7-imbrique', 'imbrique', 'le renvoi imbriqué remplace la pose courte du maître'],
  ['F8-liaison', 'liaison', 'la liaison native de l’hôte vise le texte de la pièce non exposée'],
  ['F9-boite', 'boite', 'la largeur, la borne, l’opacité et la rotation du slot remplacent celles du maître'],
  ['F10-valeurs', 'valeurs', 'le booléen posé masque le texte et l’échange posé choisit Gemme'],
  ['F11-D6-slot-hote', 'slot-hote', 'le SLOT masqué par une prop contient toujours sa pièce'],
  ['D6-slot-piece', 'slot-piece', 'le SLOT vide du maître reçoit du contenu dans la seule occurrence'],
  ['F16-F19-F21-F27', 'icones', 'deux occurrences repeignent le glyphe et gardent la règle icône modifiable'],
  ['F33-sans-choix', 'sans-choix', 'l’axe à une valeur reste déclaré sans bloc de règles'],
  ['F44-contours', 'contours', 'les deux contours partagent leur token et gardent leurs côtés différents'],
  ['Q-source-deux-niveaux', 'source-deux-niveaux', 'deux expositions relatives atteignent l’axe de la pièce basse'],
  ['Q-dependance-exposee', 'dependance-exposee', 'la source atteint la dépendance et chaque propriétaire garde sa pose'],
  ['Q-variante-double', 'selection-double', 'les rendus différents ne départagent pas deux variantes de mêmes coordonnées'],
  ['Q-variante-absente', 'selection-absente', 'l’option déclarée sans variante reste non résolue'],
  ['Q-variante-double-identique', 'selection-double-identique', 'les rendus identiques ne départagent pas deux identités de variante'],
];
// Ce cas appartient aux 45 cas sources, mais pas aux 22 attentes manuscrites.
const CAS_CODEX: Ligne[] = [...ATTENTES, ['Q-swap-illisible', 'echange-illisible', 'le maître illisible ne devient pas une valeur neutre'] as const].map(([id, dessin, preuve]): Ligne => [`codex-${id}`, dessin, preuve]);
const ASSEMBLAGES: Ligne[] = [
  ['A01', 'trois-niveaux', 'trois sources exposées transmettent le booléen jusque dans la pièce basse'],
  ['A02', 'dependance-exposee', 'l’hôte et la pièce gardent chacun leur dépendance directe'],
  ['A04', 'echange-piece', 'l’échange non exposé pose une pièce complète sans perte d’échange exposé'],
  ['A06', 'structure-differente', 'Bord absent ne reçoit rien et Halo garde la couleur atteinte sans perte de transfert'],
  ['A07', 'etat-impose', 'Cadre garde la valeur imposée malgré ses valeurs initiales différentes'],
  ['A09', 'collision-piece', 'deux pièces de même identifiant bloquent F29'],
  ['A11', 'collision-axe', 'la clé Size propre et la clé Size exposée nécessitent deux propriétés'],
  ['A12', 'deux-expositions', 'le second slot expose son booléen distinct sans perte de collision'],
  ['A13', 'textes-differents', 'Titre absent ne reçoit rien et Sous-titre garde sa couleur hover'],
  ['A15', 'bascule', 'l’axe exposé sans surcharge prend les couleurs atteintes'],
  ['A16', 'intermediaire', 'le booléen bas reste faux malgré l’intermédiaire non exposé'],
  ['A17', 'valeur-par-variant', 'les poses vrai et faux sont normatives sans samples'],
  ['A18', 'matrice-clairsemee', 'la matrice clairsemée ne désigne aucun premier variant'],
  ['A19', 'selection-double', 'les coordonnées répétées ne désignent aucun premier variant'],
  ['A20', 'mode-inerte', 'le mode sans variable de sa collection ne reçoit aucune perte'],
  ['A20b', 'mode-efficace', 'le mode de la variable liée exige explicitVariableModes'],
  ['A21', 'apercu', 'le second renvoi atteint le gris du maître et exige sa publication'],
  ['A13b', 'textes-meme-valeur', 'la même couleur initiale ne confond pas les deux noms de calques'],
  ['A07b', 'etat-commun', 'la surcharge reste sur Cadre avec sa couleur initiale commune'],
  ['A14', 'glyphe', 'le glyphe change d’état et garde l’instance de même nom'],
  ['A01b', 'axe-trois-niveaux', 'trois niveaux exposent l’axe bas et sa couleur change'],
  ['E01b', 'bascule-imposee', 'la surcharge reste malgré les couleurs initiales différentes'],
  ['E01c', 'bascule-commune', 'la surcharge reste aussi avec une couleur initiale commune'],
  ['E07', 'valeur-par-variant', 'les booléens posés de chaque variant se lisent sans échantillon'],
  ['A04b', 'echange-expose', 'la préférence vers .Puce exige la perte et la pose exige un renvoi'],
  ['A13c', 'appariement', 'le second frère homonyme ne se départage pas par son rang'],
  ['A22', 'piece-absente', 'la pièce disparue ne reçoit aucun booléen imposé ni perte de transfert'],
  ['A22b', 'pose-arrivee', 'sans axe imposé la pose intérieure suit T1 dans l’état d’arrivée'],
  ['A22c', 'axe-impose', 'l’axe intérieur réglé sur T2 reste imposé dans l’état d’arrivée'],
  ['A22d', 'axe-egal', 'la valeur T0 égale à la pose ne constitue pas un écart et l’arrivée garde T1'],
];

const enregistrer = (groupe: Groupe, [id, dessin, preuve]: Ligne): CasDeLaboratoire => {
  const point = dessin === 'boucle-impossible' ? 9 : dessin === 'collision-piece' ? 8 : undefined;
  return {
    groupe, id, dessin, preuve, attendu: point ? 'refus' : 'accepte', point,
    attente: { type: point ? 'refus' : 'attendu15', point, pertes: dessin === 'boucle-impossible' ? [] : PERTES[dessin] ?? [], ...(dessin === 'axe-egal' ? { limite: '1.6' as const } : {}) },
    verifier: async (doc, double) => { assert.notEqual(dessin, 'boucle-impossible'); await verifierDessin(dessin as DessinLaboratoire, doc, double); },
  };
};
export const CAS_DES_LABORATOIRES: CasDeLaboratoire[] = [
  ...[...CAS, ...CAS_CODEX].map((ligne) => enregistrer('cas', ligne)),
  ...ASSEMBLAGES.map((ligne) => enregistrer('assemblage', ligne)),
  ...ATTENTES.map((ligne) => enregistrer('attente', ligne)),
];

/** Le refus de boucle reste une impossibilité de dessin explicite ; les autres cas produisent un document commun. */
export function construireCasDeLaboratoire(cas: CasDeLaboratoire):
  | { type: 'impossible'; cycle: string[]; raison: string; attente: AttenteDeLaboratoire }
  | { type: 'dessin'; document: DocumentGenere; activation: 'attendu en 15.0'; attente: AttenteDeLaboratoire } {
  if (cas.dessin === 'boucle-impossible') return { type: 'impossible', cycle: ['.Cellule', '.Pastille', '.Cellule'], raison: 'Figma interdit une instance qui formerait une boucle de composants. Le point 9 refuse le graphe théorique.', attente: cas.attente };
  return { type: 'dessin', document: dessinerLaboratoire(cas.dessin), activation: 'attendu en 15.0', attente: cas.attente };
}
