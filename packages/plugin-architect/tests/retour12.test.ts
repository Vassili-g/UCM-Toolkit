/** Relecture 12.4, données inventées. */
import { poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { modeTokensDuFichier } from './outils/ecranDesAlias';
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesAliasAttendus } from '../../kit/src/controles/aliasEntreCollections';
import type { Constat, CatalogueDeReference } from '@ucm-kit/core/controles';
import { lireUnDefaut, carteDeDefaut } from '../src/ui/structure/alias';
import { carteDeModes } from '../src/ui/structure/carte';
import { aplatirLesMorceaux } from '@ucm-kit/core/referentiel';
const modes=['Corail','Marine','Bois'];
const v=(cle:string, valeurs:unknown[], collection='S')=>({cle,nom:cle,collection,type:'COLOR',etat:'presente',valeurs:Object.fromEntries(modes.map((m,i)=>[m,typeof valeurs[i]==='string'?{alias:valeurs[i]}:{valeur:valeurs[i]}]))});
const blanc={r:1,g:1,b:1,a:1}, noir={r:0,g:0,b:0,a:1};
const cat=(variables:unknown[])=>({version:1,architecture:'libre',library:null,variables,collections:['S','T'].map(cle=>({cle,nom:cle,role:null,etat:'lue',modes:modes.map(id=>({id,nom:id}))}))}) as CatalogueDeReference;
const controle=(c:CatalogueDeReference,cible='S')=>controlerLesAliasAttendus(c,[{source:'S',cible,type:'COLOR'}]);
test('retour 1 les deux valeurs saisies ne vident pas la question de l’indice',()=>{
 const cs=controle(cat([v('a',[noir,noir,noir]),v('x',[blanc,'a','a']),v('y',[blanc,'a','a'])]));
 const x=cs.find(c=>c.faits.cle==='x')!; assert.equal(x.question,undefined);assert.equal(x.corrections?.[0].apres.cle,'a');
});
test('retour 2 les conflits identiques traversent les sous-dossiers',()=>{
 const cs=controle(cat([v('w',[blanc,blanc,blanc],'T'),v('b',[noir,noir,noir],'T'),...['carte/a','carte/b','carte/c','carte/petit/d'].map(n=>v(n,[blanc,'b','b']))]),'T');
 assert.ok(cs.filter(c=>c.faits.cle).every(c=>!c.question && c.corrections?.length));
});
test('retour 3 les deux causes écartées nomment leurs variables',()=>{
 const cs=controle(cat([v('x',[blanc,blanc,blanc]),v('y',[blanc,blanc,blanc])]));
 assert.match(String(cs.find(c=>c.faits.cle==='x')?.faits.causesEcartees),/saisie-aussi/);
 const boucle=controle(cat([v('x',[blanc,blanc,blanc]),v('loop',['x','x','x'],'T')]),'T');
 assert.match(String(boucle[0].faits.causesEcartees),/boucle/);
});
const lieu={court:(n:string)=>n.replace('S/carte/',''),noms:{nom:(n:string)=>n.startsWith('S/')?n:`S/carte/${n}`,cle:()=>null}};
const c=():Constat=>({id:'c',code:'C63',type:'verifier',famille:'liaisons',variants:[],layers:[],faits:{genre:'alias-attendu',collection:'S',variable:'carte/fond',cle:'fond',sorte:'couleur',cibles:'T',nombreDeCibles:1,modes:'Corail',idsDesModes:'Corail',renduIdentique:'non',apercu:'#FFFFFF',valeursParMode:JSON.stringify([{modes:['Corail'],valeur:'#FFFFFF'}]),rendus:JSON.stringify({r1:[{mode:'Corail',avant:'#FFFFFF',apres:'#000000'}],r2:[{mode:'Marine',avant:'#AAAAAA',apres:'#111111'}]})},corrections:['Corail','Marine'].map((mode,i)=>({id:`r${i+1}`,avant:'#FFFFFF',sorte:'alias-de-mode',cible:{variable:'fond',mode},aRelire:{regle:'test',avant:'#FFFFFF',axes:{mode}},apres:{cle:`cible${i}`,nom:`T/cible${i}`}}))} as Constat);
const def=(x:Constat,etat:'question'|'correction'|'corriger'='question')=>lireUnDefaut({id:x.id,etat,constats:[x]},lieu);
const etat={cochees:new Set<string>(),choisies:new Map<string,string>(),inactif:false};
const paire={encre:'texte',fond:'fond',lignes:['Corail','Marine'].map(mode=>({mode,etat:'perte',avant:{encre:'#FFFFFF',fond:'#000000',contraste:21},apres:{encre:'#000000',fond:'#000000',contraste:1},partielle:{encre:'#FFFFFF',fond:'#000000',contraste:21}}))};
test('retour 4 la cible suit seulement le mode de la ligne',()=>{const x=c();const r=JSON.parse(String(x.faits.rendus));r.r1[0].mode='Corail, Atelier';x.faits.rendus=JSON.stringify(r);const d=def(x);assert.ok(d.lignes('apres')[0].detail?.includes('cible0'));assert.ok(!d.lignes('apres')[0].detail?.includes('cible1'));});
test('retour 5 les paires inchangées disparaissent de l’aperçu choisi',()=>{const x=c();x.faits.contrastes=JSON.stringify([paire]); const p=JSON.parse(String(x.faits.contrastes));p[0].lignes.forEach((l:any)=>l.partielle={encre:'#000000',fond:'#FFFFFF',contraste:21});x.faits.contrastes=JSON.stringify(p); const d=def(x);assert.ok(d.lignes('partielle').every(l=>!l.avant||!('paire' in l.avant)&&!('exemple' in l.avant)));});
test('retour 6 une paire sans scopes porte des pastilles',()=>{const x=c();x.faits.contrastes=JSON.stringify([paire]);assert.ok('paire' in def(x).lignes('apres')[0].avant!);});
test('retour 7 les pertes ont les noms courts et réunissent les modes',()=>{const x=c();const p=JSON.parse(JSON.stringify(paire));p.lignes[1].avant={encre:'#000000',fond:'#FFFFFF',contraste:21};x.faits.pertesAVerifier=JSON.stringify([p]);const a=carteDeDefaut(def(x),etat);assert.equal(a.complement?.objets.lignes.length,1);assert.equal(a.complement?.objets.lignes[0].nomAccessible,'texte et fond');});
const q=()=>{const x=c();x.question={id:x.id,candidats:[...Array.from({length:5},(_,i)=>({cle:`v${i}`,nom:`T/v${i}`,raison:'meme-valeur' as const,valeur:'#FFFFFF'})),{cle:'autre',nom:'T/autre',raison:'autres-modes',valeur:'#000000'}]};return x;};
test('retour 8 les réponses de décision sont toujours visibles',()=>{const a=carteDeDefaut(def(q()),etat);assert.ok(a.encart?.forme==='choix' && a.encart.reponses.slice(-2).every(r=>(r as {toujoursVisible?:boolean}).toujoursVisible));});
test('retour 9 le titre reprend l’étiquette courte et le singulier',()=>{const x=q();x.question!.candidats=x.question!.candidats.slice(0,1);assert.equal(def(x).titre,'Une autre variable a la couleur de fond');});
test('retour 10 la phrase désigne explicitement les autres modes',()=>assert.match(def(q()).description,/Celle des autres modes change la couleur/));
test('retour 11 une raison commune quitte la ligne',()=>{const x=c();delete x.corrections;x.faits.sansCandidate='lecture-partielle';assert.ok(!def(x,'corriger').lignes('apres')[0].detail?.includes('Architect'));});
test('retour 12 une cause propre garde sa phrase',()=>{const x=c();delete x.corrections;x.faits.sansCandidate='ecartee';x.faits.causesEcartees=JSON.stringify([{variable:'sombre/lien',cause:'saisie-aussi'}]);assert.match(JSON.stringify(def(x,'corriger')),/écrite sans lien elle aussi/);});
test('retour 13 la raison de la ligne décochée ne recompte pas les lignes',()=>{const x=c();x.faits.renduIdentique='oui';x.faits.parDossierDeMode='oui';const y=c(); y.id='y';const l=lireUnDefaut({id:x.id,etat:'correction',constats:[x,y]},lieu).lignes('apres')[0] as unknown as {raison?:string};assert.equal(l.raison,'Plusieurs variables ont cette couleur.');});
test('retour 14 Garder compte une variable pour plusieurs valeurs',()=>{const x=c();delete x.corrections;const a=carteDeDefaut(def(x,'corriger'),etat);assert.equal(a.actions?.[0].libelle,'Garder cette variable');});
test('retour 15 chaque ligne fournit son propre choix',async()=>{poserLeDom();const b=await modeTokensDuFichier(cat([v('a',[blanc,blanc,blanc],'T'),v('x',[blanc,blanc,blanc])]),{regles:[{source:'S',cible:'T',type:'COLOR'}]});assert.ok(!b.cartes()[0].querySelectorAll('button').some(b=>b.textContent==='Choisir une variable'));});
test('retour 16 le renommage du dossier porte le même titre que sa question',()=>{const x=c();x.faits={genre:'dossier-d-un-seul-cote',collection:'S',groupe:'clair',autreGroupe:'sombre',dossiers:'S/clair/survol-fermable',candidats:'S/sombre/survol-action'};const a=carteDeModes({sorte:'modes',cle:'d',dossierDePaire:x,lignes:[{id:'a',groupe:'S/clair/survol-fermable',avant:'S/clair/survol-fermable',apres:'S/clair/survol-action'}]} as never,{cochees:new Set(),inactif:false} as never);assert.match(aplatirLesMorceaux(a.titre??[]),/Un même dossier a deux noms/);});
