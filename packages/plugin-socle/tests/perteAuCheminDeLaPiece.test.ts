/**
 * Un token qui sert à deux usages dans une pièce interne : l'Exporter le publie comme une perte de la pièce, et Architect le montre avant
 * l'export, une seule fois par token.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { constatsGardablesDuMoteur } from '../src/composant/contract/cleDUnConstatDuMoteur';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire, peintureLaboratoire } from './generateur/dessinsLaboratoires';

/* eslint-disable @typescript-eslint/no-explicit-any */
const TOKEN = '{components.laboratoire.depart}';

async function conflits(doc: any): Promise<{ publies: any[]; montres: string[] }> {
  let sortie = { publies: [] as any[], montres: [] as string[] };
  await analyserLeDessin(doc, async ({ interne, contrat }: any) => {
    const duToken = (phrase: string): boolean => phrase.includes(TOKEN) && phrase.includes('foreground');
    const { points, pertes } = constatsGardablesDuMoteur(interne);
    sortie = {
      publies: contrat.meta.diagnostics.filter((d: any) => String(d.contractPath).startsWith('pieces.Cellule') && duToken(d.message)),
      montres: [...points, ...pertes].map(({ phrase }: any) => phrase).filter(duToken),
    };
  });
  return sortie;
}

test('le conflit entre deux variantes de la pièce, que l\'hôte ne montre pas, a son constat', async () => {
  const doc: any = dessinerLaboratoire('effacement');
  // La variante posée peint le fond avec le token, l'autre variante peint son texte avec lui. Une copie posée suit le calque de sa variante.
  const peindre = (id: string, token: string): void => {
    for (const { id: lu, props } of doc.noeuds) {
      if (lu !== id && !lu.endsWith(`;${id}`)) continue;
      props.fills = [peintureLaboratoire(token)];
      for (const plage of props.segments ?? []) plage.fills = [peintureLaboratoire(token)];
    }
  };
  for (const id of ['texte-0', 'cadre-1', 'cellule-1']) peindre(id, 'troisieme');
  peindre('texte-1', 'depart');
  const { publies, montres } = await conflits(doc);
  assert.deepEqual(publies.map((d) => d.contractPath), ['pieces.Cellule'], 'témoin : la perte est publiée au chemin exact de la pièce');
  assert.deepEqual(montres, [publies[0].message]);
});

test('un conflit que l\'hôte montre déjà sur la pièce posée ne se répète pas pour la pièce', async () => {
  const { publies, montres } = await conflits(dessinerLaboratoire('textes-meme-valeur'));
  assert.ok(publies.length > 1, 'témoin : le contrat publie plusieurs pertes pour ce token');
  assert.ok(montres.length > 0);
  assert.ok(montres.every((phrase) => phrase.startsWith('Layer «')), montres.join('\n'));
});
