/**
 * Tour 2 de P41 (F-T2-4) : la correction de F-6 (`jugerLesHotes`) ne voit pas une instance de la pièce créée dans un autre composant
 * pendant la recherche d'hôtes, après la lecture des instances : `rechercheDHotes` n'est pas encore posé, et `suivreLesHotes` ne rejuge
 * le journal que par la portée des nœuds suivis. L'analyse rend « hôte unique » et ne se périme jamais. Laboratoire `partage`, noms inventés.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import assert from 'node:assert/strict';
import test from 'node:test';

import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { surChangementDuDocument } from '../src/sandbox/analyse';
import { analyserDocument } from './generateur/analyserDocument';
import { lecteurDHotesDuDocument } from './outils/hotesDuDocument';

function contexteDesEvenements(): { contexte: any; perimes: any[] } {
  const perimes: any[] = [];
  return { perimes, contexte: { figma: {}, envoyer: (m: any) => { if (m.type === 'perime') perimes.push(m); }, surveillerLeDocument: () => [] } };
}

function document() {
  const doc = dessinerLaboratoire('partage');
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  doc.selection = ['cellule-0'];
  doc.noeuds = doc.noeuds.filter((n) => n.id !== 'autre-pose');
  for (const n of doc.noeuds) n.children = n.children.filter((id) => id !== 'autre-pose');
  return doc;
}

for (const moment of ['après la recherche', 'pendant la recherche'] as const) {
  test(`F-T2-4 : une instance de la pièce créée dans Girouette ${moment} périme l’analyse`, async () => {
    const doc = document();
    const page = doc.noeuds.find((n) => n.type === 'PAGE')!.id;
    const { contexte, perimes } = contexteDesEvenements();
    const creer = () => surChangementDuDocument([{ type: 'CREATE', id: 'autre-pose', node: { id: 'autre-pose', parent: { id: 'autre-hote', parent: { id: page, parent: null } } } } as any], contexte);
    const lire = lecteurDHotesDuDocument(doc);
    const messages: any[] = [];
    await analyserDocument(doc, {
      messages,
      lecteurDHotes: async (...args: Parameters<typeof lire>) => {
        const trouves = await lire(...args);
        // Les instances sont lues : Figma traite l'événement de création avant que la recherche rende son résultat.
        if (moment === 'pendant la recherche') creer();
        return trouves;
      },
    });
    const finale = messages.find((m) => m.type === 'analyse');
    if (moment === 'après la recherche') creer();
    assert.equal(finale?.hotes?.statut, 'unique');
    assert.ok(perimes.length + messages.filter((m) => m.type === 'perime').length >= 1, 'l’analyse affichée tait un second hôte : elle doit se périmer');
  });
}
