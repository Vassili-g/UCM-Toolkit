/* Les DOM figés du lot E servent les scénarios. Le lot G compare trois lectures du même détail. */
(() => {
  const R = window.REFONTE;
  const P = window.PROPOSITION = {};
  P.icon = (nom, libelle) => {
    const b = R.clone('tokens-collections', '.icon-button');
    b.type = 'button'; b.title = libelle; b.setAttribute('aria-label', libelle);
    const svg = R.knSigne(nom, 12); svg.removeAttribute('class');
    if(nom!=='reglages') svg.querySelectorAll('path').forEach(e => e.setAttribute('fill', 'none'));
    b.replaceChildren(svg); return b;
  };
  P.types = {
    'type-color': '<path d="M8 2s4.6 4.9 4.6 7.9a4.6 4.6 0 0 1-9.2 0C3.4 6.9 8 2 8 2z"/>',
    'type-number': '<path d="M6.2 2.5 5 13.5M11 2.5l-1.2 11M2.8 6h10.7M2.5 10h10.7"/>',
    'type-string': '<path d="M4.5 4.5C3.4 5.3 3 6.5 3 8v3h2.6V8H3M10 4.5C8.9 5.3 8.5 6.5 8.5 8v3h2.6V8H8.5"/>',
    'type-boolean': '<rect x="1.5" y="4.5" width="13" height="7" rx="3.5"/><circle cx="11" cy="8" r="1.8" fill="currentColor"/>',
  };
  P.signesStyle = {
    'text-style': '<text x="8" y="12" font-size="10.5" text-anchor="middle" font-weight="650">Aa</text>',
    'usage-effet': '<rect x="2.5" y="2.5" width="8.5" height="8.5" rx="1.5"/><path d="M13.5 5.5v7a1 1 0 0 1-1 1h-7"/>',
  };
  P.signeType = type => {
    const e = R.el('span', 'signe');
    const svg = R.chevron(); svg.removeAttribute('class'); svg.innerHTML = P.types[type] || P.signesStyle[type];
    e.dataset.signe = type; e.title = type.startsWith('type-') ? type.slice(5) : type; e.append(svg); return e;
  };
  P.valeurs = {
    primitives: [
      ['espacement/cran-4', 'number', 'modifiee', '16', '20', 'desk.'],
      ['espacement/cran-9', 'number', 'retiree', '36', 'retirée'],
      ['rayon/moyen', 'number', 'nouvelle', '—', '6'],
    ],
    theme: [
      ['bordure/base', 'color', 'renommee', 'bordure/defaut', 'bordure/base'],
      ['espace/grand', 'number', 'modifiee', '24', '32', 'desk.'],
      ['focus/anneau', 'color', 'nouvelle', '—', 'bleu/500'],
      ['fond/page', 'color', 'modifiee', 'blanc', 'gris/50'],
      ['texte/discret', 'color', 'modifiee', 'gris/500', 'ardoise/500'],
      ['texte/fort', 'color', 'modifiee', 'gris/900', 'noir'],
      ['fond/survol', 'color', 'nouvelle', '—', 'gris/100'],
    ],
    Textes: [['Corps / Normal', 'text-style', 'modifiee', '16 px', '18 px', '', 'taille']],
    Ombres: [['Menu', 'usage-effet', 'retiree', '—', '—']],
  };
  const modeleArchitect = new DOMParser().parseFromString(window.GALERIES.architect['a-appliquer-depliee'].corps, 'text/html');
  P.valeur = (texte, couleur) => {
    const e = R.el('span', 'pf-valeur');
    if (couleur && !['—', 'retirée'].includes(texte) && !texte.startsWith('bordure/')) {
      const pastille = R.clone('tokens-changements-depliee', '.puce-couleur');
      const couleurs = {blanc:'white',noir:'black','bleu/500':'royalblue','gris/50':'whitesmoke','gris/100':'gainsboro','gris/500':'gray','gris/900':'#171717','ardoise/500':'slategray'};
      pastille.style.background = couleurs[texte]; e.append(pastille);
    }
    e.append(document.createTextNode(texte)); return e;
  };
  P.natures = {
    nouvelle: ['Nouvelles', 'ajouter'], modifiee: ['Modifiées', 'modifie'],
    renommee: ['Renommées', 'fleche'], retiree: ['Retirées', 'retirer'],
  };
  P.fleche = () => {
    const fleche = R.el('span', 'fleche', '→'); fleche.setAttribute('aria-hidden', 'true'); return fleche;
  };
  P.filtres = (detail, nature) => {
    detail.querySelectorAll('.pf-variable,[data-sous-groupe],[data-retrait-collection]').forEach(ligne => {
      ligne.hidden = nature !== 'tout' && ligne.dataset.nature !== nature;
    });
    detail.querySelectorAll('.pf-groupe').forEach(groupe => {
      groupe.hidden = ![...groupe.querySelectorAll('.pf-variable,[data-retrait-collection]')].some(ligne => !ligne.hidden);
    });
    detail.querySelectorAll('[data-filtre]').forEach(bouton => {
      const actif = bouton.dataset.filtre === nature;
      bouton.classList.toggle('actif', actif); bouton.setAttribute('aria-pressed', String(actif));
    });
  };
  P.chemin = ([chemin,,nature,avant,apres], comparer = false) => {
    const nom = R.el('span', 'ch');
    if (nature === 'renommee' && comparer) {
      const anciens = avant.split('/'), nouveaux = apres.split('/');
      nouveaux.forEach((segment, i) => {
        if (i) nom.append(document.createTextNode('/'));
        if (segment === anciens[i]) nom.append(document.createTextNode(segment));
        else nom.append(R.el('span', 'seg-ancien', anciens[i]), document.createTextNode(' '), R.el('span', 'seg-nouveau', segment));
      });
    } else nom.append(R.el('span', nature === 'nouvelle' ? 'seg-nouveau' : nature === 'retiree' ? 'seg-ancien' : '', chemin));
    return nom;
  };
  P.valeurMarquee = (texte, type, marque = '') => {
    const valeur = P.valeur(texte, type === 'color');
    if (marque) valeur.classList.add(marque); return valeur;
  };
  P.ligne = (donnee, forme) => {
    const [,type,nature,avant,apres,mode,champ] = donnee;
    const ligne = R.el('div', `pf-variable pf-${forme}`); ligne.dataset.nature = nature;
    const tete = R.el('div', 'pf-variable-tete'); tete.append(P.signeType(P.signesStyle[type] ? type : `type-${type}`), P.chemin(donnee, forme !== 'tableau'));
    if (mode) tete.append(R.el('span', 'chg-mode', mode));
    if (champ) tete.append(R.el('span', 'pf-champ', champ));
    ligne.append(tete);
    if (forme === 'tableau') {
      const diff = modeleArchitect.querySelector('.diff').cloneNode(true); diff.className = 'diff sans-case';
      const gauche = R.el('span', 'chemin'), droite = R.el('span', 'chemin-apres');
      gauche.append(P.valeurMarquee(avant, type, nature === 'nouvelle' ? '' : 'seg-ancien'));
      droite.append(P.valeurMarquee(nature === 'retiree' ? '—' : apres, type, nature === 'retiree' ? '' : 'seg-nouveau'));
      diff.replaceChildren(gauche, droite); ligne.append(diff);
    } else if (nature !== 'renommee') {
      const valeurs = R.el('span', 'pf-valeurs');
      if (nature !== 'nouvelle' && avant !== '—') valeurs.append(P.valeurMarquee(avant, type, 'seg-ancien'));
      if (nature === 'modifiee') valeurs.append(P.fleche());
      if (nature !== 'retiree') valeurs.append(P.valeurMarquee(apres, type, 'seg-nouveau'));
      ligne.append(valeurs);
    }
    return ligne;
  };
  P.groupe = (nom, forme) => {
    const groupe = R.el('section', 'pf-groupe'); groupe.dataset.groupe = nom;
    const titre = R.clone('tokens-collections', '.intertitre');
    R.texte(titre, 'h2', nom); titre.append(R.el('span', 'nombre', String(P.valeurs[nom].length))); groupe.append(titre);
    if (forme === 'tableau') {
      const colonnes = modeleArchitect.querySelector('.colonnes-tete').cloneNode(true);
      colonnes.className = 'colonnes-tete sans-case'; colonnes.replaceChildren(R.el('span','','Publié'), R.el('span','','Dans Figma'));
      const legende = R.el('div', 'pf-tableau-legende'); legende.append(R.el('span', 'meta', 'Variable'), colonnes); groupe.append(legende);
    }
    if (forme === 'nature') {
      for (const [nature, [libelle, signe]] of Object.entries(P.natures)) {
        const donnees = P.valeurs[nom].filter(donnee => donnee[2] === nature); if (!donnees.length) continue;
        const sousGroupe = R.el('section', 'pf-sous-groupe'); sousGroupe.dataset.sousGroupe = ''; sousGroupe.dataset.nature = nature;
        const tete = R.el('h3', 'pf-nature-titre'); tete.append(signe === 'fleche' ? P.fleche() : R.knSigne(signe, 12), document.createTextNode(libelle));
        sousGroupe.append(tete, ...donnees.map(donnee => P.ligne(donnee, forme))); groupe.append(sousGroupe);
      }
    } else {
      groupe.append(...P.valeurs[nom].map(donnee => P.ligne(donnee, forme)));
    }
    return groupe;
  };
  P.detail = (forme = 'architect', filtre = 'tout') => {
    const d = R.el('div', `pf-detail pf-forme-${forme}`); const liste = R.el('div', 'pf-liste');
    liste.append(P.groupe('primitives', forme), P.groupe('theme', forme));
    const brands = R.el('section','pf-groupe');
    const titre = R.clone('tokens-collections','.intertitre'); R.texte(titre,'h2','brands');
    const retrait = R.el('p', 'kn-base pf-retrait', '44 variables retirées du dépôt'); retrait.dataset.retraitCollection = ''; retrait.dataset.nature = 'retiree';
    brands.append(titre, retrait); liste.append(brands, P.groupe('Textes', forme), P.groupe('Ombres', forme));
    const filtres = R.knFiltres(); const comptes = {tout:'56',modifiee:'6',nouvelle:'3',renommee:'1',retiree:'46'};
    filtres.querySelectorAll('[data-filtre]').forEach(bouton => { R.texte(bouton, '.nombre', comptes[bouton.dataset.filtre]); bouton.setAttribute('aria-label', bouton.textContent.trim().replace(/\s+/g,' ')); });
    d.append(filtres, liste); P.filtres(d, filtre); return d;
  };
  P.entree = () => {
    const bloc = R.el('section','pf-changements');
    const voir = R.knBouton('Voir les 56 changements depuis la dernière publication', 'secondary');
    voir.dataset.detail = ''; voir.setAttribute('aria-expanded','false'); voir.setAttribute('aria-haspopup','dialog');
    bloc.append(voir); return bloc;
  };
  P.collection = (nom, {bloque=false,ouverte=nom==='theme',constat=false}={}) => {
    const carte=R.carteOrigine(nom,ouverte); const droite=carte.querySelector('.droite');
    droite.prepend(R.knCompte(nom==='primitives'?3:nom==='theme'?7:44,nom==='brands'));
    if(bloque) {
      const badge=R.clone('tokens-constat-collection','.pastille-compte'); badge.textContent='1'; badge.title='1 point bloquant'; droite.prepend(badge);
    }
    let corps=carte.querySelector('.noms-corps');
    if(!corps) {corps=R.el('div','noms-corps'); carte.append(corps);}
    if(constat) corps.prepend(R.clone('tokens-points-bloquants','.carte-constat'));
    corps.hidden=!ouverte; carte.querySelector('.tete-bouton').setAttribute('aria-expanded',String(ouverte)); return carte;
  };
  P.carteStyle = nom => {
    const donnees = {
      Textes: { nombre:24, dossiers:[['Bureau',8],['Tablette',8],['Mobile',8]], styles:['Titre / Grand','Titre / Moyen','Titre / Petit','Corps / Normal','Corps / Fort','Légende / Normal','Bouton / Normal','Note / Normal'] },
      Ombres: { nombre:3, dossiers:[['Sans dossier',3]], styles:['Carte','Menu','Dialogue'] },
      Dégradés: { nombre:1, dossiers:[['Sans dossier',1]], styles:['Aube'] },
    }[nom];
    const carte = R.carteOrigine('theme', true); carte.removeAttribute('data-collection'); carte.dataset.style = nom;
    R.texte(carte, '.nom', nom); R.texte(carte, '.meta', `${donnees.nombre} ${donnees.nombre === 1 ? 'style' : 'styles'}`);
    const choix = carte.querySelector('.tete > input'); choix.checked = true; choix.setAttribute('checked',''); choix.setAttribute('aria-label',`Publier les styles ${nom}`);
    const compte = R.knCompte(nom === 'Dégradés' ? 0 : 1);
    if(nom !== 'Dégradés') compte.lastChild.textContent = ' changement';
    carte.querySelector('.droite').prepend(compte);
    const corps = carte.querySelector('.noms-corps'), modele = corps.querySelector('.rang').cloneNode(true);
    corps.replaceChildren(R.el('p','sous','Dossiers'));
    for (const [dossier, compte] of donnees.dossiers) {
      const ligne = modele.cloneNode(true), caseDossier = ligne.querySelector('input');
      caseDossier.checked = true; caseDossier.setAttribute('checked',''); caseDossier.setAttribute('aria-label',`${nom}, ${dossier}`);
      ligne.querySelector('span').replaceChildren(document.createTextNode(dossier), R.el('span','compte',String(compte)));
      ligne.title = nom === 'Textes' ? donnees.styles.map(style => `${dossier} / ${style}`).join('\n') : donnees.styles.join(', ');
      corps.append(ligne);
    }
    corps.hidden = nom !== 'Textes'; carte.querySelector('.tete-bouton').setAttribute('aria-expanded',String(!corps.hidden)); return carte;
  };
  P.pied = ({etat='pret',local=false,desactive=false,composant=false}={}) => {
    const pied=R.knPied({deux:true,etat,panneau:desactive}); pied.classList.add('pf-pied');
    const destination=pied.querySelector('.kn-selecteur'); destination.removeAttribute('data-selecteur'); destination.dataset.destinationF='';
    destination.setAttribute('aria-haspopup','dialog'); pied.querySelector('.kn-menu').remove();
    if(local) { destination.querySelector('.kn-signe').replaceWith(R.knSigne('telecharger')); R.texte(destination,'.kn-destination-nom','Sur ce poste'); destination.querySelector('.kn-branche').remove(); destination.title='Sur ce poste'; destination.setAttribute('aria-label','Destination, Sur ce poste'); destination.dataset.sansDepot=''; }
    if(etat==='bloque') {
      pied.querySelector('.kn-pied-etat').classList.add('jeton', 'petit', 'jeton-retire', 'pf-etiquette');
    }
    if(etat==='publie') pied.querySelector('.kn-pied-etat').classList.add('jeton', 'petit', 'jeton-retenu', 'pf-etiquette');
    if(composant && etat==='pret') R.texte(pied,'.kn-pied-etat','Button / Primary');
    if(!composant && etat==='pret') R.texte(pied,'.kn-pied-etat','85 variables · 28 styles');
    if(local) R.texte(pied,'.btn-primary span','Télécharger');
    return pied;
  };
  P.tiroir = (genre='liste',vide=false) => {
    const tiroir=R.el('section','pf-tiroir'); tiroir.setAttribute('role','dialog'); tiroir.setAttribute('aria-label',genre==='liste'?'Destination':genre==='formulaire'?'Ajouter un dépôt':genre==='bloquant'?'Point à corriger':'Gérer les dépôts');
    const tete=R.clone('tokens-collections','.intertitre'); R.texte(tete,'h2',tiroir.getAttribute('aria-label'));
    const fermer=P.icon('fermer','Fermer'); fermer.dataset.fermerF=''; tete.append(fermer);
    const corps=R.el('div','pf-tiroir-corps');
    if(genre==='liste') {
      const menu=R.knDestination({ouverte:true}).querySelector('.kn-menu'); menu.removeAttribute('role');
      menu.querySelectorAll('[data-destination]').forEach(option => {
        option.removeAttribute('role');
        if (!['Ajouter un dépôt', 'Gérer les dépôts'].includes(option.dataset.destination)) {
          option.classList.add('pf-option-destination'); option.setAttribute('aria-pressed', String(option.getAttribute('aria-checked') === 'true'));
        }
        option.removeAttribute('aria-checked');
      }); corps.append(menu);
    } else if(genre==='formulaire') {
      const f=R.formulaire(true); f.querySelector('.carte-depot-entete').remove();
      if(vide) f.querySelectorAll('input').forEach(e=>{if(e.name!=='baseBranch'){e.value='';e.setAttribute('value','');}});
      f.querySelector('[data-fermer-panneau]').removeAttribute('data-fermer-panneau');
      f.querySelector('.btn-secondary').dataset.annulerF=''; f.querySelector('.btn-primary').dataset.enregistrerF=''; corps.append(f);
    } else if(genre==='gestion') {
      const panneau=R.panneauB('depots').querySelector('.kn-panneau'); panneau.querySelector('.intertitre').remove();
      panneau.querySelectorAll('[data-panneau]').forEach(e=>{e.removeAttribute('data-panneau');e.dataset.ajouterF='';}); corps.append(panneau);
    } else corps.append(R.clone('tokens-points-bloquants','.carte-constat'));
    tiroir.append(tete,corps); return tiroir;
  };
  P.feuille = (forme = 'architect', filtre = 'tout') => {
    const voile=R.el('div','feuille-voile'); const feuille=R.el('section','feuille');
    feuille.setAttribute('role','dialog'); feuille.setAttribute('aria-modal','true'); feuille.setAttribute('aria-labelledby','titre-feuille');
    const tete=R.el('header','feuille-entete'); const titre=R.el('h2','feuille-titre','Changements'); titre.id='titre-feuille';
    const retour=R.el('button','feuille-retour'); retour.type='button'; retour.setAttribute('aria-label','Retour'); retour.hidden=true;
    const fermer=R.el('button','feuille-fermer','×'); fermer.type='button'; fermer.setAttribute('aria-label','Fermer'); fermer.dataset.fermerFeuille='';
    tete.append(retour,titre,fermer); const corps=R.el('div','feuille-corps'); corps.append(P.detail(forme, filtre));
    feuille.append(tete,corps,R.el('footer','feuille-pied')); voile.append(feuille); return voile;
  };
  P.reglages = () => {
    const panneau=R.panneauB('reglages').querySelector('.kn-panneau');
    const fermer=P.icon('fermer','Fermer'); fermer.dataset.fermerReglages=''; panneau.querySelector('.kn-icone').replaceWith(fermer); return panneau;
  };
  P.ecran = ({scenario='S1',detail='',forme='architect',filtre='tout',blocage='',tiroir='',reglages=false}={}) => {
    const composant=scenario==='S3'; const bloque=scenario==='S2'||composant; const local=scenario==='S5'||scenario==='S6';
    const doc=composant?R.composant('0','S3'):R.tokens('0',scenario); const app=doc.getElementById('app');
    const barre=doc.querySelector('.barre-lecture'); const refresh=P.icon('synchroniser','Actualiser'); refresh.dataset.actualiserF='';
    const settings=P.icon('reglages','Réglages'); settings.dataset.reglagesF=''; barre.replaceChildren(refresh,settings);
    if(!composant) {
      const vue=doc.querySelector('.vue-tokens'); const liste=R.el('div','tokens-collections'); liste.append(R.clone('tokens-collections','.intertitre'));
      for(const nom of ['primitives','theme','brands']) liste.append(P.collection(nom,{bloque:bloque&&nom==='primitives',ouverte:nom==='theme'||(nom==='primitives'&&blocage==='collection'),constat:nom==='primitives'&&blocage==='collection'}));
      const styles = R.clone('tokens-collections','.intertitre'); R.texte(styles,'h2','Styles'); liste.append(styles);
      for (const nom of ['Textes','Ombres','Dégradés']) liste.append(P.carteStyle(nom));
      const libraries=R.clone('tokens-collections','.intertitre'); R.texte(libraries,'h2','Libraries'); liste.append(libraries,R.carteOrigine('Fondations inventées'));
      vue.replaceChildren(P.entree(),liste);
    }
    const pied=P.pied({etat:bloque?'bloque':'pret',local,desactive:reglages,composant}); doc.querySelector('.pied-publication').replaceWith(pied);
    app.dataset.formeDetail=forme;
    if(tiroir) {pied.append(P.tiroir(tiroir));pied.querySelector('[data-destination-f]').setAttribute('aria-expanded','true');}
    if(detail==='feuille') {app.append(P.feuille(forme, filtre));app.querySelector('[data-detail]').setAttribute('aria-expanded','true');}
    if(reglages) doc.querySelector('.travail').replaceChildren(P.reglages());
    return {doc,marques:[]};
  };
  P.monter = (parent,id,titre,resultat,notes=[],actuel=false) => {
    const figure=R.el('figure',actuel?'pf-actuel':'pf-propose'); figure.append(R.el('h3','',titre));
    const cadre=R.el('iframe'); cadre.id=id; cadre.title=titre; cadre.style.width=actuel?'380px':'520px'; figure.append(cadre);
    const legende=R.el('figcaption'); const liste=R.el('ul');
    for(const [n,texte] of resultat.marques) {const li=R.el('li','',`${n}. ${texte}`);li.dataset.legende=n;liste.append(li);}
    legende.append(liste); notes.forEach(n=>legende.append(R.el('p','',n))); figure.append(legende); parent.append(figure);
    cadre.addEventListener('load',()=>{
      const d=cadre.contentDocument;
      const resize=()=>{cadre.style.height=`${Math.ceil(d.getElementById('app').getBoundingClientRect().height+8)}px`;};
      let ouvreur=null; let travailSauve=null; let actionAvantReglages=false;
      const fermerTiroir=()=>{d.querySelector('.pf-tiroir')?.remove();const b=d.querySelector('[data-destination-f]');b?.setAttribute('aria-expanded','false');ouvreur?.focus();};
      const ouvrirTiroir=(genre,vide=false)=>{
        d.querySelector('.pf-tiroir')?.remove();d.querySelector('.pf-pied').append(d.importNode(P.tiroir(genre,vide),true));
        const destination=d.querySelector('[data-destination-f]');destination.setAttribute('aria-expanded','true');
        if(genre==='liste')d.querySelectorAll('.pf-tiroir [data-destination]').forEach(b=>{
          const nom=b.dataset.destination;if(['Ajouter un dépôt','Gérer les dépôts'].includes(nom))return;
          const actif=(nom==='Télécharger sur ce poste'?'Sur ce poste':nom)===destination.querySelector('.kn-destination-nom').textContent;
          b.setAttribute('aria-pressed',String(actif));b.querySelector('.ico')?.remove();if(actif)b.append(R.severite(false));
        });
        d.querySelector('.pf-tiroir .icon-button').focus();
      };
      const fermerFeuille=()=>{d.querySelector('.feuille-voile')?.remove();d.querySelector('.travail').inert=false;d.querySelector('.pf-pied').inert=false;d.querySelector('.header').inert=false;const bouton=d.querySelector('[data-detail]');bouton?.setAttribute('aria-expanded','false');(ouvreur||bouton)?.focus();};
      const focusFeuille=()=>{d.querySelector('.travail').inert=true;d.querySelector('.pf-pied').inert=true;d.querySelector('.header').inert=true;d.querySelector('.feuille-fermer').focus();};
      if(d.querySelector('.feuille-voile')) focusFeuille();
      d.addEventListener('click',e=>{
        const t=e.target;
        const detail=t.closest('[data-detail]');
        if(detail) {
          ouvreur=detail;
          d.getElementById('app').append(d.importNode(P.feuille(d.getElementById('app').dataset.formeDetail),true));detail.setAttribute('aria-expanded','true');focusFeuille();
        }
        const destination=t.closest('[data-destination-f]');
        if(destination) {ouvreur=destination;if(d.querySelector('.pf-tiroir')) fermerTiroir();else ouvrirTiroir(destination.hasAttribute('data-sans-depot')?'formulaire':'liste',destination.hasAttribute('data-sans-depot'));}
        if(t.closest('[data-voir-blocage]')) {ouvreur=t.closest('button');ouvrirTiroir('bloquant');}
        if(t.closest('[data-fermer-f],[data-annuler-f]')) fermerTiroir();
        if(t.closest('[data-fermer-feuille]')) fermerFeuille();
        if(t.closest('[data-ajouter-f]')) ouvrirTiroir('formulaire',true);
        const option=t.closest('[data-destination]');
        if(option) {
          const nom=option.dataset.destination;
          if(nom==='Ajouter un dépôt') ouvrirTiroir('formulaire',true);
          else if(nom==='Gérer les dépôts') ouvrirTiroir('gestion');
          else {
            const local=nom==='Télécharger sur ce poste'; const b=d.querySelector('[data-destination-f]');
            b.replaceChildren(R.knSigne(local?'telecharger':'depot'),R.el('span','kn-destination-nom',local?'Sur ce poste':nom));
            if(!local)b.append(R.el('span','kn-branche',nom===R.donnees.gitlab?R.donnees.brancheGitlab:'main'));
            b.append(R.chevron());b.title=local?'Sur ce poste':nom;b.setAttribute('aria-label',`Destination, ${b.title}`);
            R.texte(d.querySelector('.pf-pied'),'.btn-primary span',local?'Télécharger':'Publier');fermerTiroir();
          }
        }
        if(t.closest('[data-enregistrer-f]')) {
          const f=d.querySelector('.pf-tiroir');const adresse=f.querySelector('[name="repoUrl"]');const jeton=f.querySelector('[name="jeton"]');
          f.querySelectorAll('.field-error').forEach(e=>e.remove());
          if(!adresse.value||!jeton.value) {const input=!adresse.value?adresse:jeton;input.setAttribute('aria-invalid','true');input.closest('label').append(R.el('span','field-error',!adresse.value?'Renseignez l’adresse du dépôt.':'Renseignez le jeton du dépôt.'));input.focus();}
          else {const b=d.querySelector('[data-destination-f]');b.removeAttribute('data-sans-depot');b.replaceChildren(R.knSigne('depot'),R.el('span','kn-destination-nom',R.donnees.depot),R.el('span','kn-branche','main'),R.chevron());b.title=R.donnees.depot;b.setAttribute('aria-label',`Destination, ${R.donnees.depot}`);R.texte(d.querySelector('.pf-pied'),'.btn-primary span','Publier');fermerTiroir();}
        }
        const reglages=t.closest('[data-reglages-f]');
        if(reglages) {ouvreur=reglages;fermerTiroir();const travail=d.querySelector('.travail');travailSauve=travail.cloneNode(true);actionAvantReglages=d.querySelector('.pf-pied .btn-primary').disabled;travail.replaceChildren(d.importNode(P.reglages(),true));d.querySelector('[data-destination-f]').disabled=true;d.querySelector('.pf-pied .btn-primary').disabled=true;}
        if(t.closest('[data-fermer-reglages]')) {if(travailSauve)d.querySelector('.travail').replaceWith(travailSauve);else d.querySelector('.travail').replaceWith(d.importNode(P.ecran().doc.querySelector('.travail'),true));d.querySelector('[data-destination-f]').disabled=false;d.querySelector('.pf-pied .btn-primary').disabled=actionAvantReglages;ouvreur?.focus();}
        const tete=t.closest('.tete-bouton');if(tete){const corps=tete.closest('.carte').querySelector('.noms-corps');if(corps){corps.hidden=!corps.hidden;tete.setAttribute('aria-expanded',String(!corps.hidden));}}
        const filtre=t.closest('[data-filtre]');if(filtre){const conteneur=filtre.closest('.pf-detail');if(conteneur)P.filtres(conteneur,filtre.dataset.filtre);}
        if(t.closest('.pf-pied .btn-primary'))e.preventDefault();resize();
      });
      d.addEventListener('keydown',e=>{
        if(e.key==='Escape'){if(d.querySelector('.feuille-voile'))fermerFeuille();else fermerTiroir();}
        if(e.key==='Tab'&&d.querySelector('.feuille-voile')){const boutons=[...d.querySelector('.feuille').querySelectorAll('button,input,a[href]')].filter(e=>!e.hidden&&!e.disabled);const i=boutons.indexOf(d.activeElement);if((e.shiftKey&&i===0)||(!e.shiftKey&&i===boutons.length-1)){e.preventDefault();boutons[e.shiftKey?boutons.length-1:0].focus();}}
      });
      new ResizeObserver(resize).observe(d.getElementById('app'));resize();cadre.dataset.pret='oui';
    });
    const css=['galerie/refonte-exporter.css','kit-neuf.css','maquette-pistes.css'].map(p=>`<link rel="stylesheet" href="${new URL(p,location.href).href}">`).join('');
    cadre.srcdoc=`<!doctype html><html lang="fr" class="instantane ${actuel?'pf-aujourdhui':'proposition'} ${id.startsWith('kit-')?'pf-planche':''}"><head><meta charset="utf-8">${css}</head><body>${resultat.doc.body.innerHTML}</body></html>`;
    return cadre;
  };
  P.rang=(id,titre,phrase,actuel=true)=>{const colonnes=R.rang(id,titre,phrase);colonnes.classList.add(actuel?'pf-comparaison':'pf-trois');return colonnes;};
  P.marquer=(r,selecteur,n,texte)=>{R.marquer(r,selecteur,n,texte);return r;};
  P.commun=(r)=>{P.marquer(r,'.barre-lecture','1','Actualiser et Réglages reprennent le même bouton à icône du socle.');P.marquer(r,'.pf-pied','2','Le pied regroupe la destination, l’état et l’action sur une surface relevée.');return r;};
  P.actuel=(s)=>({doc:s==='S6'?R.configuration('0'):s==='S3'?R.composant('0','S3'):R.tokens('0',s),marques:[]});
  let rang=P.rang('S1','Publier des tokens modifiés','Le choix des collections reste séparé des changements.');
  P.monter(rang,'S1-actuel','Aujourd’hui',P.actuel('S1'),['Les données reprennent celles du lot E.'],true);
  let r=P.commun(P.ecran());P.marquer(r,'.pf-changements','3','Le bouton secondaire ouvre les 56 changements depuis la dernière publication.');P.marquer(r,'[data-collection="theme"] .droite','4','Le compte précède le chevron. Les dossiers et les modes gardent leur forme.');
  P.monter(rang,'S1-proposition','Proposition',r,['Button secondary donne une action explicite sur une ligne à 520 px. Le bouton occupe la largeur avant Collections. La bande du kit suggérerait un repli sur place.']);
  rang=P.rang('S1b','Lire le détail des changements','Comparez les trois formes avec Tout, puis avec Nouvelles. La tête reste à 16 px du haut de la fenêtre.',false);
  P.propositions = [
    ['architect', '1 · Diff d’Architect', 'Gain. Seuls les segments et les valeurs qui changent prennent une couleur. Le renommage reste dans son chemin.', 'Perte. Les valeurs ne sont pas alignées entre les lignes.'],
    ['tableau', '2 · Tableau à deux colonnes', 'Gain. Publié et Dans Figma alignent les valeurs de chaque variable sur une ligne à 520 px.', 'Perte. Le chemin du renommage se répète dans les deux colonnes.'],
    ['nature', '3 · Rangée par nature', 'Gain. Les sous-groupes séparent les ajouts, les modifications, les renommages et les retraits.', 'Perte. Les sous-titres occupent de la hauteur et séparent les chemins d’une collection.'],
  ];
  for (const filtre of ['tout', 'nouvelle']) {
    for (const [forme, titre, gain, perte] of P.propositions) {
      r=P.ecran({detail:'feuille',forme,filtre});
      P.marquer(r,'.feuille','1','La feuille garde sa tête et ses filtres en haut. La liste défile dessous.');
      P.monter(rang,`S1b-${forme}-${filtre}`,`${titre} · ${filtre==='tout'?'Tout':'Nouvelles'}`,r,[gain,perte]);
    }
  }
  rang=P.rang('S2','Une collection bloque','Le constat se lit dans la collection concernée.');
  P.monter(rang,'S2-actuel','Aujourd’hui',P.actuel('S2'),['État tokens-points-bloquants.'],true);
  r=P.commun(P.ecran({scenario:'S2',blocage:'collection'}));P.marquer(r,'[data-collection="primitives"]','3','Le constat se lit dans primitives dépliée. Le compte reste visible dans sa tête.');
  P.monter(rang,'S2-collection','Dans la collection',r,['Le pied reprend Jeton petit, ton retiré, avec le signe bloquant. Le fond danger porte « 1 point à corriger ». La collection primitives montre le constat.']);
  rang=P.rang('S3','Le mode Composant','Le corps du mode Composant ne change pas. L’écran publié S4 suit la même règle.');
  P.monter(rang,'S3-actuel','Aujourd’hui',P.actuel('S3'),['Le lot E compose les deux points À vérifier depuis les constats actuels.'],true);
  P.monter(rang,'S3-proposition','Proposition',P.commun(P.ecran({scenario:'S3'})),['Le corps est identique à Aujourd’hui. La barre et le pied changent.']);
  rang=P.rang('S5','Premier usage, aucun dépôt','Le pied reprend la disposition de S1.');
  P.monter(rang,'S5-actuel','Aujourd’hui',P.actuel('S5'),['État export-sans-depot avec les collections communes.'],true);
  P.monter(rang,'S5-proposition','Proposition',P.commun(P.ecran({scenario:'S5'})),['5 gestes jusqu’au premier dépôt. Ouvrez la destination, renseignez l’adresse, collez le jeton, enregistrez, puis publiez.','1 geste pour télécharger. La branche main est préremplie. La création du jeton et l’attente de connexion sont exclues du compte.']);
  rang=P.rang('S6','Ajouter le premier dépôt','Le tiroir contient le formulaire. Le corps Tokens garde sa place.');
  P.monter(rang,'S6-actuel','Aujourd’hui',P.actuel('S6'),['Configuration, onglet Dépôts. Le formulaire ne porte aucune erreur.'],true);
  r=P.commun(P.ecran({scenario:'S6',tiroir:'formulaire'}));P.marquer(r,'.pf-tiroir','3','Le formulaire rempli recouvre le bas du corps. Annuler ferme le tiroir.');
  P.monter(rang,'S6-proposition','Proposition',r,['Enregistrer simule une connexion réussie avec ces données inventées.']);
  rang=P.rang('S7','Destination et réglages','Les dépôts se gèrent depuis le pied. L’engrenage ouvre les réglages généraux.',false);
  for(const [genre,titre] of [['liste','Choisir la destination'],['gestion','Gérer les dépôts'],['reglages','Réglages']]) {
    r=P.commun(P.ecran(genre==='reglages'?{reglages:true}:{tiroir:genre}));
    P.marquer(r,genre==='reglages'?'.kn-panneau':'.pf-tiroir','3',genre==='reglages'?'Réglages garde Gérer les tokens et la version du schéma, sans onglets.':'Le tiroir garde son titre et sa fermeture quand son contenu change.');
    P.monter(rang,`S7-${genre}`,titre,r,genre==='liste'?['Chaque destination reprend la bordure et le rayon du socle. Le dépôt actif garde sa coche, sa bordure marque et le fond de sélection du kit. Télécharger sur ce poste reçoit le même contour. Ajouter un dépôt et Gérer les dépôts restent des actions.','Chaque dépôt donne sa forge et sa branche. Le nom entier reste dans l’infobulle.']:[]);
  }
})();
