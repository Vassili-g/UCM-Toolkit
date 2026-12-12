/* Prototype F. Les DOM figés et les fabriques du lot E servent les scénarios et la planche. */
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
  P.signeType = type => {
    const e = R.el('span', 'signe');
    const svg = R.chevron(); svg.removeAttribute('class'); svg.innerHTML = P.types[type];
    e.dataset.signe = type; e.title = type.slice(5); e.append(svg); return e;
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
  P.groupe = nom => {
    const groupe = R.el('section', 'pf-groupe'); groupe.dataset.groupe = nom;
    const titre = R.clone('tokens-collections', '.intertitre');
    R.texte(titre, 'h2', nom); titre.append(R.el('span', 'nombre', nom === 'primitives' ? '3' : '7')); groupe.append(titre);
    const colonnes = modeleArchitect.querySelector('.colonnes-tete').cloneNode(true);
    colonnes.className = 'colonnes-tete sans-case'; colonnes.replaceChildren(R.el('span','','Publié'),R.el('span','','Dans Figma')); groupe.append(colonnes);
    const natures = {modifiee:'Modifiée',renommee:'Renommée',nouvelle:'Nouvelle',retiree:'Retirée'};
    for (const [chemin,type,nature,avant,apres,mode] of P.valeurs[nom]) {
      const rang = R.el('div','pf-variable'); rang.dataset.nature = nature;
      const tete = R.el('div','pf-variable-tete'); tete.append(P.signeType(`type-${type}`),R.el('span','ch',chemin));
      if (mode) tete.append(R.el('span','chg-mode',mode));
      tete.append(R.el('span','pf-nature',natures[nature]));
      const diff = modeleArchitect.querySelector('.diff').cloneNode(true); diff.className = 'diff sans-case';
      const gauche = R.el('span','chemin'); gauche.append(P.valeur(avant,type==='color'));
      const droite = R.el('span','chemin-apres'); droite.append(R.el('span','fleche-ligne','→ '),P.valeur(apres,type==='color'));
      diff.replaceChildren(gauche,droite); rang.append(tete,diff); groupe.append(rang);
    }
    return groupe;
  };
  P.detail = () => {
    const d = R.el('div','pf-detail'); d.append(R.knFiltres(),P.groupe('primitives'),P.groupe('theme'));
    const brands = R.el('section','pf-groupe'); brands.dataset.nature='retiree';
    const titre = R.clone('tokens-collections','.intertitre'); R.texte(titre,'h2','brands');
    brands.append(titre,R.el('p','kn-base','44 variables retirées du dépôt')); d.append(brands); return d;
  };
  P.entree = () => {
    const bloc = R.el('section','pf-changements'); const titre = R.clone('tokens-collections','.intertitre');
    R.texte(titre,'h2','Changements'); titre.append(R.el('span','pf-base','depuis la dernière publication'),R.el('span','nombre','54'));
    const ligne = R.el('div','pf-sommaire'); const filtres=R.knFiltres(); filtres.firstElementChild.remove();
    const voir=R.knBouton('Voir le détail'); voir.dataset.detail=''; voir.setAttribute('aria-expanded','false');
    ligne.append(filtres,voir); bloc.append(titre,ligne); return bloc;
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
  P.pied = ({etat='pret',local=false,desactive=false,composant=false,voir=true}={}) => {
    const pied=R.knPied({deux:true,etat,panneau:desactive}); pied.classList.add('pf-pied');
    const destination=pied.querySelector('.kn-selecteur'); destination.removeAttribute('data-selecteur'); destination.dataset.destinationF='';
    destination.setAttribute('aria-haspopup','dialog'); pied.querySelector('.kn-menu').remove();
    if(local) { destination.querySelector('.kn-signe').replaceWith(R.knSigne('telecharger')); R.texte(destination,'.kn-destination-nom','Sur ce poste'); destination.querySelector('.kn-branche').remove(); destination.title='Sur ce poste'; destination.setAttribute('aria-label','Destination, Sur ce poste'); destination.dataset.sansDepot=''; }
    if(etat==='bloque') {
      pied.querySelector('.kn-pied-etat').classList.add('ton-bloquant');
      if(voir) { const bouton=R.knBouton('Voir'); bouton.dataset.voirBlocage=''; pied.querySelector('.kn-pied-etat').after(bouton); }
    }
    if(composant && etat==='pret') R.texte(pied,'.kn-pied-etat','Button / Primary');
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
      menu.querySelectorAll('[role]').forEach(e=>{e.removeAttribute('role');e.removeAttribute('aria-checked');}); corps.append(menu);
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
  P.feuille = () => {
    const voile=R.el('div','feuille-voile'); const feuille=R.el('section','feuille');
    feuille.setAttribute('role','dialog'); feuille.setAttribute('aria-modal','true'); feuille.setAttribute('aria-labelledby','titre-feuille');
    const tete=R.el('header','feuille-entete'); const titre=R.el('h2','feuille-titre','Changements'); titre.id='titre-feuille';
    const retour=R.el('button','feuille-retour'); retour.type='button'; retour.setAttribute('aria-label','Retour'); retour.hidden=true;
    const fermer=R.el('button','feuille-fermer','×'); fermer.type='button'; fermer.setAttribute('aria-label','Fermer'); fermer.dataset.fermerFeuille='';
    tete.append(retour,titre,fermer); const corps=R.el('div','feuille-corps'); corps.append(P.detail());
    feuille.append(tete,corps,R.el('footer','feuille-pied')); voile.append(feuille); return voile;
  };
  P.reglages = () => {
    const panneau=R.panneauB('reglages').querySelector('.kn-panneau');
    const fermer=P.icon('fermer','Fermer'); fermer.dataset.fermerReglages=''; panneau.querySelector('.kn-icone').replaceWith(fermer); return panneau;
  };
  P.ecran = ({scenario='S1',detail='',blocage='',tiroir='',reglages=false}={}) => {
    const composant=scenario==='S3'; const bloque=scenario==='S2'||composant; const local=scenario==='S5'||scenario==='S6';
    const doc=composant?R.composant('0','S3'):R.tokens('0',scenario); const app=doc.getElementById('app');
    const barre=doc.querySelector('.barre-lecture'); const refresh=P.icon('synchroniser','Actualiser'); refresh.dataset.actualiserF='';
    const settings=P.icon('reglages','Réglages'); settings.dataset.reglagesF=''; barre.replaceChildren(refresh,settings);
    if(!composant) {
      const vue=doc.querySelector('.vue-tokens'); const liste=R.el('div','tokens-collections'); liste.append(R.clone('tokens-collections','.intertitre'));
      for(const nom of ['primitives','theme','brands']) liste.append(P.collection(nom,{bloque:bloque&&nom==='primitives',ouverte:nom==='theme'||(nom==='primitives'&&blocage==='collection'),constat:nom==='primitives'&&blocage==='collection'}));
      const libraries=R.clone('tokens-collections','.intertitre'); R.texte(libraries,'h2','Libraries'); liste.append(libraries,R.carteOrigine('Fondations inventées'));
      const entree=P.entree(); if(detail==='place') {entree.append(P.detail()); entree.querySelector('[data-detail]').setAttribute('aria-expanded','true');}
      vue.replaceChildren(entree,liste);
    }
    const pied=P.pied({etat:bloque?'bloque':'pret',local,desactive:reglages,composant,voir:blocage!=='collection'&&!composant}); doc.querySelector('.pied-publication').replaceWith(pied);
    app.dataset.detailMode=detail==='place'?'place':'feuille';
    if(tiroir||blocage==='pied') {pied.append(P.tiroir(tiroir||'bloquant'));pied.querySelector('[data-destination-f]').setAttribute('aria-expanded','true');}
    if(detail==='feuille') {app.append(P.feuille());app.querySelector('[data-detail]').setAttribute('aria-expanded','true');}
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
      const fermerFeuille=()=>{d.querySelector('.feuille-voile')?.remove();d.querySelector('.travail').inert=false;d.querySelector('.pf-pied').inert=false;d.querySelector('.header').inert=false;ouvreur?.focus();};
      const focusFeuille=()=>{d.querySelector('.travail').inert=true;d.querySelector('.pf-pied').inert=true;d.querySelector('.header').inert=true;d.querySelector('.feuille-fermer').focus();};
      if(d.querySelector('.feuille-voile')) focusFeuille();
      d.addEventListener('click',e=>{
        const t=e.target;
        const detail=t.closest('[data-detail]');
        if(detail) {
          ouvreur=detail;
          if(d.getElementById('app').dataset.detailMode==='place') {const bloc=detail.closest('.pf-changements');const ouvert=bloc.querySelector('.pf-detail');if(ouvert) ouvert.remove();else bloc.append(d.importNode(P.detail(),true));detail.setAttribute('aria-expanded',String(!ouvert));}
          else {d.getElementById('app').append(d.importNode(P.feuille(),true));focusFeuille();}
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
        const filtre=t.closest('[data-filtre]');if(filtre){const nature=filtre.dataset.filtre;const conteneur=filtre.closest('.pf-detail');if(conteneur){conteneur.querySelectorAll('[data-nature]').forEach(r=>r.hidden=nature!=='tout'&&r.dataset.nature!==nature);filtre.parentElement.querySelectorAll('button').forEach(b=>{b.classList.toggle('actif',b===filtre);b.setAttribute('aria-pressed',String(b===filtre));});}}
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
  let r=P.commun(P.ecran());P.marquer(r,'.pf-changements','3','Changements tient sur deux lignes avant les collections.');P.marquer(r,'[data-collection="theme"] .droite','4','Le compte précède le chevron. Les dossiers et les modes gardent leur forme.');
  P.monter(rang,'S1-proposition','Proposition',r);
  rang=P.rang('S1b','Lire le détail des changements','Comparez les deux emplacements du détail.');rang.classList.add('pf-options');
  const aujourd=P.actuel('S1');aujourd.doc.querySelector('.chg-liste').hidden=false;aujourd.doc.querySelector('.bande-element').setAttribute('aria-expanded','true');
  const valeursCommunes=[...P.valeurs.primitives,...P.valeurs.theme];
  aujourd.doc.querySelectorAll('.chg-rang').forEach((ligne,i)=>{
    const donnee=valeursCommunes[i];if(!donnee)return;
    const [,type,nature,avant,apres,mode]=donnee;
    const valeur=ligne.querySelector('.chg-val');valeur.replaceChildren();
    if(nature==='nouvelle')valeur.append(P.valeur(apres,type==='color'));
    else if(nature==='retiree')valeur.append(P.valeur(avant,false));
    else if(nature!=='renommee')valeur.append(P.valeur(avant,type==='color'),R.el('span','fleche','→'),P.valeur(apres,type==='color'));
    if(mode)ligne.querySelector('.ch').append(R.el('span','chg-mode',mode));
  });
  P.monter(rang,'S1b-actuel','Aujourd’hui',aujourd,['État tokens-changements-depliee avec les données communes.'],true);
  r=P.ecran({detail:'place'});P.marquer(r,'.pf-detail','1','Le détail s’ouvre sous Changements et repousse les collections.');
  P.monter(rang,'S1b-place','Option 1 · En place',r,['Gain. Les valeurs suivent le résumé dans le même défilement.','Perte. Les collections passent sous les dix lignes de variables.']);
  r=P.ecran({detail:'feuille'});P.marquer(r,'.feuille','1','La feuille du kit recouvre le corps sans modifier sa disposition.');
  P.monter(rang,'S1b-feuille','Option 2 · Dans la feuille',r,['Gain. Les collections gardent leur place derrière la feuille.','Perte. Fermez la feuille pour modifier le choix des collections.']);
  rang=P.rang('S2','Une collection bloque','Le corps garde sa structure habituelle.');rang.classList.add('pf-options');
  P.monter(rang,'S2-actuel','Aujourd’hui',P.actuel('S2'),['État tokens-points-bloquants.'],true);
  r=P.commun(P.ecran({scenario:'S2',blocage:'pied'}));P.marquer(r,'.pf-tiroir','3','Voir ouvre le constat au-dessus du pied. Le tiroir recouvre le corps.');
  P.monter(rang,'S2-pied','Option 1 · Dans le pied',r,['Gain. Le pied donne accès au point qui bloque Publier.','Perte. Le tiroir masque le bas des collections.']);
  r=P.commun(P.ecran({scenario:'S2',blocage:'collection'}));P.marquer(r,'[data-collection="primitives"]','3','Le constat se lit dans primitives dépliée. Le compte reste visible dans sa tête.');
  P.monter(rang,'S2-collection','Option 2 · Dans la collection',r,['Gain. Le constat reste près de la collection concernée.','Perte. Le designer doit trouver puis déplier la collection.']);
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
    P.monter(rang,`S7-${genre}`,titre,r,genre==='liste'?['Le dépôt actif est coché. Chaque dépôt donne sa forge et sa branche. Le nom entier reste dans l’infobulle.']:[]);
  }
})();
