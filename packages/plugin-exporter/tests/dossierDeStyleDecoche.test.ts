/** Un dossier de styles décoché dont le nom porte un point n'est pas une perte pour la garde. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { lectureDuFichier } from './aides/lectureDuFichier';
import { collection, variable } from './fichierDeVariables';
import { releverLesCollections } from '../src/tokens/collections';
import { rapprocherLeChoix, cocherUnDossierDeStyles, dossierDuStyle } from '../src/tokens/choix';
import { construireLeContenu, verifierLExport } from '../src/tokens/contenuConstruit';

function lectureAvec(noms: string[]) {
  const c = collection('mesures', 'Mesures', ['Base']);
  const l = lectureDuFichier({ collections: [c], variables: [variable(c, 'taille', 'taille', 'FLOAT', [16])], textStyles: [] });
  noms.forEach((name, i) => l.stylesDeTexte.push({ id: 's' + i, key: 'k' + i, name, fontSize: 16, description: '',
    lineHeight: { unit: 'PERCENT', value: 150 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    textCase: 'ORIGINAL', textDecoration: 'NONE', leadingTrim: 'NONE', paragraphSpacing: 0, paragraphIndent: 0,
    fontName: { family: 'Orbe', style: 'Regular' }, boundVariables: {} } as any));
  return l;
}

for (const [noms, decoche] of [
  [['Titre.Grand', 'Bureau/Corps'], 'Titre.Grand'],
  [['Mobile 1.5/Titre', 'Bureau/Corps'], 'Mobile 1.5/Titre'],
] as const) {
  test(`le style « ${decoche} » dont le dossier est décoché ne bloque pas Publier`, () => {
    const l = lectureAvec([...noms]);
    const etat = cocherUnDossierDeStyles(rapprocherLeChoix(releverLesCollections(l), null), 'typography', dossierDuStyle(decoche), false);
    const contenu = construireLeContenu(l, etat, { etat: 'local' } as any);
    assert.equal(contenu.erreur, null);
    const publie = JSON.parse(contenu.contenu!);
    // Le filtre a bien écarté le style, et gardé l'autre.
    assert.ok(publie.styles?.typography?.bureau?.corps, 'Bureau/Corps reste publié');
    const verdict = verifierLExport(l, etat, contenu.empreinte);
    assert.equal(verdict.ok, true, verdict.ok ? '' : `${verdict.refus} ${JSON.stringify(verdict.points.map((p) => p.titre))}`);
  });
}
