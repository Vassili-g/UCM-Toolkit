/**
 * Les doubles de la Configuration en structure libre : un fichier Figma sans déclaration UCM (`figmaLibre`, ses données partagées dans une
 * table) et la page Configuration montée sur le faux DOM (`bancDeLaConfiguration`). Importer ce module pose le faux DOM et le pont vers le
 * sandbox : `envoyes` reçoit chaque message que l'interface envoie.
 */
import { poserLeDom, comme, ElementDeTest } from '../../../plugin-socle/tests/aides/domDeTest';
import type { PluginMessage } from '../../src/messages';
import type { MessageDeConfiguration } from '../../src/messages/configuration';
import type { Contexte } from '../../src/sandbox/contexte';

poserLeDom();
export const envoyes: unknown[] = [];
Object.defineProperty(globalThis, 'parent', { configurable: true, value: { postMessage: (m: { pluginMessage: unknown }) => envoyes.push(m.pluginMessage) } });
(ElementDeTest.prototype as unknown as { scrollIntoView(): void }).scrollIntoView = () => {};
const modules = Promise.all([import('../../src/ui/nomenclature/configuration'), import('../../src/ui/nomenclature/frontiere')]);

/** Un fichier sans déclaration UCM : `port` est son port de variables, `donnees` ses données partagées (`espace/clé`) ; `messages` reçoit ce que le sandbox envoie. */
export function figmaLibre(port: unknown, donnees = new Map<string, string>()) {
  const messages: PluginMessage[] = [];
  const figma = {
    root: { name: 'Fichier', documentColorProfile: 'SRGB', getSharedPluginData: (espace: string, cle: string) => donnees.get(`${espace}/${cle}`) ?? '', setSharedPluginData: (espace: string, cle: string, valeur: string) => { donnees.set(`${espace}/${cle}`, valeur); }, getSharedPluginDataKeys: () => [] },
    variables: port,
  } as unknown as PluginAPI;
  const contexte: Contexte = { figma, envoyer: (message) => messages.push(message), surveillerLeDocument: () => {} };
  return { contexte, donnees, messages, figma };
}

/** La Configuration montée : `configurer` reçoit le message `configuration`, `recevoir` une réponse sur les règles d'alias et les paires de groupes. */
export async function bancDeLaConfiguration() {
  const [{ monterConfiguration }, { creerFrontiere }] = await modules;
  envoyes.length = 0;
  const configuration = comme(document.createElement('div'));
  const montee = monterConfiguration({ frontiere: creerFrontiere({ envoyer() {}, afficher() {} }), configuration, abonner: () => () => {}, etat: () => ({ bilan: null, ecran: 'configuration' }) } as never);
  const configurer = (donnees: object = { collections: [] }) => montee.recevoirConfiguration({ type: 'configuration', library: null, candidates: [], niveau: 'AA', ...donnees } as MessageDeConfiguration);
  const onglet = (nom: string) => configuration.querySelectorAll('[role="tab"]').find((e) => e.textContent === nom)!;
  const panneau = () => configuration.querySelector('[aria-labelledby="onglet-library"]')!;
  const recevoir = (donnees: object) => montee.recevoirConfiguration({ type: 'regles-d-alias', rangees: [], ...donnees } as MessageDeConfiguration);
  return { configuration, configurer, onglet, panneau, recevoir };
}
