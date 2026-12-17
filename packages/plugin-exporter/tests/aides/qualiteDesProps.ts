/** Le juge des définitions Figma et des arguments publics. Il ne lit que le dessin, la forme publiée et les lecteurs du kit. */
import { contratDeLaPiece, vueExacteDuVariant } from '@ucm-kit/core/lecteurs';
import { calqueDe, poserUnePropriete } from '../../../plugin-socle/tests/generateur/capacites';
import { comparer, type Ecart } from '../../../plugin-socle/tests/generateur/comparateur';
import { adressesDesOccurrences, renduLu } from '../../../plugin-socle/tests/generateur/lecture';
import { egaux, identiteDe, jetonDeVariable, nomAvecRang, type RenduNormalise } from '../../../plugin-socle/tests/generateur/rendu';
import type { DocumentGenere, Noeud } from '../../../plugin-socle/tests/generateur/types';
import { renduAttendu } from '../../../plugin-socle/tests/generateur/verite';
import { doubleDuDocument } from '../../../plugin-socle/tests/generateur/double';

const cleNative = (nom: string) => nom.split('#')[0].replace(/[-_\s]+(.)/g, (_, c: string) => c.toUpperCase()).replace(/^./, c => c.toLowerCase());
const types: Record<string, string> = { VARIANT: 'enum', BOOLEAN: 'boolean', TEXT: 'string', INSTANCE_SWAP: 'instance-swap', SLOT: 'slot' };
const proprietaires = (contrat: any): [string, any][] => [['', contrat], ...Object.keys(contrat.pieces ?? {}).map((cle): [string, any] => [`pieces.${cle}.`, contratDeLaPiece(contrat, cle)])];

/** Le nom lisible d'un composant du dessin, ou de son jeu pour une variante. */
function nomDuComposant(doc: DocumentGenere, noeud: Noeud | undefined): string | undefined {
  if (!noeud || !['COMPONENT', 'COMPONENT_SET'].includes(noeud.type)) return undefined;
  const parent = doc.noeuds.find((n) => n.id === noeud.parent);
  return parent?.type === 'COMPONENT_SET' ? parent.name : noeud.name;
}

/** D2, fichier libre. Une couleur de maître remplacée dans chaque occurrence atteignable ne fait pas partie du dessin contractuel. */
function sansLesApercus(doc: DocumentGenere, proprietaire: any, variant: string, rendu: RenduNormalise): RenduNormalise {
  const tous: Noeud[] = [];
  const relever = (id: string) => { const n = calqueDe(doc, id); tous.push(n); for (const enfant of n.children) relever(enfant); };
  for (const id of calqueDe(doc, doc.selection[0]).children) relever(id);
  const maitre = calqueDe(doc, variant);
  const poses = tous.filter(n => n.main && (n.main === proprietaire.nodeId || calqueDe(doc, n.main).parent === proprietaire.nodeId)).filter(n => {
    const citee = calqueDe(doc, n.main!);
    return Object.entries(maitre.props.variantProperties ?? {}).every(([axe, valeur]) => /^(state|states|état|etat)$/i.test(axe) || n.props.isExposedInstance || egaux(citee.props.variantProperties?.[axe], valeur));
  });
  if (!poses.length) return rendu;
  const trouver = (racine: Noeud, chemin: { nom: string; rang: number }[]): Noeud | undefined => {
    let n: Noeud | undefined = racine;
    for (const { nom, rang } of chemin) n = n?.children.map(id => calqueDe(doc, id)).filter(n => n.name === nom)[rang];
    return n;
  };
  const visiter = (n: Noeud, chemin: { nom: string; rang: number }[]) => {
    const identite = identiteDe(chemin.map(x => `${x.nom}#${x.rang}`));
    const calque = rendu.calques[identite];
    if (calque?.couleurs) {
      const retirees = new Set<string>();
      for (const peinture of n.props.fills ?? []) {
        const id = peinture.boundVariables?.color?.id;
        if (!id) continue;
        const remplacee = poses.every(pose => {
          const citee = trouver(calqueDe(doc, pose.main!), chemin);
          const placee = trouver(pose, chemin);
          const liens = (n: Noeud) => (n.props.fills ?? []).filter((p: any) => p.visible !== false && p.opacity !== 0).map((p: any) => p.boundVariables?.color?.id);
          return citee && placee && !egaux(liens(citee), liens(placee));
        });
        const variable = doc.variables.find(v => v.id === id);
        const collection = variable && doc.collections.find(c => c.id === variable.variableCollectionId);
        if (remplacee && variable && collection) retirees.add(jetonDeVariable(collection.name, variable.name));
      }
      const couleurs = calque.couleurs.filter(c => !retirees.has(c));
      if (couleurs.length) calque.couleurs = couleurs;
      else delete calque.couleurs;
    }
    const rangs = new Map<string, number>();
    for (const id of n.children) {
      const enfant = calqueDe(doc, id);
      const rang = rangs.get(enfant.name) ?? 0;
      rangs.set(enfant.name, rang + 1);
      visiter(enfant, [...chemin, { nom: enfant.name, rang }]);
    }
  };
  visiter(maitre, []);
  return rendu;
}

function definitions(doc: DocumentGenere, noeud: Noeud): Record<string, any> {
  const maitre = noeud.main ? calqueDe(doc, noeud.main) : noeud;
  const parent = doc.noeuds.find(n => n.id === maitre.parent);
  return (parent?.type === 'COMPONENT_SET' ? parent : maitre).props.componentPropertyDefinitions ?? {};
}

function nomNatif(proprietaire: any, cle: string): string {
  return proprietaire.props?.[cle]?.figmaName ?? proprietaire.figmaVariantLabels?.axes?.[cle] ?? cle;
}

/** Retrouve une source dans le dessin par les noms publiés, sans utiliser les liaisons que le juge évalue. */
function cible(doc: DocumentGenere, proprietaire: any, variant: any, cle: string): { noeud: Noeud; nom: string; definition: any; prop: any; proprietaire: any } | undefined {
  let noeud = doc.noeuds.find(n => n.id === variant.nodeId);
  if (!noeud) return undefined;
  const prop = proprietaire.props?.[cle];
  if (prop?.source) {
    let slot = (vueExacteDuVariant(proprietaire, variant) as any)?.structure;
    for (const segment of prop.source.slotPath) {
      const freres = slot?.children ?? [];
      slot = freres.find((s: any) => s.slot === segment);
      const enfants: Noeud[] = noeud!.children.map(id => calqueDe(doc, id));
      const candidats = enfants.filter(n => n.name === slot?.figmaLayer);
      const rang = freres.filter((s: any) => s.figmaLayer === slot?.figmaLayer).indexOf(slot);
      if (!candidats[rang]) return undefined;
      noeud = candidats[rang];
    }
    if (slot?.composes) {
      const nom = Object.keys(definitions(doc, noeud)).find(n => cleNative(n) === prop.source.prop);
      return nom ? { noeud, nom, definition: definitions(doc, noeud)[nom], prop, proprietaire } : undefined;
    }
    const piece = slot?.piece && contratDeLaPiece(proprietaire, slot.piece);
    if (!piece || !noeud.main) return undefined;
    const suite = cible(doc, piece, { nodeId: noeud.main, view: piece.variants.find((v: any) => v.nodeId === noeud!.main)?.view }, prop.source.prop);
    if (!suite) return undefined;
    // La source intérieure se cherche sur le dessin posé, dont les identifiants sont ceux de la copie d'instance.
    const maitre = calqueDe(doc, noeud.main);
    const chemin: string[] = [];
    for (let x = suite.noeud; x.id !== maitre.id;) {
      chemin.unshift(x.name);
      if (!x.parent) return undefined;
      x = calqueDe(doc, x.parent);
    }
    for (const nom of chemin) {
      const enfants: Noeud[] = noeud!.children.map(id => calqueDe(doc, id)).filter(n => n.name === nom);
      if (enfants.length !== 1) return undefined;
      noeud = enfants[0];
    }
    return noeud ? { ...suite, noeud } : undefined;
  }
  const nom = Object.keys(definitions(doc, noeud)).find(n => n.split('#')[0] === nomNatif(proprietaire, cle) || cleNative(n) === cle);
  return nom ? { noeud, nom, definition: definitions(doc, noeud)[nom], prop, proprietaire } : undefined;
}

/** Compare les métadonnées natives et la surface propre de chaque propriétaire. Les sources sont jugées aussi par les lois du dessin. */
export function ecartsDesDefinitions(doc: DocumentGenere, contrat: any): Ecart[] {
  const ecarts: Ecart[] = [];
  const ajouter = (lieu: string, attendu: unknown, lu: unknown) => { if (!egaux(attendu, lu)) ecarts.push({ variant: lieu, identite: '(API)', champ: 'calque', attendu, lu, normatif: true }); };
  for (const [prefixe, p] of proprietaires(contrat)) {
    const racine = calqueDe(doc, prefixe ? p.nodeId : doc.selection[0]);
    for (const [nom, d] of Object.entries<any>(definitions(doc, racine))) {
      if (d.type === 'VARIANT' && /^(state|states|état|etat)$/i.test(nom)) continue;
      const cle = Object.keys(p.props ?? {}).find(k => !p.props[k].source && (nomNatif(p, k) === nom.split('#')[0] || cleNative(nom) === k)) ?? cleNative(nom);
      ajouter(`${prefixe}props.${cle}.type`, types[d.type], p.props?.[cle]?.type);
    }
    for (const [cle, prop] of Object.entries<any>(p.props ?? {})) {
      const terminal = p.variants.map((v: any) => cible(doc, p, v, cle)).find(Boolean);
      if (!terminal) {
        const synthetique = prop.type === 'icon' || cle === 'disabled' && Object.values<any>(p.figmaVariantLabels?.values ?? {}).some(valeurs => Object.values(valeurs).some(v => /^disabled?$/i.test(String(v))));
        if (!synthetique) ajouter(`${prefixe}props.${cle}`, 'définition Figma', 'absente');
        continue;
      }
      const { definition: d, proprietaire: origine } = terminal;
      ajouter(`${prefixe}props.${cle}.type`, types[d.type], prop.type);
      if (d.type === 'VARIANT') {
        const valeurs = prop.values?.map((v: string) => origine.figmaVariantLabels?.values?.[terminal.prop === prop ? cle : prop.source?.prop]?.[v] ?? v);
        ajouter(`${prefixe}props.${cle}.values`, [...(d.variantOptions ?? [])].map(String).sort(), valeurs?.map(String).sort());
      } else {
        const defaut = d.type === 'INSTANCE_SWAP' ? nomDuComposant(doc, doc.noeuds.find(n => n.id === d.defaultValue)) : d.defaultValue;
        ajouter(`${prefixe}props.${cle}.default`, defaut, prop.default);
        const preferees = d.preferredValues?.map((valeur: any) => {
          const name = nomDuComposant(doc, doc.noeuds.find((n) => n.props.key === valeur.key));
          return { ...valeur, ...(name === undefined ? {} : { name }) };
        });
        // Forme 15.1 : seules les valeurs nommées se publient, et le compte dit combien le contrat en omet.
        const nommees = preferees?.filter((valeur: any) => valeur.name !== undefined);
        const omises = (preferees?.length ?? 0) - (nommees?.length ?? 0);
        ajouter(`${prefixe}props.${cle}.preferredValues`, nommees?.length ? nommees : undefined, prop.preferredValues);
        ajouter(`${prefixe}props.${cle}.preferredValuesOmitted`, omises > 0 ? omises : undefined, prop.preferredValuesOmitted);
      }
    }
  }
  return ecarts;
}

/** Un jeu préféré se pose par son defaultVariant, avec le nom public du jeu. */
export function argumentsDesChoixPreferes(doc: DocumentGenere, preferees: { type: string; key: string }[]): { argument: string; native: string }[] {
  let double: ReturnType<typeof doubleDuDocument> | undefined;
  return preferees.flatMap(v => {
    const n = doc.noeuds.find(n => n.props.key === v.key && n.type === v.type);
    if (!n) return [];
    const composant = n.type === 'COMPONENT_SET' ? (double ??= doubleDuDocument(doc)).calque(n.id).defaultVariant : n.type === 'COMPONENT' ? n : undefined;
    const argument = nomDuComposant(doc, n);
    return composant && argument ? [{ argument, native: composant.id }] : [];
  });
}

/** Chaque argument admis est posé dans un nouveau dessin. Le rendu du kit doit suivre les champs que la propriété commande. */
export function ecartsDesArguments(doc: DocumentGenere, contrat: any): Ecart[] {
  const ecarts: Ecart[] = [];
  for (const [prefixe, p] of proprietaires(contrat)) for (const variant of p.variants) for (const [cle, prop] of Object.entries<any>(p.props ?? {})) {
    const terminal = cible(doc, p, variant, cle);
    if (!terminal) continue;
    const { definition: d } = terminal;
    const valeurs: { argument: string | boolean; native: string | boolean }[] = d.type === 'BOOLEAN' ? [false, true].map(v => ({ argument: v, native: v }))
      : d.type === 'TEXT' ? [{ argument: 'Texte du juge', native: 'Texte du juge' }]
      : d.type === 'VARIANT' ? (prop.values ?? []).map((v: string) => ({ argument: v, native: terminal.proprietaire.figmaVariantLabels?.values?.[terminal.prop === prop ? cle : prop.source?.prop]?.[v] ?? d.variantOptions.find((n: string) => n.toLowerCase() === v) ?? v }))
      : d.type === 'INSTANCE_SWAP' ? argumentsDesChoixPreferes(doc, d.preferredValues ?? []) : [];
    for (const valeur of valeurs) {
      const dessin = structuredClone(doc);
      const ciblePosee = calqueDe(dessin, terminal.noeud.id);
      let selection = variant;
      let occurrenceDemandee: { adresse: string[]; coordonnees: Record<string, string> } | undefined;
      if (d.type === 'VARIANT') {
        const maitre = ciblePosee.main ? calqueDe(dessin, ciblePosee.main) : ciblePosee;
        const coordonnees = { ...maitre.props.variantProperties, [terminal.nom]: valeur.native };
        const candidates = dessin.noeuds.filter(n => n.type === 'COMPONENT' && n.parent === maitre.parent && egaux(n.props.variantProperties, coordonnees));
        if (candidates.length !== 1) continue;
        if (ciblePosee.type === 'INSTANCE') {
          const adresse: string[] = [];
          for (let x = ciblePosee; x.id !== variant.nodeId;) {
            if (!x.parent) throw new Error(`source ${ciblePosee.id} hors du variant ${variant.nodeId}, prop ${cle}`);
            const parent = calqueDe(dessin, x.parent);
            const freres = parent.children.map(id => calqueDe(dessin, id)).filter(n => n.name === x.name && (n.props.visible !== false || n.props.componentPropertyReferences?.visible));
            adresse.unshift(`${x.name}#${freres.indexOf(x)}`);
            x = parent;
          }
          occurrenceDemandee = { adresse, coordonnees: { [terminal.nom]: String(valeur.native) } };
        }
        else selection = p.variants.find((v: any) => v.nodeId === candidates[0].id);
        if (!selection) continue;
      } else {
        ciblePosee.props.componentProperties ??= {};
        ciblePosee.props.componentProperties[terminal.nom] ??= { type: d.type, value: d.defaultValue };
        poserUnePropriete(dessin, ciblePosee.id, terminal.nom, valeur.native);
      }
      const pertes = (contrat.meta?.diagnostics ?? []).map((x: any) => ({ ...x, contractPath: prefixe && x.contractPath?.startsWith(prefixe) ? x.contractPath.slice(prefixe.length) : x.contractPath }));
      const options = { piecesEnFeuilles: true, valeurs: { [cle]: valeur.argument } };
      // §2.11 : la perte d’une valeur préférée interne couvre seulement le dessin que sa liaison native remplace.
      const choixPerdu = d.type === 'INSTANCE_SWAP' && pertes.some((x: any) => x.code === 'UCM_PORTABLE_PROJECTION_WARNING'
        && x.contractPath === `props.${cle}` && x.message.includes(`« ${valeur.argument} »`) && /composant interne/.test(x.message));
      const comparerArgument = (attendue: RenduNormalise, lue: RenduNormalise, occurrence?: { adresse: string[] }) => {
        if (!choixPerdu) return comparer(attendue, lue, pertes);
        let racine = calqueDe(dessin, selection.nodeId);
        for (const segment of occurrence?.adresse ?? []) {
          const coupure = segment.lastIndexOf('#');
          const candidats = racine.children.map(id => calqueDe(dessin, id)).filter(n => n.name === segment.slice(0, coupure));
          racine = candidats[Number(segment.slice(coupure + 1))];
        }
        const cibles: string[] = [];
        const visiter = (n: Noeud, chemin: string[], dansLaSource: boolean) => {
          dansLaSource ||= n.id === ciblePosee.id;
          if (dansLaSource && n.props.componentPropertyReferences?.mainComponent === terminal.nom) cibles.push(identiteDe(chemin));
          const vus = new Map<string, number>();
          for (const id of n.children) {
            const enfant = calqueDe(dessin, id);
            if (enfant.props.visible === false && !enfant.props.componentPropertyReferences?.visible) continue;
            visiter(enfant, [...chemin, nomAvecRang(enfant.name, vus)], dansLaSource);
          }
        };
        visiter(racine, [], racine.id === ciblePosee.id);
        return comparer(attendue, lue, pertes).filter(e => !cibles.some(cible => e.identite === cible || e.identite.startsWith(`${cible} › `)));
      };
      const juger = (occurrence?: { adresse: string[]; coordonnees?: Record<string, string> }) => {
        const brut = renduAttendu(dessin, { variant: selection.nodeId, occurrence });
        const attendue = prefixe && !occurrence ? sansLesApercus(doc, p, selection.nodeId, brut) : brut;
        const lue = renduLu(p, selection.nodeId, occurrence, options);
        ecarts.push(...comparerArgument(attendue, lue, occurrence).map(e => ({ ...e, variant: `${prefixe}${variant.nodeId}(${cle}=${JSON.stringify(valeur.argument)})` })));
      };
      if (occurrenceDemandee) {
        const attendue = renduAttendu(dessin, { variant: selection.nodeId, occurrence: occurrenceDemandee });
        const lue = renduLu(p, selection.nodeId, { adresse: occurrenceDemandee.adresse }, options);
        ecarts.push(...comparer(attendue, lue, pertes).map(e => ({ ...e, variant: `${prefixe}${variant.nodeId}(${cle}=${JSON.stringify(valeur.argument)})` })));
      } else {
        juger();
        for (const adresse of adressesDesOccurrences(p, selection.nodeId)) juger({ adresse });
      }
    }
  }
  return ecarts;
}
