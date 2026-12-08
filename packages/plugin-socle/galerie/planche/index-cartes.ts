import { montrerLesCartes } from './cartes';

const hote = document.getElementById('planche');
if (!hote) throw new Error('Cartes de constat : l’hôte #planche manque dans index.html');
montrerLesCartes(hote);
