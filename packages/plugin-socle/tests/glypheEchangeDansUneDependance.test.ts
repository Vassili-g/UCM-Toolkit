/**
 * P22 12.15 : dans une dépendance dont l'hôte échange le glyphe, une peinture liée à la variable que le maître de la dépendance pose à cet
 * emplacement reste celle de la dépendance ; une autre liaison ou une peinture libre reste jugée contre le maître du nouveau glyphe.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { correspondancesDeLaDependance, releveDesPeintures, type LecteursDeCorrespondance } from '../src/composant/contract/extractSlotTokens';
import { analyserLeDessin } from './generateur/analyse';
import { calqueDe, echanger, idDeCopie, surcharger } from './generateur/capacites';
import { dessinerLaboratoire, peintureLaboratoire } from './generateur/dessinsLaboratoires';

/* eslint-disable @typescript-eslint/no-explicit-any */
const GLYPHE = idDeCopie('icone-v', 'glyphe-0');
const TRACE = `${GLYPHE};lune-trace`;

/** `Signe` pose à son glyphe `Etoile` un tracé lié à `troisieme` ; l'hôte échange le glyphe contre `Lune`, dont le maître est lié à `arrivee`, puis peint le tracé. */
function dessin(tracePose: 'troisieme' | 'arrivee' | 'impose' | 'libre', echange = true): any {
  const doc = dessinerLaboratoire('icone-hote');
  const trace = (id: string, fills: unknown) => { calqueDe(doc, id).props.fills = fills; };
  trace(idDeCopie('glyphe-0', 'etoile-trace'), [peintureLaboratoire('troisieme')]);
  trace(idDeCopie(GLYPHE, 'etoile-trace'), [peintureLaboratoire('troisieme')]);
  if (echange) echanger(doc, GLYPHE, 'lune-maitre');
  const posee = echange ? TRACE : idDeCopie(GLYPHE, 'etoile-trace');
  trace(posee, tracePose === 'libre' ? [{ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 1, g: 0, b: 0 } }] : [peintureLaboratoire(tracePose)]);
  return doc;
}

async function peinturesDuTrace(doc: any, id: string) {
  const { interne } = await analyserLeDessin(doc);
  return [...interne.pourLaPublication.pieces.values(), interne.pourLaPublication]
    .flatMap((analyse: any) => [...analyse.extracted.vuesParVariant.values()].flatMap((vue: any) => releveDesPeintures(vue.feuille).peintures))
    .filter((peinture) => peinture.nodeId === id);
}

test('12.15 un glyphe échangé qui garde la liaison de la dépendance reste tenu de la dépendance', async () => {
  const peintures = await peinturesDuTrace(dessin('troisieme'), TRACE);
  assert.ok(peintures.length > 0, 'le tracé est relevé');
  assert.ok(peintures.every((peinture) => peinture.heritee === true), 'le tracé garde la peinture de la dépendance');
});

test('12.15 un glyphe échangé repeint avec une autre liaison ou en dur n’est plus tenu de la dépendance', async () => {
  for (const tracePose of ['impose', 'libre'] as const) {
    const peintures = await peinturesDuTrace(dessin(tracePose), TRACE);
    assert.ok(peintures.length > 0, `${tracePose} : le tracé est relevé`);
    assert.ok(peintures.every((peinture) => peinture.heritee !== true), `${tracePose} : le tracé est jugé`);
  }
});

test('12.15 sans échange de glyphe, la comparaison ne change pas', async () => {
  const id = idDeCopie(GLYPHE, 'etoile-trace');
  assert.ok((await peinturesDuTrace(dessin('troisieme', false), id)).every((peinture) => peinture.heritee === true));
  assert.ok((await peinturesDuTrace(dessin('impose', false), id)).every((peinture) => peinture.heritee !== true));
});

interface Nd { id: string; type: string; enfants: Nd[] }
const nd = (id: string, type: string, ...enfants: Nd[]): Nd => ({ id, type, enfants });

test('12.15 la correspondance rend l’origine du glyphe remplacé, descendue calque à calque', async () => {
  const maitreDe = new Map<string, Nd>([['glyphe-hote', nd('lune', 'COMPONENT', nd('trace-lune', 'VECTOR'))], ['glyphe-maitre', nd('etoile', 'COMPONENT')], ['glyphe-identique', nd('etoile', 'COMPONENT', nd('trace-etoile', 'VECTOR'))]]);
  const ancienTrace = nd('trace-m', 'VECTOR');
  const lecteurs: LecteursDeCorrespondance<Nd> = {
    enfants: (noeud) => noeud.enfants, ignore: () => false,
    maitreDeLInstance: async (instance) => maitreDe.get(instance.id) ?? null,
    maitreDeLaContrepartie: async (instance) => maitreDe.get(instance.id) ?? null,
  };
  const dependance = nd('dep', 'INSTANCE', nd('glyphe-hote', 'INSTANCE', nd('trace-h', 'VECTOR')), nd('glyphe-identique', 'INSTANCE', nd('trace-i', 'VECTOR')));
  const maitre = nd('maitre', 'COMPONENT', nd('glyphe-maitre', 'INSTANCE', ancienTrace), nd('glyphe-maitre-bis', 'INSTANCE', nd('trace-mi', 'VECTOR')));
  maitreDe.set('glyphe-maitre-bis', nd('etoile', 'COMPONENT', nd('trace-etoile', 'VECTOR')));
  const vus: Array<[string, string | undefined]> = [];
  for await (const { noeud, origine } of correspondancesDeLaDependance(dependance, maitre, lecteurs)) vus.push([noeud.id, origine?.id]);
  assert.deepEqual(vus.sort(), [['dep', undefined], ['glyphe-hote', 'glyphe-maitre'], ['glyphe-identique', undefined], ['trace-h', 'trace-m'], ['trace-i', undefined]].sort());
});

/** contrat-liaisons-couleurs-023 : une peinture libre que l'instance tient de son maître ne reçoit pas la perte « couleur sans variable ». */
describe023();
function describe023(): void {
  const rouge = () => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 1, g: 0, b: 0 }, boundVariables: {} });
  const bleu = () => ({ ...rouge(), color: { r: 0, g: 0, b: 1 } });
  const PERTE = /composant référencé « Signe » reçoit une couleur sans variable/;

  function dessinRouge(hote: ((id: string) => unknown[]) | null): any {
    const doc: any = dessinerLaboratoire('icone-hote');
    for (const n of doc.noeuds) if (/(^|;)etoile-trace$/.test(n.id)) n.props.fills = [rouge()];
    const traces = doc.noeuds.filter((n: any) => /^Iicone-v(-bis)?;.*etoile-trace$/.test(n.id)).map((n: any) => n.id);
    assert.ok(traces.length >= 2);
    if (hote) for (const id of traces) surcharger(doc, id.split(';')[0].slice(1), id, 'fills', hote(id));
    return doc;
  }
  async function pertes(doc: any): Promise<string[]> {
    const { interne } = await analyserLeDessin(doc);
    const messages: string[] = [];
    for (const vue of interne.pourLaPublication.extracted.vuesParVariant.values()) for (const perte of (vue as any).pertesDePeinture ?? []) messages.push(perte.message);
    return messages.filter((m) => PERTE.test(m));
  }

  test('contrat-liaisons-couleurs-023 : le rouge hérité seul ne reçoit aucune perte', async () => {
    assert.deepEqual(await pertes(dessinRouge(null)), []);
  });
  test('contrat-liaisons-couleurs-023 : un rouge changé en bleu par l’hôte reçoit la perte', async () => {
    assert.ok((await pertes(dessinRouge(() => [bleu()]))).length >= 1);
  });
  test('contrat-liaisons-couleurs-023 : le rouge hérité suivi d’un fill lié ajouté par l’hôte ne reçoit aucune perte', async () => {
    assert.deepEqual(await pertes(dessinRouge(() => [rouge(), peintureLaboratoire('troisieme')])), []);
  });
}
