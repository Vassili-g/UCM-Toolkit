/** Les constats que le JSON seul ne tranche pas. Les vues restent résolues par le kit, les pertes reconnues par le banc. */
/* eslint-disable @typescript-eslint/no-explicit-any -- les fabriques 15.0 précèdent les types du moteur */
import { vueExacteDuVariant } from '@ucm-kit/core/lecteurs';
import { CONTRACT_VERSION, codeIdentifier } from '@ucm-kit/core/format';
import { normalizePropKey } from '../../../plugin-socle/src/composant/analyse/proprietesEtEtats';
import { PERTES, reconnaitLaPerte, couvreLeLieu, type Diagnostic } from '../../../plugin-socle/tests/generateur/pertes';
import { egaux } from '../../../plugin-socle/tests/generateur/rendu';
import type { DocumentGenere, Noeud } from '../../../plugin-socle/tests/generateur/types';
export interface ConstatDuDessin { objet: string; chemin: string; calque: string; attendu: unknown; lu: unknown }

interface Unite { proprietaire: any; donnee: any; noeud: Noeud; chemin: string; occurrence: boolean; slots: Map<string, { slot: any; noeud: Noeud; adresse: string[] }> }
const adresseDe = (adresse: string[]) => JSON.stringify(adresse);
const nomDeSlot = (nom: string) => nom.replace(/^[._]/, '').replace(/\s+/g, '').toLowerCase();
const estPublie = (n: Noeud) => n.props.visible !== false || typeof n.props.componentPropertyReferences?.visible === 'string';
const attribuerCle = (cle: string, adresse: string[], prises: Set<string>): string => {
  if (!prises.has(cle)) return cle;
  const prefixe = codeIdentifier([...adresse, cle].join(' '));
  const base = prefixe[0].toLowerCase() + prefixe.slice(1);
  let publique = base; let suffixe = 2;
  while (prises.has(publique)) publique = `${base}${suffixe++}`;
  return publique;
};

/** Rend les constats manquants ou les pertes que le dessin contredit. La 14.0 ne publie pas encore les pièces. */
export function constatsNonCouverts(doc: DocumentGenere, contrat: any): ConstatDuDessin[] {
  if (contrat.meta?.contractVersion !== CONTRACT_VERSION) return [];
  const constats: ConstatDuDessin[] = [];
  const parId = new Map(doc.noeuds.map((n) => [n.id, n]));
  const diagnostics: Diagnostic[] = contrat.meta?.diagnostics ?? [];
  const ajouter = (objet: string, chemin: string, calque: string, attendu: unknown, lu: unknown) => constats.push({ objet, chemin, calque, attendu, lu });
  const descendants = (racine: Noeud): Noeud[] => [racine, ...racine.children.flatMap((id) => parId.has(id) ? descendants(parId.get(id)!) : [])];
  const definition = (n: Noeud): Record<string, any> => {
    const maitre = n.main ? parId.get(n.main) : n;
    const parent = maitre?.parent ? parId.get(maitre.parent) : undefined;
    return { ...(parent?.type === 'COMPONENT_SET' ? parent.props.componentPropertyDefinitions : {}), ...maitre?.props.componentPropertyDefinitions };
  };
  const clesNatives = (n: Noeud, proprietaire: any, exposition = true) => Object.entries(definition(n)).filter(([nom, d]) => {
    const axe = proprietaire.stateModel?.axis;
    return (!exposition || d.type !== 'SLOT') && (!axe || nom !== (proprietaire.figmaVariantLabels?.axes?.[axe] ?? axe));
  }).map(([nom]) => Object.entries<string>(proprietaire.figmaVariantLabels?.axes ?? {}).find(([, label]) => label === nom)?.[0] ?? normalizePropKey(nom));
  const perteDe = (cle: string) => PERTES.find((p) => p.cle === cle)!;
  const couvre = (cle: string, d: Diagnostic, u: Unite, adresse: string[]) => reconnaitLaPerte(perteDe(cle), d)
    && couvreLeLieu(perteDe(cle), d, 'calque', { cheminDuContrat: u.chemin, adresses: { calque: adresse } });
  const exigePerte = (cle: string, objet: string, u: Unite, adresse: string[], detail?: string) => {
    const couvert = diagnostics.some((d) => couvre(cle, d, u, adresse)
      && (!detail || String(d.message).includes(detail)));
    if (!couvert) ajouter(objet, u.chemin, adresseDe(adresse), 'perte ciblée', 'absente');
  };
  const unites: Unite[] = [];
  const ouvrir = (proprietaire: any, donnee: any, chemin: string, occurrence: boolean, attendu?: Noeud): void => {
    const noeud = parId.get(donnee.nodeId);
    if (!noeud || (attendu && noeud.id !== attendu.id)) {
      ajouter('nodeId', chemin, String(donnee.nodeId), attendu?.id ?? 'calque du dessin', noeud?.id ?? 'absent');
      return;
    }
    const vue: any = vueExacteDuVariant(contrat, donnee);
    if (!vue?.structure) return; // La résolution manquante appartient au validateur du kit.
    const u: Unite = { proprietaire, donnee, noeud, chemin, occurrence, slots: new Map() };
    unites.push(u);
    const visiter = (slot: any, n: Noeud, adresse: string[]) => {
      u.slots.set(adresseDe(adresse), { slot, noeud: n, adresse });
      const occupes = new Set<string>();
      for (const enfant of slot.children ?? []) {
        const candidats = n.children.map((id) => parId.get(id)!).filter(Boolean).filter((c) => estPublie(c) && !occupes.has(c.id));
        const cible = candidats.find((c) => enfant.figmaLayer ? c.name === enfant.figmaLayer : nomDeSlot(c.name) === enfant.slot.replace(/-\d+$/, ''));
        if (cible) { occupes.add(cible.id); visiter(enfant, cible, [...adresse, enfant.slot]); }
      }
    };
    visiter(vue.structure, noeud, []);
    for (const [rang, r] of (donnee.pieces ?? []).entries()) {
      const place = u.slots.get(adresseDe(r.slotPath));
      if (!place || place.noeud.type !== 'INSTANCE') {
        ajouter('nodeId', `${chemin}.pieces[${rang}]`, String(r.nodeId), 'instance au slot publié', 'absente');
        continue;
      }
      const piece = contrat.pieces?.[place.slot.piece];
      if (piece) ouvrir(piece, r, `${chemin}.pieces[${rang}]`, true, place.noeud);
    }
  };
  for (const [prefixe, proprietaire] of [['', contrat], ...Object.entries<any>(contrat.pieces ?? {}).map(([cle, p]) => [`pieces.${cle}.`, p])] as [string, any][]) {
    const racine = parId.get(prefixe ? proprietaire.nodeId : doc.selection[0]);
    for (const [i, v] of (proprietaire.variants ?? []).entries()) {
      const attendu = racine?.type === 'COMPONENT_SET' ? racine.children.map((id) => parId.get(id)!).find((n) => n?.id === v.nodeId) : racine;
      if (!attendu) ajouter('nodeId', `${prefixe}variants[${i}]`, v.nodeId, 'variante du propriétaire', 'étrangère');
      else ouvrir(proprietaire, v, `${prefixe}variants[${i}]`, false, attendu);
    }
  }

  const cheminDeNoms = (racine: Noeud, cible: Noeud): string[] => {
    const chemin: string[] = []; let x: Noeud | undefined = cible;
    while (x && x.id !== racine.id) { chemin.unshift(x.name); x = x.parent ? parId.get(x.parent) : undefined; }
    return chemin;
  };
  const parNoms = (racine: Noeud | undefined, chemin: string[]): Noeud | undefined => {
    let cible = racine;
    for (const nom of chemin) {
      const candidats = cible?.children.map((id) => parId.get(id)!).filter((n) => estPublie(n) && n.name === nom) ?? [];
      if (candidats.length !== 1) return undefined;
      cible = candidats[0];
    }
    return cible;
  };
  const exposees = (n: Noeud): Noeud[] => {
    const references = new Set((n.props.exposedInstances ?? []).map((r: any) => r.ref));
    const visiter = (x: Noeud): Noeud[] => !estPublie(x) ? [] : x.id !== n.id && x.type === 'INSTANCE'
      ? x.props.isExposedInstance || references.has(x.id) ? [x] : []
      : x.children.flatMap((id) => visiter(parId.get(id)!));
    return visiter(n);
  };
  const proprietaireDuDessin = (n: Noeud) => {
    const source = n.main ? parId.get(n.main) : n;
    return Object.values<any>(contrat.pieces ?? {}).find((p) => p.nodeId === source?.id || p.nodeId === source?.parent) ?? {};
  };
  const surfaceDuDessin = (n: Noeud, proprietaire: any, pile = new Set<string>()): string[] => {
    const identite = n.main ?? n.id;
    if (pile.has(identite)) return [];
    const prises = new Set(clesNatives(n, proprietaire));
    for (const instance of exposees(n)) {
      const chemin: string[] = []; let enfant: Noeud | undefined = instance;
      while (enfant && enfant.id !== n.id) {
        const parent: Noeud | undefined = enfant.parent ? parId.get(enfant.parent) : undefined;
        const freres = parent?.children.map((id) => parId.get(id)!).filter((x) => estPublie(x) && x.name === enfant!.name) ?? [];
        const rang = freres.findIndex((x) => x.id === enfant!.id);
        chemin.unshift(`${nomDeSlot(enfant.name)}${rang > 0 ? `-${rang + 1}` : ''}`);
        enfant = parent;
      }
      for (const cle of surfaceDuDessin(instance, proprietaireDuDessin(instance), new Set([...pile, identite]))) {
        prises.add(attribuerCle(cle, chemin, prises));
      }
    }
    return [...prises];
  };

  // Les clés propres précèdent les sources, puis chaque instance suit l'ordre de sa vue publiée.
  const dejaVus = new Map<any, Map<string, string>>();
  for (const u of unites.filter((u) => !u.occurrence)) {
    const propres = clesNatives(u.noeud, u.proprietaire, false);
    const attribuees = dejaVus.get(u.proprietaire) ?? new Map<string, string>();
    dejaVus.set(u.proprietaire, attribuees);
    const prises = new Set([...propres, ...attribuees.values()]);
    const cheminProps = u.chemin.replace(/variants\[\d+\]$/, 'props');
    for (const cle of propres) if (u.proprietaire.props?.[cle]?.source) ajouter('collision-prop-propre', `${cheminProps}.${cle}`, u.noeud.id, 'prop propre sans source', u.proprietaire.props[cle].source);
    for (const { slot, noeud, adresse } of u.slots.values()) {
      if (noeud.type !== 'INSTANCE' || !(noeud.props.isExposedInstance || (u.noeud.props.exposedInstances ?? []).some((r: any) => r.ref === noeud.id))) continue;
      const cible = contrat.pieces?.[slot.piece];
      if (!cible) continue;
      const cles = surfaceDuDessin(noeud, cible);
      for (const cle of cles) {
        if (cle === cible.stateModel?.axis || cible.props?.[cle]?.type === 'slot') continue;
        const identite = `${adresseDe(adresse)}.${cle}`;
        let publique = attribuees.get(identite);
        if (!publique) {
          publique = attribuerCle(cle, adresse, prises);
          attribuees.set(identite, publique); prises.add(publique);
        }
        const attendue = { slotPath: adresse, prop: cle };
        const lue = u.proprietaire.props?.[publique]?.source;
        if (!egaux(attendue, lue)) ajouter('prop-exposee', `${cheminProps}.${publique}`, noeud.id, attendue, lue);
        for (const [nom, d] of Object.entries<any>(definition(noeud))) {
          if (normalizePropKey(nom) !== cle || d.type !== 'INSTANCE_SWAP') continue;
          for (const preferee of d.preferredValues ?? []) {
            const piece = doc.noeuds.find((n) => n.props.key === preferee.key && /^[._]/.test(n.name));
            if (piece && !diagnostics.some((diag) => diag.contractPath === `${cheminProps}.${publique}` && reconnaitLaPerte(perteDe('echange-vers-une-piece'), diag) && String(diag.message).includes(piece.name))) {
              ajouter('INSTANCE_SWAP', `${cheminProps}.${publique}`, noeud.id, `perte vers ${piece.name}`, 'absente');
            }
          }
        }
      }
    }
  }

  const contientCollection = (n: Noeud, collection: string): boolean => {
    // FORME-CONTRAT-15 §2.14 : le mode forcé compte quand la résolution d'une variable liée sous le calque traverse la collection forcée,
    // directement ou par la chaîne d'alias de sa valeur dans le mode du calque (le mode forcé de `n` remplace celui de la collection).
    const forces = n.props.explicitVariableModes ?? {};
    const lire = (v: any, liees: string[]) => {
      if (!v || typeof v !== 'object') return;
      if (v.type === 'VARIABLE_ALIAS' && typeof v.id === 'string') liees.push(v.id);
      else for (const [cle, valeur] of Object.entries(v)) if (!['overrides', 'explicitVariableModes', 'resolvedVariableModes'].includes(cle)) lire(valeur, liees);
    };
    for (const x of descendants(n)) {
      const liees: string[] = [];
      lire(x.props, liees);
      for (const id of [x.props.textStyleId, x.props.fillStyleId, x.props.strokeStyleId, x.props.effectStyleId]) lire(doc.styles.find((s) => s.id === id)?.props, liees);
      const modes = { ...(x.props.resolvedVariableModes ?? {}), ...forces };
      const vues = new Set<string>();
      while (liees.length) {
        const id = liees.pop()!;
        if (vues.has(id)) continue;
        vues.add(id);
        const variable = doc.variables.find((v) => v.id === id);
        if (!variable) continue;
        if (variable.variableCollectionId === collection) return true;
        const mode = modes[variable.variableCollectionId] ?? doc.collections.find((c) => c.id === variable.variableCollectionId)?.defaultModeId;
        lire(variable.valuesByMode[mode], liees);
      }
    }
    return false;
  };
  for (const u of unites) {
    let modeEfficace = false;
    const internes = new Set([...u.slots.values()].filter((s) => s.slot.piece && s.noeud.id !== u.noeud.id).map((s) => s.noeud.id));
    const propres = (n: Noeud): Noeud[] => internes.has(n.id) ? [] : [n, ...n.children.flatMap((id) => parId.has(id) ? propres(parId.get(id)!) : [])];
    for (const n of propres(u.noeud)) {
      for (const collection of Object.keys(n.props.explicitVariableModes ?? {})) {
        let efficace = contientCollection(n, collection);
        if (!efficace && u.occurrence) {
          // L'état reste atteignable même quand la pièce n'est pas exposée.
          const source = parId.get(u.noeud.main!);
          const axes = new Set([u.proprietaire.stateModel?.axis, ...(u.noeud.props.isExposedInstance ? Object.keys(u.proprietaire.props ?? {}).filter((k) => u.proprietaire.props[k].type === 'enum') : [])].filter(Boolean).map((a) => u.proprietaire.figmaVariantLabels?.axes?.[a] ?? a));
          efficace = (u.proprietaire.variants ?? []).some((v: any) => {
            const candidat = parId.get(v.nodeId);
            const cadre = candidat && parNoms(candidat, cheminDeNoms(u.noeud, n));
            return cadre && Object.entries(candidat.props.variantProperties ?? {}).every(([axe, valeur]) => axes.has(axe) || source?.props.variantProperties?.[axe] === valeur) && contientCollection(cadre, collection);
          });
        }
        modeEfficace ||= efficace;
        // La perte se publie au chemin du calque qui force le mode, `[]` quand c'est l'unité elle-même.
        if (efficace) exigePerte('modes', 'explicitVariableModes', u, [...u.slots.values()].find((s) => s.noeud.id === n.id)?.adresse ?? []);
      }
      if (u.occurrence && n.type === 'SLOT' && n.children.length) exigePerte('slot-rempli', 'SLOT', u, [], n.name);
    }
    if (!modeEfficace && diagnostics.some((d) => d.contractPath === u.chemin && reconnaitLaPerte(perteDe('modes'), d))) ajouter('explicitVariableModes', u.chemin, u.noeud.id, 'aucune perte de mode inerte', 'perte publiée');
    for (const { noeud, adresse } of u.slots.values()) {
      if (!(noeud.props.strokes ?? []).some((p: any) => p.visible !== false)) continue;
      const largeur = noeud.props.strokeWeight;
      if (!(typeof largeur === 'number' && largeur > 0) || noeud.props.boundVariables?.strokeWeight) continue;
      if (!u.occurrence) exigePerte('contour', 'strokeWeight', u, adresse);
      else {
        const maitre = parId.get(u.noeud.main!);
        const original = parNoms(maitre, cheminDeNoms(u.noeud, noeud));
        const identique = original && original.props.strokes?.some((p: any) => p.visible !== false) && !original.props.boundVariables?.strokeWeight && original.props.strokeWeight === largeur;
        if (!identique) exigePerte('contour', 'strokeWeight', u, adresse);
        else if (diagnostics.some((d) => couvre('contour', d, u, adresse))) ajouter('strokeWeight', u.chemin, noeud.id, 'aucune perte de contour inchangé', 'perte publiée');
      }
    }
  }
  return constats;
}
