// Définit les unités d'audit et construit la carte de leurs fichiers. Un fichier qu'aucun motif ne prend rejoint l'unité la plus proche.
// Usage `node carte-definition.mjs [dossier du dépôt]`, par défaut le clone s'il existe, sinon ce dépôt.
// Motifs d'une unité : « dossier/ » prend tout le dossier, « dossier/* » ses seuls fichiers directs,
// « dossier/nom » un fichier par son nom sans extension. `reste` prend les fichiers encore libres d'un dossier, `resteDirect` ceux de ses fichiers directs.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

import { DEPOT as TOOLKIT, ETAT, CLONE } from './lib/chemins.mjs';
import { ecrireJsonAtomique } from './lib/etat.mjs';
import { dansLePerimetre, sansLogique, uniteDuNouveau, uniteDuPaquetNouveau } from './lib/carte.mjs';

const P = 'packages/';
const SOC = `${P}plugin-socle/src/composant/contract/`;
const EXP = `${P}plugin-exporter/`;
const INV_EXP = (...n) => n.map((x) => `${EXP}invariants/${x}.md`);
const FORMAT = 'docs/format/FORMAT.md';
const SPEC_EXP = `${EXP}SPEC.md`;
const SPEC_ARCH = `${P}plugin-architect/SPEC.md`;
const avec = (dossier, ...noms) => noms.map((n) => dossier + n);

export const UNITES = [
  // Niveau 1 : ce qui sort faux sans alerte ou détruit des données.
  { id: 'contrat-liaisons-couleurs', niveau: 1, promesse: "Le contrat publie pour chaque calque et chaque variant le token de couleur réellement lié dans Figma, y compris par mode forcé.",
    fichiers: avec(SOC, 'nodeBindings', 'colorKeys', 'jugementDesCouleurs', 'propertyBindings', 'extractVariantTokens', 'extractSlotTokens', 'modesForces', 'elideNeutrals', 'opacitesDesVariables'),
    references: [FORMAT, SPEC_EXP, ...INV_EXP('couleurs', 'tokens-et-variables')] },
  { id: 'contrat-layout-typographie', niveau: 1, promesse: "Le contrat publie la disposition, les tailles, les effets et la typographie de chaque variant tels que Figma les rend.",
    fichiers: avec(SOC, 'extractLayout', 'flexLayout', 'layoutNodes', 'mesure', 'extractSizes', 'textRendering', 'extractVariantTypography', 'effectStyles', 'decoupage', 'ombresNonDessinees'),
    references: [FORMAT, SPEC_EXP, ...INV_EXP('layout', 'grilles')] },
  { id: 'contrat-structure-slots', niveau: 1, promesse: "Le contrat publie l'arbre du composant, ses slots, leurs relations et ses composants imbriqués sans perte ni doublon.",
    fichiers: avec(SOC, 'componentTree', 'structureTree', 'extractStructure', 'slotNames', 'slotRelations', 'exportableNodes', 'imbriques', 'composedComponents', 'semantics'),
    references: [FORMAT, SPEC_EXP, ...INV_EXP('arbre-des-slots', 'composition')] },
  { id: 'contrat-proprietes-variants', niveau: 1, promesse: "Le contrat publie les propriétés, les variants, les valeurs par défaut et les règles du composant, et signale ce qu'il ne sait pas lire.",
    fichiers: avec(SOC, 'propertySurface', 'compactVariants', 'mergeBooleanDescriptions', 'mergeEnumDefaults', 'mergeIconRules', 'mergePropDescriptions', 'extractRules', 'rulesModel', 'parsers', 'unsupportedProperties'),
    references: [FORMAT, SPEC_EXP, ...INV_EXP('portee-du-contrat')] },
  { id: 'contrat-pieces-et-echantillons', niveau: 1, promesse: "Le contrat publie les pièces internes, leurs icônes et les échantillons de rendu sans perdre une pièce ni la confondre avec une autre.",
    fichiers: avec(SOC, 'assemblageDesPieces', 'echantillonsDesPieces', 'pertesDesPieces', 'proprietesDesPieces', 'renvoisDesPieces', 'iconesDesDependances', 'extractIconLayers', 'famillesDePoint', 'extractSamples', 'proprietesDeLInstance'),
    references: [FORMAT, SPEC_EXP, ...INV_EXP('echantillon', 'composition')] },
  { id: 'contrat-assemblage-publication', niveau: 1, promesse: "L'export assemble un contrat complet dans sa portée, sérialisé de façon stable, et refuse de publier un contrat incomplet.",
    fichiers: [...avec(SOC, 'exportComponent', 'publication', 'refusDePublication', 'nomDuContrat', 'serializeJson', 'budget', 'localisation', 'porteeDAnalyse', 'cleDUnConstatDuMoteur'), `${P}plugin-socle/src/composant/template/`],
    references: [FORMAT, SPEC_EXP, ...INV_EXP('portee-du-contrat', 'diagnostics')] },
  { id: 'analyse-du-composant-socle', niveau: 1, promesse: "La session d'analyse lit tout le composant dans Figma, invalide ce qui a changé et rend un résultat complet ou dit ce qui manque.",
    fichiers: [`${P}plugin-socle/src/composant/analyse/`, `${P}plugin-socle/src/composant/*`],
    references: [SPEC_EXP, ...INV_EXP('portee-du-contrat')] },
  { id: 'format-du-contrat', niveau: 1, promesse: "Les types, le schéma et les noms publiés du format restent ceux que FORMAT.md décrit et que les versions précédentes publiaient.",
    fichiers: [`${P}kit/src/format/`, ...avec(`${P}kit/src/lecteurs/`, 'schema-contrat', 'version-contrat', 'references-token', 'typography-token-types')],
    references: [FORMAT, 'docs/format/CHANGELOG-FORMAT.md', `${P}kit/invariants/versionnage.md`] },
  { id: 'validation-du-contrat', niveau: 1, promesse: "Le lecteur du kit accepte tout contrat conforme et refuse tout contrat qui ne l'est pas, avec un diagnostic juste.",
    fichiers: avec(`${P}kit/src/lecteurs/`, 'validation-contrat', 'validation-echantillons', 'validation-graphe-contrats', 'trouver-contrats', 'variant-views', 'implementation'),
    references: [FORMAT, `${P}kit/invariants/corpus-de-test.md`] },
  { id: 'tokens-dtcg-du-kit', niveau: 1, promesse: "Le kit lit et compare les tokens DTCG publiés, par mode, sans perdre ni inventer une valeur.",
    fichiers: [...avec(`${P}kit/src/lecteurs/`, 'tokens-dtcg', 'modes-tokens', 'sorties-tokens', 'comparaison-dtcg', 'valeurs-de-sortie', 'fichiers-de-sortie'), `${P}kit/src/controles/projection-dtcg`],
    references: [FORMAT, ...INV_EXP('tokens-et-variables')] },
  { id: 'noms-et-protocoles', niveau: 1, promesse: "Les noms publiés, les emplois et les protocoles partagés (sceau, empreinte, forges, palettes) sont calculés de la même façon par chaque lecteur.",
    fichiers: [`${P}kit/src/nommage/`, `${P}kit/src/protocoles/`, `${P}kit/src/emplois/`, `${P}plugin-socle/src/sceau/`],
    references: [FORMAT, `${P}kit/invariants/referentiel.md`] },
  { id: 'exporter-tokens-calcul', niveau: 1, promesse: "L'Exporter traduit chaque variable et chaque style Figma en token DTCG juste, pour chaque mode.",
    fichiers: avec(`${EXP}src/tokens/`, 'exportTokens', 'collections', 'familles', 'graisses', 'mesure', 'mouvement', 'stylesComposes', 'contenuConstruit'),
    references: [FORMAT, SPEC_EXP, ...INV_EXP('tokens-et-variables')] },
  { id: 'exporter-tokens-changements', niveau: 1, promesse: "L'Exporter montre au designer les changements exacts de tokens par rapport à la version publiée et publie seulement ce qui est choisi.",
    fichiers: [...avec(`${EXP}src/tokens/`, 'baseDesChangements', 'changements', 'choix', 'contratsCitantLesTokens', 'garde', 'instantane', 'rangement', 'sorties', 'vueDuChoix'),
      ...avec(`${EXP}src/ui/`, 'calculDesTokens', 'calculDesTokensAtelier', 'calculDesTokensEcran', 'calculDesTokensRemplacement', 'calculDesTokensWorker')],
    references: [SPEC_EXP, ...INV_EXP('tokens-et-variables')] },
  { id: 'exporter-publication-forges', niveau: 1, promesse: "L'Exporter ouvre une demande de fusion par artefact sur GitHub ou GitLab, sans perdre de fichier, sans fusionner, et garde un téléchargement local en cas d'erreur.",
    fichiers: [`${EXP}src/forges/`, ...avec(`${EXP}src/`, 'depot', 'connexion', 'config', 'base64', 'sceau', 'cible')],
    references: [SPEC_EXP, ...INV_EXP('ecriture-dans-le-document')] },
  { id: 'exporter-orchestration', niveau: 1, promesse: "Le code de l'Exporter dans Figma lit la sélection, prépare l'export et échange avec l'interface sans écrire dans le document hors de ce que la spec autorise.",
    fichiers: avec(`${EXP}src/`, 'code', 'selection', 'prevol', 'pointsGardes', 'modeDOuverture', 'cession', 'fenetre', 'messages'),
    references: [SPEC_EXP, ...INV_EXP('ecriture-dans-le-document', 'diagnostics')] },
  { id: 'moteur-couleur-rampe', niveau: 1, promesse: "Le moteur de couleur calcule des rampes et des nuances justes et reproductibles depuis les réglages.",
    fichiers: avec(`${P}couleur/src/`, 'palette', 'rampe', 'nuances', 'conversions', 'contraste', 'limites', 'plafond', 'bosse', 'ajustement', 'ancrageDeplace', 'ordre', 'reglages', 'tailwind'),
    references: [`${P}couleur/invariants/moteur-de-couleur.md`] },
  { id: 'moteur-couleur-recette', niveau: 1, promesse: "Le moteur de couleur reconstruit, harmonise et juge les palettes en tenant les garanties promises.",
    fichiers: avec(`${P}couleur/src/`, 'recette', 'reconstruction', 'harmonisation', 'garantie', 'promesses', 'jugement', 'alertes', 'constats', 'empreinte', 'textes'),
    references: [`${P}couleur/invariants/moteur-de-couleur.md`] },
  { id: 'palettes-ecriture-variables', niveau: 1, promesse: "Palettes écrit, reprend et restaure les variables Figma sans écraser ni perdre une variable du designer.",
    fichiers: [`${P}plugin-palettes/src/ecriture/`, `${P}plugin-palettes/src/variables/`],
    references: [`${P}plugin-palettes/invariants/ecriture.md`] },
  { id: 'palettes-lecture-edition', niveau: 1, promesse: "Palettes lit les palettes du document, applique les éditions et dessine la planche sans altérer ce qu'il n'a pas créé.",
    fichiers: [`${P}plugin-palettes/src/*`, `${P}plugin-palettes/src/planche/`],
    references: [`${P}plugin-palettes/invariants/ecriture.md`] },
  { id: 'architect-ecriture', niveau: 1, promesse: "Architect écrit noms, liaisons, structure, règles et sceau dans le document exactement comme le designer l'a validé, sans toucher au reste.",
    fichiers: [`${P}plugin-architect/src/ecriture/`],
    references: [SPEC_ARCH, `${P}plugin-architect/invariants/explorateur.md`, `${P}plugin-architect/invariants/nomenclature.md`] },
  { id: 'architect-gestes-sandbox', niveau: 1, promesse: "Le code d'Architect dans Figma applique les corrections, la préparation et la structure demandées, et répond à l'interface sans état perdu.",
    fichiers: avec(`${P}plugin-architect/src/sandbox/`, 'corrections', 'structure', 'preparation', 'sceau', 'configuration', 'questions', 'ignores', 'rapport', 'commun', 'index', 'nomenclature', 'accessibilite', 'arbre', 'bibliotheque', 'composant', 'fiche', 'lectureDeFigma', 'recherche', 'regles', 'souche'),
    references: [SPEC_ARCH, `${P}plugin-architect/invariants/explorateur.md`] },
  { id: 'cli-init-et-sorties', niveau: 1, promesse: "ucm init installe les fichiers du consommateur et la CLI produit des tokens CSS et des références justes.",
    fichiers: avec(`${P}cli/src/`, 'init', 'tokens-css', 'tokens-references', 'tokens-sorties', 'icons', 'fichiers-du-consommateur', 'conventions', 'contrats', 'adaptateur'),
    references: [FORMAT, `${P}cli/AGENTS.md`] },
  { id: 'adaptateur-typescript', niveau: 1, promesse: "L'adaptateur génère des types et des usages TypeScript fidèles au contrat et signale tout écart de parité.",
    fichiers: [`${P}adapter-typescript/src/`],
    references: [FORMAT, `${P}adapter-typescript/AGENTS.md`] },

  { id: 'constats-d-alias-lisibles', niveau: 1, promesse: "En structure libre, une carte d'alias dit le défaut réel et ses effets, réunit les seuls défauts d'un même composant, et chaque réponse écrit les variables annoncées et seulement elles.",
    fichiers: [...avec(`${P}kit/src/controles/`, 'cartesDAlias', 'lisibilite', 'dossiersDeComposants'),
      ...avec(`${P}plugin-architect/src/ui/structure/`, 'alias', 'monterLesAlias', 'choixDUneVariable', 'memeReponse', 'dossiersDeComposants', 'regleDuFichier', 'stylesParEcran'),
      `${P}plugin-architect/src/ui/textes/alias`, `${P}plugin-socle/src/ui/CarteDeComposant`],
    references: [`${P}kit/invariants/referentiel.md`, SPEC_ARCH, `${P}plugin-architect/invariants/explorateur.md`] },

  // Niveau 2 : ce qui juge faux de façon visible.
  { id: 'controles-couleurs-et-mapping', niveau: 2, promesse: "Les contrôles de couleur, d'accessibilité, de thème et d'alias signalent chaque vrai défaut et seulement eux.",
    fichiers: avec(`${P}kit/src/controles/`, 'mapping', 'couleursDansLesInstances', 'couleursDesPieces', 'contrasteDesPieces', 'accessibilite', 'theme', 'liaisonsSansEffet', 'remplacantDAlias', 'aliasEntreCollections', 'indicesDAlias', 'reglesDAlias', 'modesCroises', 'modeDuDossier'),
    references: [`${P}kit/invariants/referentiel.md`, SPEC_ARCH] },
  { id: 'controles-nommage-et-styles', niveau: 2, promesse: "Les contrôles de nommage, d'oubli, de typographie et de styles signalent chaque vrai défaut et seulement eux.",
    fichiers: avec(`${P}kit/src/controles/`, 'nommage', 'nommageDesCalques', 'vocabulaireDuCatalogue', 'catalogue', 'oublis', 'pairesDeGroupes', 'fonctionDuComposant', 'candidatsDeLongueur', 'typographie', 'styles', 'jeuxDeStyles'),
    references: [`${P}kit/invariants/referentiel.md`, `${P}plugin-architect/invariants/nomenclature.md`] },
  { id: 'controles-corrections-integrite', niveau: 2, promesse: "Les corrections proposées sont exactes, et les contrôles d'intégrité, de structure et de propagation ne se trompent pas de cible.",
    fichiers: avec(`${P}kit/src/controles/`, 'corrections', 'integrite', 'structure', 'preparation', 'propagation', 'gardeDuDessin', 'couche', 'ancienneLibrary'),
    references: [`${P}kit/invariants/referentiel.md`, SPEC_ARCH] },
  { id: 'controles-constats-et-releve', niveau: 2, promesse: "Le relevé et les phrases des constats décrivent le défaut réel, au bon endroit, sans doublon.",
    fichiers: avec(`${P}kit/src/controles/`, 'phrasesDesConstats', 'textesDesConstats', 'releve', 'constat', 'codes', 'contexteDHote', 'portees', 'exclusionsDeLExport'),
    references: [`${P}kit/invariants/referentiel.md`] },
  { id: 'referentiel-vocabulaire', niveau: 2, promesse: "Le référentiel reconnaît les mots, termes et mentions UCM de façon cohérente pour tous ses lecteurs.",
    fichiers: avec(`${P}kit/src/referentiel/`, 'mots-connus', 'lexique', 'termes-connus', 'termes', 'vocabulaire', 'vocabulaire-du-fichier', 'ecriture-des-mots', 'normalisation', 'reconnaissance', 'natures', 'mentions', 'mentions-de-noms', 'signaux'),
    references: [`${P}kit/invariants/referentiel.md`] },
  { id: 'referentiel-regles', niveau: 2, promesse: "Le référentiel définit une seule fois les crans, modes, rôles, architectures et règles que tous les paquets lisent.",
    reste: `${P}kit/src/referentiel/`,
    references: [`${P}kit/invariants/referentiel.md`, 'CONCEPT.md'] },
  { id: 'ucm-check-et-controle-du-code', niveau: 2, promesse: "ucm check et le contrôle du code bloquent seulement sur un vrai écart et rendent un verdict juste et stable.",
    fichiers: avec(`${P}kit/src/lecteurs/`, 'controle-repository', 'controle-du-code', 'controle-du-code-listes', 'derogations', 'verdict-bilan', 'perimetre-rapport', 'rapport-precedent', 'configuration', 'donnees-du-sandbox'),
    references: ['docs/guides/MODULES.md', `${P}cli/AGENTS.md`] },
  { id: 'diagnostics-du-kit', niveau: 2, promesse: "Les diagnostics du kit (architecture, contrastes, parité, tests, tokens) signalent chaque vrai écart et seulement eux.",
    fichiers: avec(`${P}kit/src/lecteurs/`, 'diagnostic-architecture', 'diagnostic-contrastes', 'diagnostic-markdown', 'diagnostic-parite', 'diagnostic-tests', 'diagnostic-tokens', 'avertissements-export', 'caracteristiques'),
    references: [FORMAT] },
  { id: 'cli-check-et-rapports', niveau: 2, promesse: "La CLI rend ses rapports GitHub et GitLab, ses dérogations et son guide de façon juste.",
    fichiers: avec(`${P}cli/src/`, 'check', 'rapport-github', 'rapport-gitlab', 'arguments-rapport', 'deroger', 'guide', 'aides', 'rangs', 'ucm', 'textes', 'vues-resolues'),
    references: [`${P}cli/AGENTS.md`] },
  { id: 'architect-releve', niveau: 2, promesse: "Architect relève le composant, ses styles, ses instances et ses pièces tels qu'ils sont dans Figma.",
    fichiers: avec(`${P}plugin-architect/src/`, 'releveDuComposant', 'lecture', 'lectureDuComposant', 'lectureDesStyles', 'resolution', 'imbriquesDuReleve', 'peinturesDesInstances', 'couleursDesPieces', 'contrasteDeLaPiece', 'contraste'),
    references: [SPEC_ARCH, `${P}plugin-architect/invariants/explorateur.md`] },
  { id: 'architect-analyse-sandbox', niveau: 2, promesse: "L'analyse d'Architect dans Figma acquiert, capture et projette les contrôles sur tout le périmètre annoncé.",
    fichiers: avec(`${P}plugin-architect/src/sandbox/`, 'analyse', 'acquisition', 'prelecture', 'anticipation', 'capture', 'projectionsDesControles', 'contexte', 'contexteDeLaPiece', 'hotesDeLaPiece'),
    references: [SPEC_ARCH] },
  { id: 'architect-regles-et-constats', niveau: 2, promesse: "Architect transforme les règles et les constats du moteur en messages justes pour le designer.",
    fichiers: [`${P}plugin-architect/src/messages/`], resteDirect: `${P}plugin-architect/src/`,
    references: [SPEC_ARCH, `${P}plugin-architect/invariants/explorateur.md`] },
  { id: 'architect-nomenclature', niveau: 2, promesse: "La nomenclature d'Architect calcule les noms attendus et les renommages sans en proposer un faux.",
    fichiers: [`${P}plugin-architect/src/nomenclature/`],
    references: [SPEC_ARCH, `${P}plugin-architect/invariants/nomenclature.md`] },

  // Niveau 3 : interface, textes, galerie, scripts. Le hub est abandonné et n'est pas audité.
  { id: 'architect-ui-nomenclature-gestes', niveau: 3, promesse: "L'interface de la nomenclature montre et transmet exactement les renommages à appliquer et à trancher.",
    fichiers: avec(`${P}plugin-architect/src/ui/nomenclature/`, 'aAppliquer', 'aTrancher', 'configuration', 'feuilles', 'coquille', 'frontiere'),
    references: [SPEC_ARCH] },
  { id: 'architect-ui-nomenclature-reste', niveau: 3, promesse: "L'interface de la nomenclature garde son état, son historique et ses réglages cohérents.",
    reste: `${P}plugin-architect/src/ui/nomenclature/`, references: [SPEC_ARCH] },
  { id: 'architect-ui-structure-corrections', niveau: 3, promesse: "L'interface de structure, de corrections et d'ignorés transmet exactement les choix du designer.",
    fichiers: [`${P}plugin-architect/src/ui/structure/`, `${P}plugin-architect/src/ui/corrections/`, `${P}plugin-architect/src/ui/ignores/`],
    references: [SPEC_ARCH] },
  { id: 'architect-ui-composant-tokens', niveau: 3, promesse: "Les vues composant, tokens et préparation d'Architect affichent l'analyse sans la déformer.",
    fichiers: [`${P}plugin-architect/src/ui/vues/`, `${P}plugin-architect/src/ui/composant/`, `${P}plugin-architect/src/ui/tokens/`, `${P}plugin-architect/src/ui/preparation/`],
    references: [SPEC_ARCH] },
  { id: 'architect-ui-analyse-panneaux', niveau: 3, promesse: "Les panneaux d'analyse, de bibliothèque, de fiche, de questions et de recherche d'Architect affichent l'état réel.",
    fichiers: [`${P}plugin-architect/src/ui/analyse/`, `${P}plugin-architect/src/ui/bibliotheque/`, `${P}plugin-architect/src/ui/panneau/`, `${P}plugin-architect/src/ui/recherche/`, `${P}plugin-architect/src/ui/fiche/`, `${P}plugin-architect/src/ui/questions/`],
    references: [SPEC_ARCH] },
  { id: 'architect-ui-socle-et-textes', niveau: 3, promesse: "Le cadre de l'interface d'Architect (état, table, arbre, virtualisation, textes) reste cohérent et rapide.",
    fichiers: [`${P}plugin-architect/src/ui/*`, `${P}plugin-architect/src/ui/textes/`],
    references: [SPEC_ARCH] },
  { id: 'exporter-interface', niveau: 3, promesse: "L'interface de l'Exporter montre l'état réel de l'export et transmet les choix du designer.",
    reste: `${EXP}src/`, references: [SPEC_EXP] },
  { id: 'palettes-ui-gestion', niveau: 3, promesse: "L'onglet Gestion de Palettes et ses réglages transmettent exactement les choix du designer.",
    fichiers: avec(`${P}plugin-palettes/src/ui/`, 'ongletGestion', 'configuration', 'destination', 'connexion', 'bilanDesPalettes', 'vueDuBilanDesPalettes', 'annulation', 'menuPalette', 'paletteOuverte', 'barreDePalette', 'piedDeLaPalette', 'reglagesDeLaPalette', 'reglagesAvances'),
    references: [`${P}plugin-palettes/invariants/interface.md`] },
  { id: 'palettes-ui-creation', niveau: 3, promesse: "L'onglet Création de Palettes et le nuancier transmettent exactement les couleurs et réglages choisis.",
    fichiers: [...avec(`${P}plugin-palettes/src/ui/`, 'ongletCreation', 'creation', 'nuancier', 'nuancierDesPalettes', 'ajustement', 'champs', 'dessin', 'traceDesCourbes', 'choix', 'selecteur'), `${P}plugin-palettes/src/ui/couleur/`],
    references: [`${P}plugin-palettes/invariants/interface.md`] },
  { id: 'palettes-ui-verification-harmonisation', niveau: 3, promesse: "Les onglets Vérification et Harmonisation de Palettes affichent les garanties et comparaisons réelles.",
    fichiers: [...avec(`${P}plugin-palettes/src/ui/`, 'ongletVerification', 'ongletHarmonisation', 'garanties', 'modeleDesGaranties', 'constats', 'couleursDesConstats', 'gestesDeLaRecette'), `${P}plugin-palettes/src/ui/harmonisation/`, `${P}plugin-palettes/src/ui/derive/`],
    references: [`${P}plugin-palettes/invariants/interface.md`] },
  { id: 'palettes-ui-cadre', niveau: 3, promesse: "Le cadre de l'interface de Palettes reste cohérent : navigation, aperçus, téléchargement, localisation.",
    reste: `${P}plugin-palettes/src/ui/`, references: [`${P}plugin-palettes/invariants/interface.md`] },
  { id: 'palettes-langues', niveau: 3, promesse: "Les catalogues de textes de Palettes ont les mêmes clés en français et en anglais et formatent les nombres justes.",
    fichiers: [`${P}plugin-palettes/src/i18n/`], references: [`${P}plugin-palettes/invariants/langue.md`] },
  { id: 'socle-interface-et-travailleurs', niveau: 2, promesse: "Les composants d'interface partagés et la file de travailleurs du socle se comportent de la même façon dans les trois plugins.",
    fichiers: [`${P}plugin-socle/src/ui/`, `${P}plugin-socle/src/*`], references: [`${P}plugin-socle/AGENTS.md`] },
  { id: 'scripts-du-depot', niveau: 3, promesse: "Les scripts du dépôt (hooks, contrôle de style, sujets, vues, empreinte du kit) font ce que leur en-tête annonce.",
    fichiers: ['scripts/'], references: ['CONTRIBUTING.md'] },
  { id: 'galeries-des-plugins', niveau: 3, promesse: "La galerie montre chaque écran des plugins avec le même code que dans Figma et des données plausibles.",
    fichiers: ['exporter', 'palettes', 'socle'].map((n) => `${P}plugin-${n}/galerie/`), references: ['CONTRIBUTING.md'] },
  { id: 'galerie-architect', niveau: 3, promesse: "La galerie d'Architect montre chaque écran avec le même code et des données plausibles.",
    fichiers: [`${P}plugin-architect/galerie/`], references: ['CONTRIBUTING.md', SPEC_ARCH] },
  { id: 'stress-analyse-architect', niveau: 3, promesse: "Le banc d'épreuve de l'analyse d'Architect injecte de vrais défauts et compte juste ce que les contrôles trouvent.",
    fichiers: [`${P}plugin-architect/scripts/stress/f8-analyse/`], references: [SPEC_ARCH] },
  { id: 'scripts-architect', niveau: 3, promesse: "Les autres scripts d'Architect (construction, mesures, rejeux, épreuves) font ce que leur en-tête annonce.",
    reste: `${P}plugin-architect/scripts/`, references: [`${P}plugin-architect/AGENTS.md`] },
  { id: 'scripts-des-paquets', niveau: 3, promesse: "Les scripts de construction, de test et de planche des autres paquets font ce que leur en-tête annonce.",
    fichiers: [...['adapter-typescript', 'cli', 'couleur', 'kit', 'plugin-exporter', 'plugin-palettes'].map((n) => `${P}${n}/scripts/`), `${P}couleur/planche/`, `${P}plugin-exporter/sondes/`, `${P}plugin-socle/build/`, `${P}plugin-socle/lois/`],
    references: ['CONTRIBUTING.md'] },
  { id: 'pages-generees', niveau: 3, promesse: "L'inventaire, la chaîne et la page des constats se génèrent depuis leurs sources, sans fait faux ni périmé.",
    fichiers: ['docs/inventaire/', 'docs/marque/'], references: ['CONTRIBUTING.md'] },
];

const sansExt = (f) => f.replace(/\.(ts|tsx|mjs|cjs|js)$/, '');
const dossier = (f) => f.slice(0, f.lastIndexOf('/') + 1);

function correspond(f, motif) {
  if (motif.endsWith('/*')) return dossier(f) === motif.slice(0, -1);
  if (motif.endsWith('/')) return f.startsWith(motif);
  return sansExt(f) === motif;
}

function testsDe(u, tests) {
  const paquets = new Set(u.fichiers.map((f) => f.split('/').slice(0, 2).join('/')));
  const noms = new Set(u.fichiers.map((f) => path.basename(sansExt(f)).toLowerCase()).filter((n) => n.length >= 5 && n !== 'index'));
  return tests.filter((t) => {
    const racine = t.split('/').slice(0, 2).join('/');
    if (!paquets.has(racine) && !(t.startsWith('tests/') && ['scripts-du-depot', 'pages-generees'].includes(u.id))) return false;
    const b = path.basename(t).toLowerCase().replace(/[-_.]/g, '');
    return [...noms].some((n) => b.includes(n.replace(/[-_.]/g, '')));
  }).slice(0, 20);
}

/**
 * La carte des fichiers suivis de `depot`. Chaque fichier du périmètre y a une unité : `rattaches` liste ceux qu'aucun motif ne prend,
 * `motifsVides` les motifs dont le fichier a disparu. Une unité sans fichier sort de la carte.
 */
export function construireCarte(depot, definition = UNITES) {
  const git = (...a) => execFileSync('git', ['-C', depot, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const suivis = git('ls-files', '-z').split('\0').filter(Boolean);
  const tous = suivis.filter((f) => dansLePerimetre(f) && !sansLogique(fs.readFileSync(path.join(depot, f), 'utf8')));
  const tests = suivis.filter((f) => /^(packages\/[^/]+\/)?tests\/.*\.test\.(ts|mjs|cjs|js)$/.test(f));
  const lignes = (f) => fs.readFileSync(path.join(depot, f), 'utf8').split('\n').length;

  const pris = new Set();
  const motifsVides = [];
  const unites = definition.map((u) => ({ ...u, fichiers: [] }));
  definition.forEach((u, i) => {
    for (const m of u.fichiers ?? []) {
      const trouves = tous.filter((f) => correspond(f, m) && !pris.has(f));
      if (!tous.some((f) => correspond(f, m))) motifsVides.push(`${u.id} : ${m}`);
      for (const f of trouves) { unites[i].fichiers.push(f); pris.add(f); }
    }
  });
  definition.forEach((u, i) => {
    if (!u.reste && !u.resteDirect) return;
    for (const f of tous) if (!pris.has(f) && (u.reste ? f.startsWith(u.reste) : dossier(f) === u.resteDirect)) { unites[i].fichiers.push(f); pris.add(f); }
  });
  const rattaches = [];
  const reperes = unites.map((u) => ({ ...u, fichiers: [...u.fichiers] }));
  for (const f of tous.filter((x) => !pris.has(x))) {
    let id = uniteDuNouveau(f, reperes);
    if (!id) {
      const neuve = uniteDuPaquetNouveau(f);
      id = neuve.id;
      if (!unites.some((u) => u.id === id)) unites.push({ ...neuve, fichiers: [] });
    }
    unites.find((u) => u.id === id).fichiers.push(f);
    rattaches.push({ fichier: f, unite: id });
  }
  return {
    carte: {
      commit: git('rev-parse', 'HEAD').trim(),
      unites: unites.filter((u) => u.fichiers.length).map((u) => {
        const fichiers = u.fichiers.sort();
        return { id: u.id, promesse: u.promesse, niveau: u.niveau, fichiers, tests: testsDe({ id: u.id, fichiers }, tests),
          references: u.references.filter((r) => fs.existsSync(path.join(depot, r))), lignes: fichiers.reduce((s, f) => s + lignes(f), 0) };
      }),
    },
    rattaches, motifsVides,
  };
}

/** Écrit `carte.json` dans l'état et rend ce que `construireCarte` a trouvé. */
export async function ecrireCarte({ depot = fs.existsSync(path.join(CLONE, '.git')) ? CLONE : TOOLKIT, dossier: etat = ETAT } = {}) {
  const resultat = construireCarte(depot);
  await ecrireJsonAtomique(path.join(etat, 'carte.json'), resultat.carte);
  return resultat;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { carte, rattaches, motifsVides } = await ecrireCarte(process.argv[2] ? { depot: process.argv[2] } : {});
  console.log(`${carte.commit.slice(0, 8)} : ${carte.unites.length} unités, ${carte.unites.reduce((s, u) => s + u.fichiers.length, 0)} fichiers`);
  for (const u of carte.unites) console.log(`N${u.niveau} ${u.id.padEnd(40)} ${String(u.fichiers.length).padStart(4)} fichiers ${String(u.lignes).padStart(6)} lignes ${String(u.tests.length).padStart(3)} tests ${u.lignes > 5000 ? ' > 5000' : ''}`);
  for (const r of rattaches) console.log(`RATTACHÉ ${r.fichier} -> ${r.unite}`);
  for (const m of motifsVides) console.log(`MOTIF SANS FICHIER ${m}`);
}
