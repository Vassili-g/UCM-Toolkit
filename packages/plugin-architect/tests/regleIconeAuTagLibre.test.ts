/** Une règle d'icône dont le calque de tag s'écrit « @Icons » : l'Exporter la lit, Architect doit la retrouver et la remplir, jamais la doubler. */
import assert from 'node:assert/strict';
import test from 'node:test';

import * as regles from '../src/regles';
import { ecrireLesRegles } from '../src/ecriture/regles';
import { extractRules } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import { atelierDesIcones, donnees, portDesIcones } from './outils/iconesExposees';

// `@icons` est le témoin : la même chaîne passe avec le nom exact du kit.
for (const ecrit of ['@icons', '@Icons', '@icons ']) {
  test(`une règle d'icône au calque « ${ecrit} » est retrouvée et remplie, sans seconde règle`, async (t) => {
    const a = atelierDesIcones(); const d = donnees();
    const avant = (globalThis as any).figma; (globalThis as any).figma = a.api;
    t.after(() => { (globalThis as any).figma = avant; });
    const section = a.section.createInstance(); const r = a.maitreIcone.createInstance();
    r.findOne((n: any) => n.name === 'icon').characters = 'Signe';
    r.findOne((n: any) => n.name === '@icons').name = ecrit;
    // Le designer a déjà fixé le glyphe ; la taille reste sans réponse.
    r.findOne((n: any) => n.name === 'modifiable').visible = false;
    section.children[0].appendChild(r); a.conteneur.children[1].appendChild(section);
    d.interne.rules.releve = { maitreLocal: a.maitre, instanceSource: null };
    // L'Exporter lit cette règle.
    const avantEcriture = await extractRules({ id: 'hote', name: 'Astre' } as any, a.page);
    assert.deepEqual(avantEcriture.iconRules, [{ iconName: 'Signe', policy: 'strict' }], 'l’Exporter lit la règle');
    // Architect doit la voir dans le bloc.
    const editions = await regles.lireLesEditionsDesIcones(d.interne);
    const [c] = regles.constatsDesProprietesExposees(d.interne, d.releve, editions);
    const correction = regles.correctionDeProprieteFixe(c, d.releve, 'fixe')!;
    assert.ok(correction);
    const resultat = await ecrireLesRegles([correction], () => {}, new Map(), portDesIcones(a, d));
    const apres = await extractRules({ id: 'hote', name: 'Astre' } as any, a.page);
    // Aucune seconde règle : le socle relit la section avant d'ajouter.
    assert.equal(a.conteneur.findAll((n: any) => n.name === 'icon').length, 1, 'une seule règle d’icône dans le bloc');
    // La règle du designer doit être celle que le constat nomme, et la réponse « taille fixe » doit s'y écrire.
    assert.equal(c.faits.regleIcone, r.id, 'le constat nomme la règle du designer');
    assert.deepEqual(resultat.blocs, [{ composant: 'hote', nom: 'Astre', sorte: 'regle-remplie', regles: 1 }], 'la règle existante est remplie, pas ajoutée');
    assert.deepEqual(apres.iconSizeRules, [{ iconName: 'Signe', policy: 'strict' }], 'l’Exporter lit la taille fixe écrite');
  });
}
