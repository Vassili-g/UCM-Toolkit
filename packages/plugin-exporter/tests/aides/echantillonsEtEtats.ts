/** Le contenu indicatif et les états se jugent depuis le dessin, sans employer le référentiel du moteur. */
import { contratDeLaPiece } from '@ucm-kit/core/lecteurs';
import { calqueDe } from '../../../plugin-socle/tests/generateur/capacites';
import { type Ecart } from '../../../plugin-socle/tests/generateur/comparateur';
import { adressesDesOccurrences, renduLu } from '../../../plugin-socle/tests/generateur/lecture';
import { cheminDe, egaux } from '../../../plugin-socle/tests/generateur/rendu';
import type { DocumentGenere } from '../../../plugin-socle/tests/generateur/types';
import { renduAttendu } from '../../../plugin-socle/tests/generateur/verite';

const ETATS: Record<string, { selector?: string; rang: number }> = {
  default: { rang: 0 }, hover: { selector: ':hover', rang: 1 }, hovered: { selector: ':hover', rang: 1 },
  focus: { selector: ':focus-visible', rang: 2 }, focused: { selector: ':focus-visible', rang: 2 },
  selected: { selector: '[aria-selected="true"]', rang: 2.5 }, 'selected-true': { selector: '[aria-selected="true"]', rang: 2.5 },
  rest: { rang: 0 }, resting: { rang: 0 }, normal: { rang: 0 }, unselected: { rang: 0 }, 'selected-false': { rang: 0 },
  pressed: { selector: ':active', rang: 3 }, press: { selector: ':active', rang: 3 },
  disabled: { selector: '[disabled]', rang: 4 }, disable: { selector: '[disabled]', rang: 4 },
};

export function ecartsDesEchantillonsEtEtats(doc: DocumentGenere, contrat: any): Ecart[] {
  const ecarts: Ecart[] = [];
  const ajouter = (lieu: string, attendu: unknown, lu: unknown) => { if (!egaux(attendu, lu)) ecarts.push({ variant: lieu, identite: '(échantillon ou états)', champ: 'calque', attendu, lu, normatif: false }); };
  const proprietaires: [string, any][] = [['', contrat], ...Object.keys(contrat.pieces ?? {}).map((cle): [string, any] => [`pieces.${cle}.`, contratDeLaPiece(contrat, cle)])];
  for (const [prefixe, p] of proprietaires) {
    const racine = calqueDe(doc, prefixe ? p.nodeId : doc.selection[0]);
    const definitions = racine.props.componentPropertyDefinitions ?? {};
    const axe = Object.keys(definitions).find(nom => definitions[nom].type === 'VARIANT' && /^(state|states|état|etat)$/i.test(nom));
    if (!axe) ajouter(`${prefixe}stateModel`, undefined, p.stateModel);
    else {
      const valeurs: string[] = definitions[axe].variantOptions.map((v: string) => v.toLowerCase());
      ajouter(`${prefixe}stateModel.axis`, axe.toLowerCase(), p.stateModel?.axis);
      ajouter(`${prefixe}stateModel.states`, [...valeurs].sort(), Object.keys(p.stateModel?.states ?? {}).sort());
      for (const v of valeurs) ajouter(`${prefixe}stateModel.states.${v}.selector`, ETATS[v]?.selector, p.stateModel?.states?.[v]?.selector);
      const precedence = [...valeurs].sort((a, b) => (ETATS[b]?.rang ?? -1) - (ETATS[a]?.rang ?? -1));
      ajouter(`${prefixe}stateModel.precedence`, precedence, p.stateModel?.precedence);
    }
    for (const v of p.variants) {
      const lieux = [undefined, ...adressesDesOccurrences(p, v.nodeId).map(adresse => ({ adresse }))];
      for (const occurrence of lieux) {
        const attendu = renduAttendu(doc, { variant: v.nodeId, occurrence });
        const lu = renduLu(p, v.nodeId, occurrence, { piecesEnFeuilles: true, echantillon: true });
        const trouver = (racine: string, chemin: string[]) => chemin.reduce((parent, segment) => {
          const [, nom, rang] = /^(.*)#(\d+)$/.exec(segment)!;
          return parent?.children.map(id => calqueDe(doc, id)).filter(n => n.name === nom)[Number(rang)];
        }, calqueDe(doc, racine) as ReturnType<typeof calqueDe> | undefined);
        const base = occurrence ? trouver(v.nodeId, occurrence.adresse)?.id : v.nodeId;
        for (const [identite, calque] of Object.entries(attendu.calques)) {
          for (const champ of ['texte', 'compose', 'icone'] as const) {
            let valeur = calque[champ];
            const node = base && trouver(base, cheminDe(identite));
            // FORMAT.md, §9 : l'argument d'un INSTANCE_SWAP nomme son composant, même si le designer a renommé son calque d'icône.
            if (champ === 'icone' && valeur !== undefined && node && node.main && node.props.componentPropertyReferences?.mainComponent) {
              const maitre = calqueDe(doc, node.main);
              const jeu = doc.noeuds.find(n => n.id === maitre.parent && n.type === 'COMPONENT_SET');
              valeur = jeu?.name ?? maitre.name;
            }
            if (valeur !== undefined || lu.calques[identite]?.[champ] !== undefined) ajouter(`${prefixe}${v.nodeId}/${JSON.stringify(occurrence)}/${identite}.${champ}`, valeur, lu.calques[identite]?.[champ]);
          }
          if (lu.calques[identite] || calque.visible === false) ajouter(`${prefixe}${v.nodeId}/${identite}.visible`, calque.visible, lu.calques[identite]?.visible);
        }
      }
    }
  }
  return ecarts;
}
