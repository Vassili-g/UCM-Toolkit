/* La piste B réemploie le corps Tokens de A et les pièces communes du kit. */
(() => {
  const R = window.REFONTE;
  R.pisteB = (s) => {
    const r = R.base('B', s);
    R.marquer(r, '.barre-lecture', '1', 'Actualiser et Réglages deviennent des boutons à icône avec un nom accessible.');
    if (s === 'S3') {
      R.marquer(r, '.kn-resume', '2', 'Le résumé compact garde le nom, le chemin et les trois comptes.');
      R.marquer(r, '.resultat-composant > .alerte', '3', 'Le bloquant précède les sections. L’alerte de verdict disparaît.');
      R.marquer(r, '.kn-controles:last-child', '4', 'Les deux contrôles tenus se replient après les deux points à vérifier.');
    } else if (s === 'S4') {
      R.marquer(r, '.kn-resume', '2', 'Le résumé compact reste après la publication.');
      R.marquer(r, '.resultat-composant > .alerte', '3', 'Le résultat remplace le compte rendu. Le lien ouvre la pull request.');
    } else if (s === 'S6') {
      R.marquer(r, '.kn-panneau .carte-depot', '2', 'Les champs restent dans le corps. Annuler rend l’écran de travail.');
    } else {
      R.marquer(r, '.kn-selection', '2', 'Le corps reprend la piste A à l’identique.');
      R.marquer(r, s === 'S2' ? '[data-collection="primitives"]' : '[data-collection="theme"]', '3', s === 'S2' ? 'Le bloquant ouvre sa collection avant les lignes de changement.' : 'Le choix et sa revue restent dans la même collection.');
    }
    R.marquer(r, '.kn-pied', '5', s === 'S5' ? 'Ajouter un dépôt occupe la première ligne. Télécharger reste l’action de la seconde.' : s === 'S4' ? 'Le pied garde la destination et le résultat. Le bouton Publier est retiré (Q7).' : s === 'S6' ? 'Le sélecteur reste grisé pendant la saisie. Publier attend l’enregistrement.' : 'La première ligne choisit la destination. La seconde porte l’état et Publier.');
    return r;
  };
  R.propresB = (genre) => {
    if (genre === 'selecteur') {
      const r = R.base('B', 'S1');
      r.doc.querySelector('.kn-pied').replaceWith(R.knPied({ deux: true, ouverte: true }));
      R.marquer(r, '.kn-menu', '1', 'La liste montre la branche et le nom de la forge. Le dépôt actif est coché.');
      R.marquer(r, '.kn-option:nth-child(2)', '2', 'Le nom GitLab et sa branche s’ellipsent. Le nom entier reste dans title.');
      R.marquer(r, '.kn-selecteur', '3', 'Le sélecteur reste dans le pied sous la liste ouverte.');
      return r;
    }
    const r = { doc: R.panneauB(genre), marques: [] };
    R.marquer(r, genre === 'reglages' ? '#panneau-general' : '.kn-panneau > .carte-depot', '1', genre === 'reglages' ? 'Réglages garde Gérer les tokens et la version du schéma.' : 'Les deux dépôts reprennent les cartes actuelles. Le dépôt actif reste replié.');
    R.marquer(r, '.kn-panneau .kn-icone', '2', 'Fermer rend l’écran de travail.');
    R.marquer(r, '.kn-selecteur', '3', 'Le sélecteur reste visible et grisé pendant la gestion.');
    return r;
  };
})();
