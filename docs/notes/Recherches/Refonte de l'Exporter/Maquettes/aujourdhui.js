/* Les repères G nomment les gênes sans proposer une pièce du kit. */
(() => {
  const R = window.REFONTE;
  R.aujourdhui = (s) => {
    const r = R.base('0', s);
    if (s === 'S1') {
      R.marquer(r, '.icon-button', 'G1', 'L’engrenage et le nom du dépôt ouvrent la Configuration.');
      R.marquer(r, '.pub-depot', 'G1', 'L’engrenage et le nom du dépôt ouvrent la Configuration.');
      R.marquer(r, '.chg-section > .bande-element', 'G3', 'La bande repliée sépare les changements des cases.');
      R.marquer(r, '.bouton-discret', 'G6', 'Actualiser emploie une forme de lien absente du kit.');
    } else if (s === 'S2') {
      R.marquer(r, '.tokens-alertes', 'G4', 'L’alerte et le pied rappellent le même blocage.');
      R.marquer(r, '.pub-quoi', 'G4', 'L’alerte et le pied rappellent le même blocage.');
    } else if (s === 'S3') {
      R.marquer(r, '.carte-composant', 'G5', 'Le résumé et les contrôles tenus précèdent les points à vérifier.');
      R.marquer(r, '.controles > .tenue', 'G5', 'Le résumé et les contrôles tenus précèdent les points à vérifier.');
      R.marquer(r, '.resultat-composant > .alerte', 'G4', 'Le verdict rappelle le blocage indiqué dans le pied.');
      R.marquer(r, '.pub-quoi', 'G4', 'Le verdict rappelle le blocage indiqué dans le pied.');
    } else if (s === 'S4') {
      for (const selecteur of ['.resultat-composant > .alerte', '.pub-quoi', '.pied-publication > .btn-primary']) R.marquer(r, selecteur, 'G4', 'L’alerte, le pied Publié et le bouton grisé disent le résultat.');
    } else if (s === 'S5') R.marquer(r, '.pub-depot', 'G2', 'Le pied ne propose pas l’ajout du premier dépôt.');
    else {
      R.marquer(r, '.header-back-button', 'G1', 'Retour et les onglets s’ajoutent à la bascule des modes.');
      R.marquer(r, '.onglets', 'G1', 'Retour et les onglets s’ajoutent à la bascule des modes.');
    }
    return r;
  };
})();
