/**
 * Les contrôles lisent chaque variant, layer ou document un nombre borné de fois, quelle que soit la taille du fichier. Les tests comptent
 * des lectures : une durée dépendrait de la machine.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLesAliasAttendus } from '../src/controles/aliasEntreCollections.js';
import type { CatalogueDeReference } from '../src/controles/catalogue.js';
import { controlerNommageParEtapes } from '../src/controles/nommage.js';
import { nomsDesVariants } from '../src/controles/phrasesDesConstats.js';
import type { Constat } from '../src/controles/index.js';
import { estUnTraceDeDessin, type LayerPourLeDessin } from '../src/referentiel/layers.js';
import { chercheurDeVoisins, distanceUnOuEchange } from '../src/referentiel/termes-connus.js';
import { composantDeBase, type AxeDeVariants } from './stress/f5-variants/composantDeBase.js';

test('les noms des variants se lisent une fois par variant, quel que soit le nombre de cartes', () => {
  let lectures = 0;
  const variants = Array.from({ length: 200 }, (_, rang) => ({ get id() { lectures += 1; return `v${rang}`; }, nom: `V${rang}` }));
  const constat = { variants: [...variants.keys()].map((rang) => `v${rang}`).concat('absent') } as unknown as Constat;
  for (let carte = 0; carte < 20; carte += 1) {
    const noms = nomsDesVariants(constat, { variants });
    assert.equal(noms[199], 'V199');
    assert.equal(noms[200], 'absent');
  }
  assert.ok(lectures <= 400, String(lectures));
});

test('les tracés d\'un dessin se jugent sans relire tout le dessin à chacun', () => {
  let lectures = 0;
  const compte = (id: string, type: string, parent: string | null): LayerPourLeDessin => ({ id, type, get parent() { lectures += 1; return parent; }, get visible() { lectures += 1; return true; } });
  const nombre = 500;
  const layers = [compte('racine', 'FRAME', null), compte('g', 'GROUP', 'racine'), ...Array.from({ length: nombre }, (_, rang) => compte(`v${rang}`, 'VECTOR', 'g'))];
  const sansAutoLayout = (): boolean => false;
  assert.ok(layers.slice(2).every((layer) => estUnTraceDeDessin(layer, layers, sansAutoLayout)));
  assert.ok(lectures <= 12 * nombre, String(lectures));
});

test('un composant sans constat de nommage coûte autant d\'étapes par variant, petit ou grand', () => {
  const etapesParVariant = (couleurs: number): number => {
    const axes: AxeDeVariants[] = [
      { nom: 'Color', valeurs: ['primary', 'secondary', 'danger', 'success', 'warning', 'info'].slice(0, couleurs), segment: 'palette' },
      { nom: 'Size', valeurs: ['Small', 'Medium', 'Large'], segment: 'taille' },
      { nom: 'State', valeurs: ['default', 'hover', 'pressed', 'disabled'], segment: 'etat' },
    ];
    const { releve, catalogue } = composantDeBase('Button', axes);
    const etapes = controlerNommageParEtapes(releve, catalogue);
    let nombre = 0;
    let pas = etapes.next();
    while (!pas.done) { nombre += 1; pas = etapes.next(); }
    assert.deepEqual(pas.value, []);
    return nombre / releve.variants.length;
  };
  const petit = etapesParVariant(2);
  const grand = etapesParVariant(6);
  assert.ok(grand < petit * 2, `${petit} puis ${grand}`);
});

test('le chercheur de voisins rend ce que rendrait la comparaison de chaque paire, dans le même ordre', () => {
  let graine = 7;
  const tirer = (borne: number): number => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine % borne; };
  const mots = [...new Set(Array.from({ length: 1200 }, () => Array.from({ length: 1 + tirer(5) }, () => [...'abcé😀'][tirer(5)]).join('')))];
  const voisins = chercheurDeVoisins(mots);
  for (const mot of [...mots.slice(0, 300), 'bordre']) {
    assert.deepEqual(voisins(mot), mots.filter((autre) => autre !== mot && distanceUnOuEchange(mot, autre)), mot);
  }
});

test('les preuves d’usage d’un alias se relèvent une fois pour tout le catalogue', () => {
  /** `nombre` variables saisies dans `S`, chacune avec deux candidates de même valeur dans `T` ; chaque lecture de l'état d'une variable se compte. */
  const lire = (nombre: number, type: 'COLOR' | 'FLOAT'): number => {
    let lectures = 0;
    const variable = (cle: string, nom: string, collection: string, valeur: unknown) => ({
      cle, nom, collection, type, scopes: ['ALL_SCOPES'], valeurs: { m: { valeur } }, get etat() { lectures += 1; return 'presente'; },
    });
    const valeurDe = (rang: number): unknown => (type === 'FLOAT' ? rang : { r: (rang % 256) / 255, g: Math.floor(rang / 256) / 255, b: 0, a: 1 });
    const rangs = Array.from({ length: nombre }, (_, rang) => rang);
    const catalogue = {
      version: 1, library: null, architecture: 'libre',
      collections: ['S', 'T'].map((nom) => ({ cle: nom, nom, role: null, etat: 'lue', modes: [{ id: 'm', nom: 'M' }] })),
      variables: [
        ...rangs.flatMap((rang) => (type === 'FLOAT' ? ['a'] : ['a', 'b']).map((dossier) => variable(`t${rang}${dossier}`, `${dossier}/t${rang}`, 'T', valeurDe(rang)))),
        ...rangs.map((rang) => variable(`s${rang}`, `g/s${rang}`, 'S', valeurDe(rang))),
      ],
    } as unknown as CatalogueDeReference;
    assert.equal(controlerLesAliasAttendus(catalogue, [{ source: 'S', cible: 'T', type: null }]).length, nombre);
    return lectures;
  };
  for (const type of ['COLOR', 'FLOAT'] as const) {
    const [petit, grand] = [lire(30, type), lire(300, type)];
    assert.ok(grand <= petit * 12, `${type} : ${petit} puis ${grand}`);
  }
});
