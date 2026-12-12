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
  monter('pied','Pied renforcé','Pièce de publication composée de Button, du sélecteur et de la ligne fixe de Palettes',[
    exemple('Prêt',P.pied()),exemple('Bloqué',P.pied({etat:'bloque'})),exemple('Envoi en cours',P.pied({etat:'envoi'})),exemple('Publié',P.pied({etat:'publie'})),exemple('Sur ce poste',P.pied({local:true})),
  ],['La surface reprend fond-bloc. La bordure et l’ombre reprennent celles de Feuille. La destination est grisée pendant l’envoi.','Bloqué et Publié reprennent la ligne fixe de Palettes, en ton danger puis en ton tenu.']);
  for(const [genre,titre] of [['liste','Liste'],['formulaire','Formulaire'],['gestion','Gestion']]) {
    const surface=R.el('div','pf-kit-surface');surface.append(R.el('p','kn-base','Le corps reste derrière le tiroir.'));
    const pied=P.pied();pied.append(P.tiroir(genre));surface.append(pied);
    monter(`tiroir-${genre}`,`Tiroir de destination · ${titre}`,'Pièce de destination composée du menu et des cartes de dépôt du lot E',[surface],['Le tiroir recouvre le corps. Sa hauteur est bornée à 460 px et à 62 % de la fenêtre. Son contenu défile.']);
  }
  monter('entree','Entrée des changements','Bande du kit, sans dépliage',[P.entree()],['La bande ouvre la feuille. Son chevron pointe à droite, comme une entrée qui mène ailleurs.','Le titre tient sur une ligne. Au-delà, il se coupe par une ellipse.']);
  P.monter(planche,'kit-feuille','Feuille de détail',P.ecran({detail:'feuille'}),['Propriétaire proposé. Feuille du socle.','La marge haute reprend espace-page, soit 16 px. La feuille garde sa hauteur. La tête, les filtres et les colonnes restent fixes.']);
  monter('detail','Diff des changements','Changement, Jeton et les colonnes de Nomenclature d’Architect',[P.detail()],['Rouge barré pour ce qui part, vert pour ce qui arrive. Les signes de type, les pastilles de couleur et les étiquettes de mode gardent leur forme.']);
  monter('compte','Carte de collection','CarteCochable, compte du kit et tuile Signe',[P.collection('primitives'),P.collection('theme'),P.collection('brands'),P.library()],['Le signe gris de la sorte précède le nom. Le compte précède le chevron. La carte décochée garde son compte de retraits.','La library prend le signe library du kit.']);
  monter('styles','Carte de styles','Carte de collection et rangées cochables de P47, avec la tuile Signe',[P.carteStyle('Textes'),P.carteStyle('Ombres'),P.carteStyle('Dégradés'),P.carteStyle('Textes',{theme:'sans-perte'})],['Textes prend text-style, Ombres usage-effet, Dégradés le signe neuf degrade.','Dégradés n’a aucun changement : la carte tait son compte.','La dernière carte montre la ligne grise d’une collection décochée sans perte.']);
  monter('champ','Champ','Champ du lot E, étiquette, saisie, aide et erreur',[
    exemple('Adresse',R.knChamp('repoUrl','https://github.com/exemple/design-system-v3',{etiquette:'Adresse du dépôt'})),
    exemple('Branche',R.knChamp('baseBranch','main')),
    exemple('Jeton et aide',R.knChamp('jeton','exemple-fictif',{type:'password',aide:'Collez le jeton fourni par votre développeur.'})),
    exemple('Erreur',R.knChamp('repoUrl','',{etiquette:'Adresse du dépôt',erreur:'Renseignez l’adresse du dépôt.'})),
  ]);
  const signes=R.el('div','kn-rangee');for(const nom of ['telecharger','depot','modifie'])signes.append(exemple(nom,R.knSigne(nom)));
  const types=R.el('div','kn-rangee');for(const nom of Object.keys(P.traces))types.append(exemple(nom,P.signeType(nom)));
  monter('signes','Signes neufs et signes repris','SIGNES pour les signes neufs. Signe pour les signes du kit',[signes,types],['telecharger, depot, modifie, styles et degrade sont des propositions de tracé. Les autres existent dans le kit.','degrade dessine trois bandes de plus en plus claires dans un cadre. styles, quatre pastilles, sert seulement aux langages écartés I1, I2 et I4.']);
  const T='Tranché par la revue. ', M='Décidé par le mainteneur. ';
  const questions=[
    ['Q1. Quelle largeur par défaut et quelle largeur minimale ?', '520 px par défaut. Minimum 400 px ou 520 px.', `${T}520 px par défaut et au minimum. Le diff du kit garde ses deux colonnes à partir de 520 px.`],
    ['Q2. Où ouvrir le détail des changements ?', 'Décidée.', `${M}Dans la feuille, collée en haut avec la marge du socle. La revue lui donne une hauteur fixe, pour que rien ne bouge d’un filtre à l’autre.`],
    ['Q3. Où lire le point qui bloque le mode Tokens ?', 'Décidée.', `${M}Dans sa collection. Le pied porte l’étiquette « 1 point à corriger », qui montre le constat au clic.`],
    ['Q4. Comment nommer les colonnes ?', 'Publié et Dans Figma. Avant et Après. Publié et Après la publication.', `${T}Publié et Après la publication. La paire suit Aujourd’hui et Après l’application de Nomenclature : l’état présent, puis l’effet du geste.`],
    ['Q5. Actualiser devient-il un bouton à icône dans les autres plugins ?', 'Décidée.', `${M}Architect adopte le signe synchroniser dans le même bouton que son engrenage. Palettes n’a pas de bouton Actualiser.`],
    ['Q6. Sans dépôt, quel contenu ouvrir dans le tiroir ?', 'Le formulaire, 5 gestes. La liste, 6 gestes.', `${T}Le formulaire. Sans dépôt, la liste n’offrirait qu’un choix.`],
    ['Q7. Jusqu’où le tiroir recouvre-t-il le corps ?', '460 px et 62 % de la hauteur. Une autre borne.', `${T}La plus petite des deux. La barre et le haut du corps restent visibles.`],
    ['Q8. L’export local devient-il une destination ?', 'Destination du pied. Interrupteur dans Réglages.', `${T}Une destination du pied. Le designer voit où part le fichier avant d’agir.`],
    ['Q9. Palettes adopte-t-il le pied et le tiroir ?', 'Dans P49. Dans une piste à part.', `${T}Dans une piste à part. Palettes n’a pas de dépôt.`],
    ['Q10. Quand intégrer les styles de P47 ?', 'Décidée.', `${M}Dans cette proposition, avec les cartes de P47.`],
    ['Q11. Le pied publié garde-t-il Publier grisé ?', 'Garder le bouton. Retirer le bouton.', `${T}Retirer le bouton. Un bouton grisé laisse croire qu’il manque un geste.`],
    ['Q12. Comment annoncer une collection décochée ?', 'Le compte. Le compte et la destination. Le détail.', `${T}Le compte rouge sur la carte, et une ligne dans la feuille. Le détail des 44 variables reste fermé.`],
    ['Q13. Que montre une destination dans le tiroir ?', 'Le nom. Le nom, la branche et la forge.', `${T}Le nom, la branche et la forge. Deux dépôts au nom proche se distinguent.`],
    ['Q14. Comment ouvrir les changements depuis l’écran principal ?', 'Décidée.', `${M}Par la bande d’aujourd’hui, qui ouvre la feuille au lieu de se déplier. Aucune pastille de filtre sur l’écran principal.`],
    ['Q15. Quelle forme de ligne retenir dans la feuille ?', 'Diff d’Architect sur une ligne. Tableau à deux colonnes. Rangée par nature.', `${T}Le tableau à deux colonnes. C’est la forme validée de Nomenclature, sans fond de ligne.`],
    ['Q16. Publié prend-il une étiquette verte dans le pied ?', 'Ligne fixe en ton tenu. Texte et signe actuels.', `${T}La ligne fixe en ton tenu. Le pied dit son état sous la même forme, bloqué ou publié.`],
    ['Q17. Une sorte sans style garde-t-elle sa carte ?', 'Carte absente. Carte vide. Carte désactivée.', `${T}Carte absente, comme le recommande P47. Une carte vide n’offre aucun choix.`],
    ['Q18. Comment choisir les styles sans dossier ?', 'Une rangée Sans dossier. Une sélection directe sur la carte.', `${T}La rangée Sans dossier, comme le recommande P47. Chaque carte garde la même forme.`],
    ['Q19. Comment nommer les sortes ?', 'Textes, Ombres, Dégradés. Styles de texte, Styles d’ombre, Styles de dégradé.', `${T}Textes, Ombres et Dégradés, sous le titre Styles. Le titre évite de répéter le mot.`],
    ['Q20. Où pointe le chevron de la bande des changements ?', 'Vers le bas. À droite.', `${T}À droite. La bande mène à une feuille, comme une entrée de navigation. Elle ne déplie rien sur place.`],
    ['Q21. Le pied de la feuille reste-t-il vide ?', 'Vide. La base comparée. Un bouton Fermer.', `${T}La base comparée. La croix de la tête ferme déjà la feuille.`],
    ['Q22. Styles et collections sont-ils au même niveau ?', 'A, trois sections sœurs. B, deux groupes. C, deux vues. D, dépendances visibles.', `${T}B, deux groupes, Variables puis Styles. Figma et les outils du marché séparent variables et styles. La library fournit des variables et rejoint les collections.`],
    ['Q23. Une tête de groupe porte-t-elle une case ?', 'Une case de groupe. Aucune case.', `${T}Aucune case. Chaque carte a la sienne, et une case de groupe retirerait 85 variables d’un clic.`],
    ['Q24. Quel langage visuel distingue les cartes ?', 'I0 aucun signe. I1 par groupe. I2 par famille. I3 par sorte. I4 par sorte et par groupe.', `${T}I3, un signe gris de 16 px par sorte sur chaque carte. Le signe dit la sorte là où le designer choisit, et la feuille reprend les mêmes signes.`],
    ['Q25. Quels signes prendre ?', 'Signes du kit. Signes neufs.', `${T}variable pour une collection, library pour une library, text-style pour Textes, usage-effet pour Ombres. degrade est neuf, car le kit n’a pas de signe de dégradé.`],
    ['Q26. Quand montrer la dépendance d’un style à une collection ?', 'Toujours. Seulement quand une collection décochée change des styles.', `${T}Seulement quand elle change quelque chose. Sans perte, une ligne grise. Avec perte, la forme bloquante d’une collection.`],
    ['Q27. Une carte sans changement affiche-t-elle 0 ?', 'Afficher 0 changements. Taire le compte.', `${T}Taire le compte. Un zéro ne demande aucun geste.`],
  ];
  window.QUESTIONS_G=questions;
  for(const question of questions){const tr=R.el('tr');question.forEach(t=>tr.append(R.el('td','',t)));document.getElementById('table-questions').append(tr);}
  window.addEventListener('load',()=>{document.documentElement.dataset.maquette='prete';});
})();
