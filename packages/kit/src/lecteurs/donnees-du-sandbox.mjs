/**
 * Copie et lecture des données JSON d'un contrat ou d'un token, dans le sandbox de Figma.
 *
 * Le sandbox de Figma n'a pas `structuredClone`, et QuickJS, son moteur de test, n'a ni `Object.hasOwn` ni `Array.prototype.at`.
 * Un lecteur que les plugins exécutent passe par ce module. `sandboxQuickjs.test.ts` de l'Exporter le rejoue dans QuickJS.
 */

/**
 * Copie profonde. `undefined` reste `undefined`, que `JSON.parse` refuserait.
 * @template T
 * @param {T} valeur
 * @returns {T}
 */
export const copieDeDonnees = (valeur) => (valeur === undefined ? valeur : JSON.parse(JSON.stringify(valeur)));

/**
 * `Object.hasOwn`, sans lui.
 * @param {object} objet
 * @param {PropertyKey} cle
 */
export const possede = (objet, cle) => Object.prototype.hasOwnProperty.call(objet, cle);
