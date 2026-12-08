# Lisibilité des constats

Le designer ne comprend pas le contexte de la plupart des cartes de constat, ni plusieurs de leurs phrases. Cette piste donne aux trois plugins une carte commune, dont chaque place est fixe, et fait réécrire ses phrases par Codex.

## Décisions du mainteneur

- Une seule piste porte la page des constats générée, liée depuis l'inventaire, et la refonte des cartes. La page générée sert d'outil de relecture et de contrôle final.
- La carte est factorisée. Le kit porte un modèle de carte en données pures et les phrases des codes du catalogue (`packages/kit/src/controles/codes.ts`). Le socle porte un seul rendu. Chaque plugin garde ses actions, ses sections et ses textes d'interface. Palettes garde ses phrases bilingues dans `packages/plugin-palettes/src/i18n/`.
- Les archétypes couvrent les cartes d'Architect, les points de l'Exporter et les messages de Palettes.
- Codex réécrit toutes les phrases destinées au designer, après la validation des archétypes.
- Le mainteneur valide des maquettes statiques des archétypes avant tout plan. L'implémentation commence après ses retours sur ces maquettes.

## Démarche

1. [GENERALISATION-DES-RETOURS.md](./GENERALISATION-DES-RETOURS.md) étend les 130 retours du mainteneur aux 368 formes du catalogue, puis à l'Exporter et à Palettes.
2. Les archétypes réduisent les 291 cas à une quinzaine de cartes. Un archétype croise un gabarit (correction, question, à faire, information) et un sujet (layer, variante, composant, variable du thème), plus le point de l'Exporter et le message de Palettes.
3. [MAQUETTE-ARCHETYPES.html](./MAQUETTE-ARCHETYPES.html), en v2, répond aux retours du mainteneur sur la v1. Elle montre la carte commune avec ses places et ses écarts, la planche de tous les objets cités, les 18 archétypes face à la v1 ou au catalogue, les états d'une carte et six épreuves à 340 px. Les cartes sont construites avec les fonctions du socle et du kit.
4. Le plan suit les retours du mainteneur sur la v2.

## Questions au mainteneur

Les questions Q1 à Q6 forment la section 7 de [MAQUETTE-ARCHETYPES.html](./MAQUETTE-ARCHETYPES.html).
