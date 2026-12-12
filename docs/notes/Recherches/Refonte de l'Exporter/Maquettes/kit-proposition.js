/* La planche emploie les mêmes fabriques que les scénarios. La planche des pistes reste dans kit.js. */
(() => {
  const R=window.REFONTE, P=window.PROPOSITION;
  const planche=document.getElementById('planche');
  const exemple=(titre,...elements)=>{const e=R.el('section','kn-exemple');e.append(R.el('h3','',titre),...elements);return e;};
  const monter=(id,titre,proprietaire,elements,notes=[])=>{
    const doc=R.lire('tokens-collections'); doc.querySelector('.header').remove();doc.querySelector('.pied-publication').remove();
    const travail=doc.querySelector('.travail');travail.classList.add('kn-planche');travail.replaceChildren(...elements);
    const cadre=P.monter(planche,`kit-${id}`,titre,{doc,marques:[]},[`Propriétaire proposé. ${proprietaire}.`,...notes]);
    return cadre;
  };
  const icones=[];
  for(const [etat,libelle] of [['repos','Repos'],['survol','Survol'],['focus','Focus'],['desactive','Désactivé']]) {
    const ligne=R.el('div','pf-kit-icons');
    for(const [signe,nom] of [['synchroniser','Actualiser'],['reglages','Réglages']]) {
      const bouton=P.icon(signe,nom);bouton.disabled=etat==='desactive';bouton.dataset.demo=etat;ligne.append(bouton,R.el('span','',nom));
    }
    icones.push(exemple(libelle,ligne));
  }
  const cadre=monter('icones','Bouton à icône','Généraliser createSettingsButton avec un signe et un nom accessible',icones,['Exporter et Architect emploient Actualiser et Réglages. Palettes conserve son engrenage.']);
  cadre.addEventListener('load',()=>{
    const d=cadre.contentDocument;
    // Ces deux déclarations recopient les états du socle pour les figer côte à côte dans la planche.
    const style=d.createElement('style');
    style.textContent='.icon-button[data-demo="survol"] { background: var(--fond-survol); } .icon-button[data-demo="focus"] { outline: 2px solid var(--bordure-marque); outline-offset: 2px; }';
    d.head.append(style);
  });
  monter('pied','Pied renforcé','Pièce de publication composée de Button, du sélecteur et des sévérités',[
    exemple('Prêt',P.pied()),exemple('Bloqué',P.pied({etat:'bloque'})),exemple('Envoi en cours',P.pied({etat:'envoi'})),exemple('Publié',P.pied({etat:'publie'})),exemple('Sur ce poste',P.pied({local:true})),
  ],['La surface reprend fond-bloc. La bordure et l’ombre reprennent celles de Feuille. La destination est grisée pendant l’envoi.','Le blocage reprend Jeton petit, ton retiré, avec le signe bloquant. Publié montre la même forme en ton retenu, à décider en Q16.']);
  for(const [genre,titre] of [['liste','Liste'],['formulaire','Formulaire'],['gestion','Gestion']]) {
    const surface=R.el('div','pf-kit-surface');surface.append(R.el('p','kn-base','Le corps reste derrière le tiroir.'));
    const pied=P.pied();pied.append(P.tiroir(genre));surface.append(pied);
    monter(`tiroir-${genre}`,`Tiroir de destination · ${titre}`,'Pièce de destination composée du menu et des cartes de dépôt du lot E',[surface],['Le tiroir recouvre le corps. Sa hauteur est bornée à 460 px et à 62 % de la fenêtre. Son contenu défile.','Les destinations ont un contour. La destination active prend fond-selection et bordure-marque. Les actions gardent leur bouton texte.']);
  }
  monter('entree','Entrée des changements','Button secondary du kit',[P.entree()],['Le bouton occupe la largeur. Son texte donne le total et la base comparée sur une ligne à 520 px.']);
  P.monter(planche,'kit-feuille','Feuille de détail',P.ecran({detail:'feuille'}),['Propriétaire proposé. Feuille du socle.','La marge haute reprend espace-page, soit 16 px. La tête et les filtres restent fixes. La liste défile dessous.']);
  for (const [forme,titre,gain,perte] of P.propositions) {
    monter(`detail-${forme}`,titre,'Changement, Jeton et les segments de Nomenclature d’Architect',[P.detail(forme)],[gain,perte,'Les signes de type, les pastilles de couleur et les étiquettes de mode gardent leur forme.']);
  }
  monter('compte','Compte sur la carte','CarteCochable et compte du kit',[P.collection('primitives'),P.collection('theme'),P.collection('brands')],['Le compte précède le chevron. La carte décochée garde son compte de retraits.']);
  monter('styles','Styles de P47','Carte de collection et rangées cochables, forme de P47',[P.carteStyle('Textes'),P.carteStyle('Ombres'),P.carteStyle('Dégradés')],['Textes compte 24 styles répartis entre Bureau, Tablette et Mobile. Ombres compte Carte, Menu et Dialogue. Dégradés compte Aube.','Les cartes restent sans signe. Le langage visuel collections et styles relève du lot H.']);
  monter('champ','Champ','Champ du lot E, étiquette, saisie, aide et erreur',[
    exemple('Adresse',R.knChamp('repoUrl','https://github.com/exemple/design-system-v3',{etiquette:'Adresse du dépôt'})),
    exemple('Branche',R.knChamp('baseBranch','main')),
    exemple('Jeton et aide',R.knChamp('jeton','exemple-fictif',{type:'password',aide:'Collez le jeton fourni par votre développeur.'})),
    exemple('Erreur',R.knChamp('repoUrl','',{etiquette:'Adresse du dépôt',erreur:'Renseignez l’adresse du dépôt.'})),
  ]);
  const signes=R.el('div','kn-rangee');for(const nom of ['telecharger','depot','modifie'])signes.append(exemple(nom,R.knSigne(nom)));
  const types=R.el('div','kn-rangee');for(const nom of Object.keys(P.types))types.append(exemple(nom,P.signeType(nom)));
  const signesStyle=R.el('div','kn-rangee');for(const nom of Object.keys(P.signesStyle))signesStyle.append(exemple(nom,P.signeType(nom)));
  monter('signes','Signes neufs et signes repris','SIGNES pour les trois signes neufs du lot E. Signe pour les quatre types Figma et les deux signes de style',[signes,types,signesStyle],['telecharger, depot et modifie restent des propositions de tracé. synchroniser, reglages, fermer, les quatre types, text-style et usage-effet existent dans le kit.','text-style et usage-effet marquent les lignes du détail. Les cartes de styles restent sans signe.']);
  const questions=[
    ['Q1. Quelle largeur par défaut et quelle largeur minimale ?', '520 px ou plus. Minimum actuel 400 px ou minimum 520 px.', 'Retenir 520 px par défaut et au minimum pour garder le diff sur deux colonnes. La taille actuelle par défaut est 400 × 600.'],
    ['Q2. Où ouvrir le détail des changements ?', 'Décidée.', 'Dans la feuille, décidé par le mainteneur. La tête reste en haut avec la marge du socle.'],
    ['Q3. Où lire le point qui bloque le mode Tokens ?', 'Décidée.', 'Dans sa collection, décidé par le mainteneur. Le pied garde l’étiquette « 1 point à corriger ».'],
    ['Q4. Comment nommer les colonnes ?', 'Publié et Dans Figma. Avant et Après.', 'Retenir Publié et Dans Figma pour nommer les deux sources comparées. Ces textes restent provisoires.'],
    ['Q5. Actualiser devient-il un bouton à icône dans les autres plugins ?', 'Décidée par le mainteneur (R-Actualiser).', 'Architect adopte le signe synchroniser dans le même bouton que son engrenage. Palettes n’a pas de bouton Actualiser. Son engrenage emploie déjà createSettingsButton.'],
    ['Q6. Sans dépôt, quel contenu ouvrir dans le tiroir ?', 'Le formulaire, 5 gestes. La liste, 6 gestes.', 'Ouvrir directement le formulaire. Le téléchargement reste accessible en 1 geste dans le pied.'],
    ['Q7. Jusqu’où le tiroir recouvre-t-il le corps ?', '460 px et 62 % de la hauteur. Une autre borne.', 'Borner à la plus petite de ces deux valeurs. Garder la barre et une partie du corps visibles. Le contenu du tiroir défile.'],
    ['Q8. L’export local devient-il une destination ?', 'Destination du pied. Interrupteur dans Réglages.', 'Garder la destination du pied. Conserver le dernier dépôt mémorisé et le choix propre à chaque destination dans le produit.'],
    ['Q9. Palettes adopte-t-il le pied et le tiroir ?', 'Dans P49. Dans une piste à part.', 'Étudier ce besoin dans une piste à part après P49. Les scénarios de ce lot portent sur Exporter.'],
    ['Q10. Quand intégrer les styles de P47 ?', 'Décidée.', 'Dans cette proposition, décidé par le mainteneur et relayé dans REPONSES-G.txt. Les cartes reprennent la forme de P47. Le langage visuel attend le lot H.'],
    ['Q11. Le pied publié garde-t-il Publier grisé ?', 'Garder le bouton. Retirer le bouton.', 'Retirer le bouton du pied après publication. Le corps publié du mode Composant garde sa forme actuelle.'],
    ['Q12. Comment annoncer une collection décochée ?', 'Le compte. Le compte et la destination. Le détail.', 'Garder 44 variables retirées du dépôt dans le détail. Garder le détail des variables fermé tant que son coût de calcul n’est pas mesuré.'],
    ['Q13. Que montre une carte de dépôt repliée ?', 'Le nom. Le nom, la branche et la forge.', 'Afficher le nom, la branche et la forge pour distinguer les destinations. Le nom entier reste dans l’infobulle. Cette question reste ouverte.'],
    ['Q14. Comment ouvrir les changements depuis l’écran principal ?', 'Décidée.', 'Par un bouton pleine largeur, décidé par le mainteneur. Le bouton secondaire donne le total et la base comparée.'],
    ['Q15. Quelle forme de ligne retenir dans la feuille ?', 'Diff d’Architect. Tableau à deux colonnes. Rangée par nature.', 'Retenir le diff d’Architect. Les segments colorés montrent le renommage dans le chemin. Les valeurs restent près de la variable. Les trois propositions gardent les mêmes données.'],
    ['Q16. Publié prend-il une étiquette verte dans le pied ?', 'Jeton retenu avec son signe. Texte et signe actuels.', 'Retenir Jeton petit, ton retenu, pour garder la forme de l’état bloquant. La planche montre cette option en vert. Cette question reste ouverte.'],
    ['Q17. Une sorte sans style garde-t-elle sa carte ?', 'Carte absente. Carte vide. Carte désactivée.', 'Masquer la carte, selon la recommandation de la maquette P47.'],
    ['Q18. Comment choisir les styles sans dossier ?', 'Une rangée Sans dossier. Une sélection directe sur la carte.', 'Garder la rangée Sans dossier, selon la recommandation de la maquette P47. Ombres et Dégradés en montrent une.'],
    ['Q19. Comment nommer les sortes ?', 'Textes, Ombres, Dégradés. Styles de texte, Styles d’ombre, Styles de dégradé.', 'Garder Textes, Ombres et Dégradés sous le titre Styles, selon la recommandation de la maquette P47.'],
  ];
  window.QUESTIONS_G=questions;
  for(const question of questions){const tr=R.el('tr');question.forEach(t=>tr.append(R.el('td','',t)));document.getElementById('table-questions').append(tr);}
  window.addEventListener('load',()=>{document.documentElement.dataset.maquette='prete';});
})();
