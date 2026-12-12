/** Le détail de la cible ne porte que son genre. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { etatDeCible, detailDeCible, type JeuDeCible } from '../src/cible';

const variante = (nom: string, valeurs: string[]) => ({ nom, type: 'VARIANT' as const, valeurs, defaut: valeurs[0]! });
const produit = (proprietes: ReturnType<typeof variante>[]): Record<string, string>[] =>
  proprietes.reduce<Record<string, string>[]>((acc, p) => acc.flatMap((valeurs) => p.valeurs.map((v) => ({ ...valeurs, [p.nom]: v }))), [{}]);
const jeuDe = (proprietes: ReturnType<typeof variante>[], filtre: (v: Record<string, string>) => boolean = () => true): JeuDeCible =>
  ({ proprietes, variants: produit(proprietes).filter(filtre).map((valeurs) => ({ valeurs })) });
const PASTILLE = [variante('Teinte', ['Primaire', 'Neutre', 'Danger']), variante('Forme', ['Ronde', 'Carree']), variante('Etat', ['Repos', 'Survol', 'Inactif']), variante('Taille', ['Petite', 'Moyenne', 'Grande'])];
const ETIQUETTE = [variante('Type', ['Default', 'Info']), variante('Size', ['Default', 'Large'])];


test('aucune chaîne « Prop=Valeur » ni « N variants » hors des mentions', () => {
  const etats = [
    etatDeCible([{ type: 'COMPONENT_SET', name: 'Pastille', jeu: jeuDe(PASTILLE) }]),
    etatDeCible([{ type: 'COMPONENT', name: 'Etiquette', jeu: jeuDe(ETIQUETTE), variante: { Type: 'Default', Size: 'Default' } }]),
  ];
  for (const etat of etats) {
    const brut = detailDeCible(etat.cible) ?? '';
    assert.doesNotMatch(brut, /\w=\w/, brut);
    assert.doesNotMatch(brut, /\d+ variants?\b/, brut);
  }
  const source = fs.readFileSync(path.join(__dirname, '../src/cible.ts'), 'utf8');
  assert.doesNotMatch(source.replace(/\/\*[\s\S]*?\*\//g, ''), /\$\{[^}]*\}\s*variants?/, 'cible.ts n’écrit plus « N variants »');
});

test('le détail ne dit que le genre', () => {
  assert.equal(detailDeCible(etatDeCible([{ type: 'COMPONENT_SET', name: 'Pastille', jeu: jeuDe(PASTILLE) }]).cible), 'Component set');
  assert.equal(detailDeCible(etatDeCible([{ type: 'COMPONENT', name: 'Icon' }]).cible), 'Component');
});
