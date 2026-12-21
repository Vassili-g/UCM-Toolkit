/** Les libellés propres au classement des constats du mode Tokens : l'onglet Constats, son sommaire et ses sections. */
const pluriel = (nombre: number): string => (nombre > 1 ? 's' : '');

export const TEXTES_TOKENS = {
  nomsPublies: 'Noms publiés',
  aideNomsPublies: 'UCM Exporter remplace certains caractères et modifie les tirets dans les noms publiés.',
  intitulesNomsPublies: {
    caracteres: 'Caractère remplacé à la publication',
    forme: 'Tirets modifiés à la publication',
  },
  compteNomsPublies: (caracteres: number, forme: number, proposes = 0): string =>
    `${caracteres} nom${pluriel(caracteres)} avec un caractère remplacé${proposes > 0 ? ` (dont ${proposes} avec un nom proposé dans Noms)` : ''}, ${forme} nom${pluriel(forme)} avec des tirets modifiés`,
  signalerNomsPublies: 'Signaler les noms que l’Exporter change à la publication',
  nombreDeNoms: (nombre: number): string => `${nombre} nom${pluriel(nombre)}`,
  categorieNoms: 'Noms',
  ongletConstats: 'Constats',
  /** Le nom de l'onglet pour la technologie d'assistance, avec son compte. */
  nomDeLOngletConstats: (nombre: number): string => `Constats, ${nombre} constat${pluriel(nombre)}`,
  etiquetteDuSommaire: 'Catégories de constats',
  tout: 'Tout',
  questions: 'Questions',
  nomDeLaPuce: (libelle: string, nombre: number): string => `${libelle}, ${nombre} constat${pluriel(nombre)}`,
  nomDeLaPuceDesQuestions: (libelle: string, nombre: number): string => `${libelle}, ${nombre} question${pluriel(nombre)}`,
  nomDeLaBande: (libelle: string, nombre: number): string => `${libelle}, ${nombre} constat${pluriel(nombre)}`,
  nomDeLaBandeDesQuestions: (libelle: string, nombre: number): string => `${libelle}, ${nombre} question${pluriel(nombre)}`,
  /** Le pied quand les deux écritures partent ensemble : « Appliquer renomme 87 noms, puis écrit 3 corrections de structure. » */
  pied: {
    renomme: 'Appliquer renomme ',
    puisEcrit: ', puis écrit ',
  },
};
